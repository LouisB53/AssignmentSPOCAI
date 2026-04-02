import express from "express";
import axios from "axios";
import FormData from "form-data";
import sgMail from "@sendgrid/mail";
import fs from "fs";
import dotenv from "dotenv";
import { extractInfoGPT } from "./utils/gpt-extractor.js";
import { saveCall, saveMessage, getAllCalls, getRecentCalls } from "./db.js";
import { escapeHtml, normalizePhone } from "./utils/extractors.js";
import { DateTime } from "luxon";
import Twilio from "twilio";
import db from "./db.js";

dotenv.config();

const BCC_MONITOR = process.env.BCC_EMAIL || "";

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.text({ type: "*/*" }));
app.use(express.static("public"));

// Twilio client
const twilioClient = Twilio(process.env.ACCOUNT_SID, process.env.AUTH_TOKEN);

// Load garage config (env var takes priority over garages.json)
let GARAGES;
const configString = process.env.GARAGES_CONFIG;
if (configString) {
  try {
    GARAGES = JSON.parse(configString);
  } catch {
    GARAGES = JSON.parse(fs.readFileSync("./garages.json", "utf-8"));
  }
} else {
  GARAGES = JSON.parse(fs.readFileSync("./garages.json", "utf-8"));
}

sgMail.setApiKey(process.env.SENDGRID_API_SECRET);

function toParisTime(rawDate) {
  if (!rawDate) return "date inconnue";
  const dt = DateTime.fromSQL(rawDate, { zone: "utc" });
  if (!dt.isValid) return rawDate;
  return dt.setZone("Europe/Paris").toFormat("dd/MM - HH:mm");
}


// ─────────────────────────────────────────────────────────────────────────────
// DASHBOARD API
// ─────────────────────────────────────────────────────────────────────────────

app.get("/api/dashboard", (req, res) => {
  const { garage } = req.query;

  let query = `
    SELECT c.id, c.call_sid, c.from_number, c.garage_id, c.has_message,
           c.status, c.duration, c.created_at,
           m.transcript, m.analysis
    FROM calls c
    LEFT JOIN messages m ON c.call_sid = m.call_sid
    WHERE c.status NOT LIKE 'blocked%'
  `;
  const params = [];
  if (garage) {
    query += " AND c.garage_id = ?";
    params.push(garage);
  }
  query += " ORDER BY c.created_at DESC LIMIT 200";

  const rawCalls = db.prepare(query).all(...params);

  const calls = rawCalls.map(c => ({
    ...c,
    analysis: c.analysis ? (() => { try { return JSON.parse(c.analysis); } catch { return null; } })() : null,
  }));

  const total = calls.length;
  const withMessage = calls.filter(c => c.has_message === 1).length;
  const urgent = calls.filter(c => c.analysis?.is_urgent).length;
  const taux = total > 0 ? Math.round((withMessage / total) * 100) : 0;

  const garageList = db.prepare(
    "SELECT DISTINCT garage_id FROM calls WHERE status NOT LIKE 'blocked%' AND garage_id IS NOT NULL"
  ).all().map(r => r.garage_id);

  const motifMap = {};
  calls.forEach(c => {
    const m = c.analysis?.motive_legend;
    if (m) motifMap[m] = (motifMap[m] || 0) + 1;
  });
  const motifBreakdown = Object.entries(motifMap).sort((a, b) => b[1] - a[1]);

  res.json({ kpis: { total, withMessage, urgent, taux }, calls, garages: garageList, motifBreakdown });
});


// ─────────────────────────────────────────────────────────────────────────────
// TWILIO ROUTES
// ─────────────────────────────────────────────────────────────────────────────

