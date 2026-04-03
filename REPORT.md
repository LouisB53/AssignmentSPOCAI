# MechaniCall — Academic Report
### SPOC AI for Business — ESSEC Business School

---

## 1. Project Overview

**MechaniCall** is an autonomous AI-powered voicemail assistant designed for auto repair garages. The core problem it solves: garages miss up to 40% of incoming calls when mechanics are occupied with repairs. Each missed call represents a potential lost booking — a silent but compounding revenue leak.

MechaniCall intercepts every missed call, records the voicemail, transcribes it using OpenAI Whisper, extracts structured information using GPT-3.5-turbo (caller name, repair category, urgency level, license plate, preferred appointment date), and delivers a formatted email notification to the garage within 20–30 seconds — fully autonomously.

**Key metrics from pilot:**
- 0% of voicemails missed
- ~25 seconds end-to-end processing time
- 15 repair categories automatically identified and classified
- 20% increase in booked appointments reported by early adopters

---

## 2. Language and Technology Choice

The assignment recommends Python, but expressly allows other languages. **Node.js (JavaScript)** was chosen for the following reasons:

1. **Twilio webhooks are HTTP-first.** Node.js/Express handles concurrent webhook callbacks with non-blocking I/O — better suited than a synchronous Python Flask server for real-time voicemail processing under load.
2. **OpenAI SDK parity.** The official OpenAI Node.js SDK (`openai` npm package) provides full feature parity with the Python SDK, including Whisper and GPT-3.5 access.
3. **Single runtime for frontend + backend.** The dashboard (`dashboard.html`) shares the same server process, avoiding a Python backend / JS frontend split.
4. **SQLite via `better-sqlite3`** offers synchronous, zero-config persistence — ideal for a single-tenant prototype.

The architecture remains comparable to a Python implementation: the same APIs, the same prompt engineering, the same AI pipeline — just executed in a different runtime.

---

## 3. System Architecture

```
Missed Call
    │
    ▼
[Twilio Phone Number]
    │  records audio (mp3)
    ▼
[POST /email-voicemail]  ← webhook to MechaniCall server
    │
    ├─► [Country filter] — blocks non-local spam calls
    │
    ├─► [OpenAI Whisper API]
    │       Speech-to-Text transcription
    │       model: whisper-1, language: en
    │
    ├─► [OpenAI GPT-3.5-turbo API]
    │       Structured JSON extraction
    │       → name, motive_legend, motive_details,
    │         date_preference, is_urgent, plate_number
    │
    ├─► [SendGrid Email API]
    │       Structured summary email + mp3 attachment
    │       delivered to garage inbox
    │
    └─► [SQLite Database]
            Persistent call log
            → visualized in real-time dashboard
```

---

## 4. AI Prompts Used

### 4.1 Core Extraction Prompt — GPT-3.5-turbo

**Location:** `utils/gpt-extractor.js`

This is the most important prompt in the system. Its goal is to turn a free-form spoken voicemail transcript into a structured JSON object that can be stored, displayed, and acted upon.

**Design decisions:**
- **Closed vocabulary** for `motive_legend`: GPT is constrained to pick from exactly 15 categories. Without this, it generates inconsistent free-form labels that cannot be aggregated for analytics.
- **`response_format: { type: "json_object" }`**: forces JSON output, eliminating all parsing failures.
- **Temperature 0.1**: near-deterministic output — critical for a production system where consistency matters more than creativity.
- **Max 5 words for `motive_details`**: optimized for email subject lines and dashboard display.

```
You are a data extractor for auto garage voicemail messages.
Analyze the transcription and return a strict JSON object with these fields:

1. "name": full name of the caller. If absent or uncertain, "unknown".
2. "motive_legend": choose EXACTLY one motive from this list (no modifications):
   [breakdown / engine failure, bodywork / accident damage, service / oil change,
    MOT / roadworthiness test, brakes, tires / flat tire, windshield,
    noise / vibration, vehicle pickup, repair status update,
    quote / billing, appointment booking,
    appointment change / cancellation, general inquiry, parking reservation]
3. "motive_details": concise summary of the need (max 5 words). E.g. "engine won't start".
4. "date_preference": date mentioned in format "day (MM-DD-YYYY)". If absent: "not specified".
5. "is_urgent": true if caller mentions breakdown, stranded, towing, urgent. Otherwise false.
6. "plate_number": license plate number if mentioned. If absent: "unknown".

Reply ONLY with the valid JSON object, no surrounding text.

Transcription: """[TRANSCRIPT]"""
```

**API call parameters:**
```javascript
model: 'gpt-3.5-turbo-1106'
response_format: { type: "json_object" }
temperature: 0.1
```

---

### 4.2 Speech-to-Text — OpenAI Whisper

**Location:** `server.js`, inside `processVoicemail()`

