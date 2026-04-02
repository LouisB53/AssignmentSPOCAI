import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MOTIVE_LEGENDS = [
  'panne', 'carrosserie / accident', 'entretien / révision', 'contrôle technique',
  'freins', 'pneus / crevaison', 'pare-brise', 'bruit / vibration',
  'récupération véhicule', 'suivi / état des réparations',
  'demande de devis / facturation', 'prise de rendez-vous',
  'modification / annulation de RDV', "demande d'information",
  'réservation parking'
];

const DEFAULT_FALLBACK = {
  name: 'inconnu',
  motive_legend: "demande d'information",
  motive_details: 'transcription invalide',
  date_preference: 'pas précisé',
  is_urgent: false,
  plate_number: 'inconnu'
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
    console.warn("⚠️ GPT-Extractor: transcription invalide, fallback utilisé.");
    return DEFAULT_FALLBACK;
  }

  const prompt = `
Tu es un extracteur de données pour des messages vocaux de garages automobiles français.
Analyse la transcription et retourne un JSON strict avec ces champs :

1. "name" : nom complet du client. Si absent ou incertain, "inconnu".
2. "motive_legend" : choisis EXACTEMENT un motif dans cette liste (sans modification) :
   [${MOTIVE_LEGENDS.join(', ')}]
3. "motive_details" : résumé concis du besoin (max 5 mots). Ex: "fuite d'huile moteur".
4. "date_preference" : date mentionnée au format "jour (JJ-MM-AAAA)". Si absente: "pas précisé".
5. "is_urgent" : true si le client mentionne panne, bloqué, remorquage, urgent. Sinon false.
6. "plate_number" : immatriculation française (ex: AB-123-CD). Si absente: "inconnu".

Réponds UNIQUEMENT avec l'objet JSON valide, sans texte autour.

Transcription : """${transcript}"""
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
      name: result.name || 'inconnu',
      motive_legend: result.motive_legend || "demande d'information",
      motive_details: result.motive_details || 'pas précisé',
      date_preference: result.date_preference || 'pas précisé',
      is_urgent: !!result.is_urgent,
      plate_number: result.plate_number || 'inconnu',
    };

  } catch (e) {
    console.error("❌ Erreur GPT:", e.message);
    return { ...DEFAULT_FALLBACK, motive_details: `Échec API: ${e.message.substring(0, 30)}` };
  }
}