async function processVoicemail(payload) {
  let { RecordingSid, From, To, CallSid, CallStatus, RecordingDuration } = payload;
  const durationSeconds = parseInt(RecordingDuration, 10) || 0;

  let cleanTo = (To || "").trim().replace(/\s+/g, "");
  if (!cleanTo.startsWith("+")) cleanTo = "+" + cleanTo;
  const garage = GARAGES[cleanTo];
  const callUniqueId = CallSid || RecordingSid || `no-sid-${Date.now()}`;

  if (!garage) {
    console.warn(`⚠️ Numéro Twilio inconnu : '${cleanTo}'`);
    return;
  }

  if ((!To || !From) && CallSid) {
    try {
      const call = await twilioClient.calls(CallSid).fetch();
      To = call.to;
      From = call.from;
    } catch (err) {
      console.warn("⚠️ Impossible de récupérer les infos Twilio :", err.message);
    }
  }

  const hasValidRecording = RecordingSid && durationSeconds > 3;

  if (!hasValidRecording) {
    const history = getRecentCalls(From, garage.name);
    let historyHtml = history.length >= 1
      ? `<p><strong>Historique récent :</strong></p><ul>${history.map(h =>
          `<li>${toParisTime(h.created_at)} — ${h.has_message ? "avec message" : "sans message"}</li>`
        ).join("")}</ul><hr>`
      : "";

    await sgMail.send({
      to: garage.to_email, bcc: BCC_MONITOR, from: garage.from_email,
      subject: `📞 Appel manqué sans message de ${From}`,
      html: `<p><strong>Appelant :</strong> ${From}</p><p>Aucun message laissé.</p>${historyHtml}`
    });
    return;
  }

  let transcript = "(transcription indisponible)";
  let name = "(non spécifié)";
  let motive_legend = "(pas catégorisé)";
  let motive_details = "(à déterminer)";
  let date_preference = "Indéterminée";
  let is_urgent = false;
  let plate_number = null;

  try {
    const recordingUrl = `https://api.twilio.com/2010-04-01/Accounts/${process.env.ACCOUNT_SID}/Recordings/${RecordingSid}.mp3`;
    const audioRes = await axios.get(recordingUrl, {
      responseType: "arraybuffer",
      auth: { username: process.env.ACCOUNT_SID, password: process.env.AUTH_TOKEN },
      timeout: 10000,
    });
    const audioBuffer = Buffer.from(audioRes.data);

    // Step 1: Transcribe with Whisper (Speech-to-Text)
    try {
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const form = new FormData();
      form.append('file', audioBuffer, { filename: `voicemail-${RecordingSid}.mp3`, contentType: 'audio/mpeg' });
      form.append('model', 'whisper-1');
      form.append('language', 'fr');
      form.append('response_format', 'text');
      const sttRes = await axios.post('https://api.openai.com/v1/audio/transcriptions', form, {
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, ...form.getHeaders() },
        maxBodyLength: Infinity, timeout: 40000,
      });
      transcript = (sttRes.data || '').toString().trim() || transcript;
    } catch (e) {
      transcript = `(échec transcription: ${e?.message || 'inconnue'})`;
      console.error("❌ Whisper:", e.message);
    }

    // Step 2: Extract structured info with GPT
    const gptAnalysis = await extractInfoGPT(transcript);
    name = gptAnalysis.name;
    motive_legend = gptAnalysis.motive_legend;
    motive_details = gptAnalysis.motive_details;
    date_preference = gptAnalysis.date_preference;
    is_urgent = gptAnalysis.is_urgent;
    plate_number = gptAnalysis.plate_number;

    // Step 3: Build and send the notification email
    const fromPhone = normalizePhone(From);
    const priorityTag = is_urgent ? "🚨 URGENT" : "";
    const subject = `📞 [${motive_legend.toUpperCase()}] ${name} (${fromPhone}) - ${date_preference}${priorityTag ? " · " + priorityTag : ""}`;

    const summaryLines = [
      priorityTag && `**${priorityTag}**`,
      `**Catégorie :** ${motive_legend}`,
      `**Motif détaillé :** ${motive_details}`,
      `**Date souhaitée :** ${date_preference}`,
      `**Appelant :** ${name} (${fromPhone})`,
      plate_number && plate_number !== 'inconnu' && `**Immatriculation :** ${plate_number}`,
      `—`,
      `Rappel rapide recommandé.`,
    ].filter(Boolean);

    const history = getRecentCalls(From, garage.name);
    let historyHtml = history.length >= 1
      ? `<p><strong>Historique récent :</strong></p><ul>${history.map(h =>
          `<li>${toParisTime(h.created_at)} — ${h.has_message ? "avec message" : "sans message"}</li>`
        ).join("")}</ul><hr>`
      : "";

    const html = `
      <div style="font-family: Arial, sans-serif; line-height:1.6; color:#222; font-size:15px; max-width:600px;">
        ${summaryLines.map(l => {
          if (l === "—") return '<hr style="border:none;border-top:1px solid #ddd;margin:12px 0;">';
          const clean = escapeHtml(l.replace(/\*\*/g, ''));
          const match = clean.match(/^([^:]+):\s*(.*)/);
          return match
            ? `<p style="margin:0 0 4px 0;"><strong>${match[1]}:</strong> ${match[2]}</p>`
            : `<p style="margin:0 0 4px 0;"><strong>${clean}</strong></p>`;
        }).join('')}
        <p style="margin:14px 0 4px 0;"><strong>Transcription :</strong></p>
        <p style="margin:0; padding-left:10px; border-left:3px solid #ccc;">
          ${escapeHtml(transcript).replace(/\n+/g, '<br>')}
        </p>
        ${historyHtml}
      </div>
    `;

    await sgMail.send({
      to: garage.to_email, bcc: BCC_MONITOR, from: garage.from_email,
      subject, html,
      attachments: [{
        content: audioBuffer.toString("base64"),
        filename: `voicemail-${RecordingSid}.mp3`,
        type: "audio/mpeg", disposition: 'attachment',
      }],
    });

    // Step 4: Persist to database
    saveCall({
      call_sid: callUniqueId, from_number: From, to_number: To,
      start_time: new Date().toISOString(), end_time: new Date().toISOString(),
      duration: durationSeconds, status: CallStatus || "processed",
      has_message: RecordingSid ? 1 : 0, garage_id: garage.name || "garage_inconnu"
    });

    saveMessage({
      call_sid: callUniqueId, garage_id: garage.name, from_number: From,
      transcript, analysis: JSON.stringify(gptAnalysis), sent_at: new Date().toISOString()
    });

    // Step 5: Delete recording from Twilio (GDPR)
    try {
      await twilioClient.recordings(RecordingSid).remove();
    } catch (err) {
      console.warn(`⚠️ Suppression Twilio échouée pour ${RecordingSid}:`, err.message);
    }

  } catch (err) {
    console.error("💥 Erreur traitement voicemail:", err.message);
  }
}