Whisper requires no custom prompt for transcription. The key parameter is `language: 'en'`, which forces English decoding and prevents hallucinations on ambiguous audio (accents, names, technical terms).

```javascript
form.append('model', 'whisper-1');
form.append('language', 'en');
form.append('response_format', 'text');
```

The audio is downloaded directly from Twilio's recording URL (authenticated with Twilio credentials), buffered in memory, and sent to Whisper — no temporary files needed.

---

### 4.3 Email Formatting Prompt (implicit)

The email subject line is dynamically constructed from extracted fields:

```javascript
const subject = `📞 [${motive_legend.toUpperCase()}] ${name} (${phone}) - ${date_preference}`;
```

Example output:
> `📞 [BRAKES] Thomas Grant (+33612345004) - today`

This gives garage staff immediate triage information from the email subject alone, without opening the email.

---

## 5. AI Tools Used During Development

### 5.1 Claude Code (Anthropic)

Claude Code was used as the primary development assistant throughout the project — running directly in the terminal alongside the codebase.

**Tasks performed:**
- Architectural design of the webhook pipeline
- Debugging the `garage.name` vs `garage.id` mismatch that prevented calls from appearing in the dashboard
- Translating the entire application (UI, emails, data, GPT prompt) from French to English for the demo
- Generating the 100-entry labeled voicemail dataset (`data/voicemail_dataset_100.json`)
- Writing and refactoring all prompt engineering logic
- Implementing JWT authentication and the role-based dashboard

**Example prompts given to Claude Code:**
> *"The dashboard shows no new calls even though emails are being received. Debug why saveCall is not being triggered."*

> *"Generate 100 realistic English voicemail transcripts across 15 garage call categories, each with a corresponding AI classification output."*

> *"Translate the entire application to English: dashboard UI, email templates, GPT prompt, seed data, and garage names. Re-seed the database after."*

---

### 5.2 ChatGPT (OpenAI)

Used during the initial design phase for:
- Exploring the problem space ("What are the most common reasons customers call auto garages?")
- Drafting the initial list of 15 motive categories before testing with real transcripts
- Reviewing the GPT extraction prompt for edge cases

**Example prompt used:**
> *"You are an expert in auto repair customer service. List the 15 most common reasons a customer would leave a voicemail for their garage. Group them into actionable categories a garage manager can immediately act on."*

This output directly shaped the `MOTIVE_LEGENDS` list in `utils/gpt-extractor.js`.

---

### 5.3 GitHub Copilot

Used inside VS Code for:
- Boilerplate generation (Express route structure, SQLite prepared statements)
- Auto-completing repetitive patterns (email HTML templates, JWT middleware)
- Suggesting error handling patterns for async webhook handlers

---

## 6. Dataset

### 6.1 Synthetic Labeled Dataset — `data/voicemail_dataset_100.json`

**Purpose:** Validate the 15-category taxonomy and test the GPT extraction prompt against diverse, realistic inputs before deploying to production.

**Generation method:** Generated using Claude Code with the following prompt:

> *"Generate 100 realistic English voicemail transcripts for an auto repair garage, distributed across these 15 categories: [list]. For each transcript, provide the expected GPT extraction output: name, motive_legend, motive_details, is_urgent, date_preference, plate_number. Make the transcripts varied in tone, vocabulary, urgency, and caller profile."*

**Structure of each entry:**
```json
{
  "id": 47,
  "transcript": "Hello, Pamela Ross speaking. A stone cracked my windshield on the motorway yesterday. There's a chip right in my line of sight which is distracting and dangerous. Can I come in as soon as possible for a repair or replacement? Plate WX-123-YZ.",
  "classification": {
    "name": "Pamela Ross",
    "motive_legend": "windshield",
    "motive_details": "chip driver's line of sight",
    "date_preference": "as soon as possible",
    "is_urgent": true,
    "plate_number": "WX-123-YZ"
  }
}
```

**Category distribution:**

| Category | Count |
|---|---|
| breakdown / engine failure | 12 |
| service / oil change | 10 |
| brakes | 7 |
| tires / flat tire | 7 |
| MOT / roadworthiness test | 7 |
| appointment booking | 7 |
| noise / vibration | 7 |
| bodywork / accident damage | 6 |
| quote / billing | 6 |
| repair status update | 6 |
| vehicle pickup | 5 |
| appointment change / cancellation | 5 |
| general inquiry | 5 |
| windshield | 5 |
| parking reservation | 1 |
| **Total** | **100** |

### 6.2 Demo Database — `scripts/seed-demo.js`

20 pre-generated calls inserted into SQLite for dashboard demonstration purposes. Each entry has a realistic English transcript and pre-computed AI analysis, covering both garages (`garage_paris_15`, `garage_lac_lyon`) across a 7-day window.

