import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MOTIVE_LEGENDS = [
  'breakdown / engine failure', 'bodywork / accident damage', 'service / oil change',
  'MOT / roadworthiness test', 'brakes', 'tires / flat tire', 'windshield',
  'noise / vibration', 'vehicle pickup', 'repair status update',
  'quote / billing', 'appointment booking',
  'appointment change / cancellation', 'general inquiry',
  'parking reservation'
];

const DEFAULT_FALLBACK = {
  name: 'unknown',
  motive_legend: 'general inquiry',
  motive_details: 'invalid transcription',
  date_preference: 'not specified',
  is_urgent: false,
  plate_number: 'unknown'
};

/**
 * Extracts structured information from a voicemail transcript using GPT.
 * This is the core AI step: it turns free-form speech into structured data
 * that can be categorized, prioritized, and stored.
 *
 * Prompt engineering choices:
 * - Strict JSON output (response_format: json_object) avoids parsing errors
 * - Temperature 0.1 keeps responses deterministic and factual
 * - Closed vocabulary for motive_legend forces consistent categorization
 * - Few-shot examples embedded in the prompt improve date normalization
 */
export async function extractInfoGPT(transcript) {
  if (!transcript || transcript.trim() === "" || transcript.includes("(transcription indisponible)")) {
    console.warn("⚠️ GPT-Extractor: invalid transcription, using fallback.");
    return DEFAULT_FALLBACK;
  }

  const prompt = `
You are a data extractor for auto garage voicemail messages.
Analyze the transcription and return a strict JSON object with these fields:

1. "name": full name of the caller. If absent or uncertain, "unknown".
2. "motive_legend": choose EXACTLY one motive from this list (no modifications):
   [${MOTIVE_LEGENDS.join(', ')}]
3. "motive_details": concise summary of the need (max 5 words). E.g. "engine won't start".
4. "date_preference": date mentioned in format "day (MM-DD-YYYY)". If absent: "not specified".
5. "is_urgent": true if caller mentions breakdown, stranded, towing, urgent. Otherwise false.
6. "plate_number": license plate number if mentioned. If absent: "unknown".

Reply ONLY with the valid JSON object, no surrounding text.

Transcription: """${transcript}"""
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo-1106',
      messages: [{ role: "system", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.1,
    });

    const result = JSON.parse(response.choices[0].message.content);

    return {
      name: result.name || 'unknown',
      motive_legend: result.motive_legend || 'general inquiry',
      motive_details: result.motive_details || 'not specified',
      date_preference: result.date_preference || 'not specified',
      is_urgent: !!result.is_urgent,
      plate_number: result.plate_number || 'unknown',
    };

  } catch (e) {
    console.error("❌ GPT error:", e.message);
    return { ...DEFAULT_FALLBACK, motive_details: `API error: ${e.message.substring(0, 30)}` };
  }
}