app.post("/email-voicemail", async (req, res) => {
  const payload = req.body;
  const callerCountry = payload.CallerCountry || payload.FromCountry || null;
  const fromNumber = payload.From || payload.Caller || "inconnu";
  const toNumber = payload.To || "inconnu";
  const callSid = payload.CallSid || `blocked-${Date.now()}`;

  if (callerCountry && callerCountry !== "FR") {
    let cleanTo = (toNumber || "").trim().replace(/\s+/g, "");
    if (!cleanTo.startsWith("+")) cleanTo = "+" + cleanTo;
    const garage = GARAGES[cleanTo];
    if (garage) {
      saveCall({ call_sid: callSid, from_number: fromNumber, to_number: toNumber,
        start_time: new Date().toISOString(), end_time: new Date().toISOString(),
        duration: 0, status: `blocked_${callerCountry}`, has_message: 0, garage_id: garage.name });
    }
    res.type('text/xml');
    return res.send('<Response><Hangup/></Response>');
  }

  res.type('text/xml');
  res.send('<Response><Hangup/></Response>');
  processVoicemail(payload);
});

app.post("/missed-call-email", async (req, res) => {
  res.json({ received: true });
  const payload = req.body;
  const { CallSid, CallStatus, From, To } = payload;
  const callerCountry = payload.CallerCountry || payload.FromCountry || null;

  if (callerCountry && callerCountry !== "FR") return;
  if (!['completed', 'no-answer', 'busy', 'failed'].includes(CallStatus)) return;

  try {
    let cleanTo = (To || "").trim().replace(/\s+/g, "");
    if (!cleanTo.startsWith("+")) cleanTo = "+" + cleanTo;
    const garage = GARAGES[cleanTo];
    if (!garage) return;

    const recordings = await twilioClient.recordings.list({ callSid: CallSid, limit: 1 });
    if (recordings?.length > 0) return;

    const history = getRecentCalls(From, garage.name);
    let historyHtml = history.length >= 1
      ? `<p><strong>Historique récent :</strong></p><ul>${history.map(h =>
          `<li>${toParisTime(h.created_at)} — ${h.has_message ? "avec message" : "sans message"}</li>`
        ).join("")}</ul><hr>`
      : "";

    await sgMail.send({
      to: garage.to_email, bcc: BCC_MONITOR, from: garage.from_email,
      subject: `📞 Appel manqué sans message de ${From}`,
      html: `<p><strong>Appelant :</strong> ${From}</p><p>Aucun message laissé.</p>${historyHtml}`
    });

    saveCall({ call_sid: CallSid, from_number: From, to_number: To,
      start_time: new Date().toISOString(), end_time: new Date().toISOString(),
      duration: 0, status: "missed", has_message: 0, garage_id: garage.name });

  } catch (err) {
    console.error("❌ Erreur missed-call:", err.message);
  }
});

app.post("/twiml/voicemail/:to", async (req, res) => {
  try {
    const to = decodeURIComponent(req.params.to);
    const garage = GARAGES[to];
    if (!garage) return res.type("text/xml").send(`<Response><Say>Numéro inconnu.</Say></Response>`);
    const callbackUrl = process.env.PUBLIC_SERVER_URL + "/email-voicemail";
    res.type("text/xml").send(`
      <Response>
        <Say language="fr-FR" voice="alice">Merci, laissez votre message après le bip.</Say>
        <Record maxLength="120" playBeep="true" trim="trim-silence" action="${callbackUrl}" method="POST"/>
        <Say language="fr-FR" voice="alice">Au revoir.</Say>
        <Hangup/>
      </Response>
    `);
  } catch (err) {
    res.type("text/xml").send(`<Response><Say>Erreur interne.</Say></Response>`);
  }
});

app.get("/", (req, res) => res.redirect("/dashboard.html"));
app.get("/health", (req, res) => res.status(200).json({ status: "ok", service: "pitcall" }));
app.get("/export", async (req, res) => {
  try {
    const calls = await getAllCalls();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="calls_export.json"');
    res.status(200).send(JSON.stringify(calls, null, 2));
  } catch (error) {
    res.status(500).send("Erreur exportation.");
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 PitCall en ligne sur http://localhost:${PORT}/dashboard.html`));