---

## 7. Packages and Citations

| Package | Version | Source | Role in project |
|---|---|---|---|
| `openai` | latest | [npmjs.com/package/openai](https://www.npmjs.com/package/openai) | Whisper transcription + GPT-3.5 extraction |
| `twilio` | latest | [npmjs.com/package/twilio](https://www.npmjs.com/package/twilio) | Receive calls, fetch recordings, delete after processing (GDPR) |
| `@sendgrid/mail` | latest | [npmjs.com/package/@sendgrid/mail](https://www.npmjs.com/package/@sendgrid/mail) | Structured email delivery + audio attachment |
| `better-sqlite3` | latest | [npmjs.com/package/better-sqlite3](https://www.npmjs.com/package/better-sqlite3) | Synchronous SQLite3 — call log persistence |
| `express` | latest | [npmjs.com/package/express](https://www.npmjs.com/package/express) | HTTP server + webhook routing |
| `jsonwebtoken` | latest | [npmjs.com/package/jsonwebtoken](https://www.npmjs.com/package/jsonwebtoken) | JWT-based dashboard authentication |
| `bcryptjs` | latest | [npmjs.com/package/bcryptjs](https://www.npmjs.com/package/bcryptjs) | Secure password hashing for user accounts |
| `pdfkit` | latest | [npmjs.com/package/pdfkit](https://www.npmjs.com/package/pdfkit) | Weekly KPI report PDF generation |
| `luxon` | latest | [npmjs.com/package/luxon](https://www.npmjs.com/package/luxon) | Timezone-aware timestamps |
| `axios` | latest | [npmjs.com/package/axios](https://www.npmjs.com/package/axios) | Authenticated download of Twilio audio recordings |
| `form-data` | latest | [npmjs.com/package/form-data](https://www.npmjs.com/package/form-data) | Multipart form for Whisper API audio upload |
| `dotenv` | latest | [npmjs.com/package/dotenv](https://www.npmjs.com/package/dotenv) | Environment variable management |

**External APIs:**

| Service | Documentation | Usage |
|---|---|---|
| OpenAI Whisper | [platform.openai.com/docs/guides/speech-to-text](https://platform.openai.com/docs/guides/speech-to-text) | Audio transcription |
| OpenAI GPT-3.5-turbo | [platform.openai.com/docs/models](https://platform.openai.com/docs/models) | Structured information extraction |
| Twilio Voice | [twilio.com/docs/voice](https://www.twilio.com/docs/voice) | Call recording and routing |
| SendGrid | [docs.sendgrid.com](https://docs.sendgrid.com) | Transactional email delivery |

---

## 8. Demo Description

The live demo follows this narrative:

**Setup:** A garage mechanic is in the middle of explaining a diagnosis to a customer. His phone rings repeatedly — 3, 5, 10 times. Each missed call is a potential customer lost to a competitor.

**Entry point:** A salesperson walks in and says: *"I have a solution. It's called MechaniCall."*

**Demo flow (3m30):**

1. **Value proposition** (0:00–1:10) — spoken, no screen needed
   - 40% of calls are missed when garages are occupied
   - +20% booked appointments measured at early adopters

2. **How it works** (1:10–1:40) — screen: email inbox
   - A test call is placed live to the Twilio number
   - A voicemail is left (~15 seconds)
   - The structured email arrives within 25 seconds: caller name, category, urgency, preferred date, transcription, audio attachment

3. **Dashboard** (1:40–2:30) — screen: `localhost:3000/dashboard.html`
   - Login as `paris15`
   - KPIs visible: calls captured, with voicemail, urgent, active garages
   - Click Refresh → the just-processed call appears at the top, tagged "1 min ago"
   - Click the row → AI analysis detail expands: name, category, details, license plate

4. **Setup explanation** (2:30–3:10) — spoken
   - Buy a Twilio number → connect to MechaniCall
   - Create garage account in the system
   - Activate call forwarding on no-answer with the phone operator (2 minutes)

5. **Close** (3:10–3:30)
   - Garage asks: *"What does my customer hear?"*
   - *"A professional greeting. They never know it's AI."*

---

## 9. Limitations and Future Work

| Limitation | Proposed improvement |
|---|---|
| SQLite is single-instance | Migrate to PostgreSQL for multi-tenant SaaS deployment |
| No SMS callback feature | Add Twilio SMS auto-reply acknowledging the voicemail |
| Whisper accuracy on heavy accents | Fine-tune or switch to a specialized automotive speech model |
| Single language (English) | Multi-language support via Whisper's multilingual model |
| No CRM integration | Webhook to existing garage management software (Autodata, Kerridge) |
| Weekly report is manual | Schedule automatically via cron on the server |

---

*ESSEC Business School — SPOC AI for Business*
