# PitCall — AI Voicemail Assistant for Auto Garages

> *"Never miss a customer call again."*
> 
> **AAA Application** — Autonomous AI Agent that transcribes, understands, and routes voicemail messages for auto repair garages — in real time, 24/7.

---

## What is PitCall?

Auto repair garages miss dozens of customer calls daily. Each missed call is a potential lost booking — a revenue gap that compounds over time.

**PitCall** is an autonomous AI-powered voicemail assistant that:
1. **Captures** every missed call via a Twilio phone number
2. **Transcribes** the voice message using OpenAI Whisper (Speech-to-Text)
3. **Understands** the message using GPT-3.5 — extracting name, repair category, urgency, license plate, and preferred appointment date
4. **Notifies** the garage instantly with a structured email summary + audio attachment
5. **Reports** KPIs weekly via an auto-generated PDF sent by email
6. **Displays** all activity in a real-time web dashboard

The entire pipeline is **fully autonomous** — zero human intervention required for the core flow.

---

## Architecture

```
Incoming Call (missed)
        │
        ▼
   [Twilio]  ──── records audio ────►  [POST /email-voicemail]
                                               │
                              ┌────────────────┤
                              │                │
                              ▼                ▼
                    [OpenAI Whisper]      [Country Filter]
                    Speech → Text         (blocks spam)
                              │
                              ▼
                       [GPT-3.5-turbo]
                       Structured JSON extraction:
                       • name
                       • motive_legend  (15 categories)
                       • motive_details (free text, 5 words)
                       • date_preference
                       • is_urgent
                       • plate_number
                              │
                     ┌────────┴──────────┐
                     ▼                   ▼
              [SendGrid Email]      [SQLite DB]
              Structured summary    Persistent log
              + audio attachment
                              │
                              ▼
                     [Dashboard /dashboard.html]
                     Real-time visualization
```

---

## Value Proposition

| Without PitCall | With PitCall |
|---|---|
| Voicemail played manually, often ignored | Structured email lands in inbox instantly |
| No categorization — all calls look the same | AI-tagged by repair type, urgency, license plate |
| No visibility into missed call patterns | Dashboard + weekly KPI report |
| Urgent breakdowns lost in the queue | 🚨 Urgent flag triggers priority handling |
| Revenue leak from missed bookings | Every call captured, every message actioned |

**Estimated value at scale:** A garage missing 5 bookings/week × €150 avg ticket = **€39,000/year recovered**.

---

## Tech Stack

| Layer | Technology | Role |
|---|---|---|
| Phone infrastructure | **Twilio** | Receive calls, record audio, TwiML routing |
| Speech-to-Text | **OpenAI Whisper** (`whisper-1`) | Transcribe French voicemails |
| NLU / Extraction | **OpenAI GPT-3.5-turbo** | Extract structured data from transcription |
| Backend | **Node.js + Express** | API server, webhook handler |
| Database | **SQLite (better-sqlite3)** | Lightweight persistent storage |
| Email delivery | **SendGrid** | Transactional email + PDF reports |
| PDF generation | **PDFKit** | Weekly reports, pure Node.js (no headless browser) |
| Date handling | **Luxon** | Timezone-aware timestamps (Europe/Paris) |
| Dashboard | **Vanilla HTML/CSS/JS** | Real-time call visualization |

---

## AI Prompts Used

### Prompt 1 — GPT-3.5-turbo: Structured Extraction

This is the core AI prompt in `utils/gpt-extractor.js`. Key design decisions:
- **Closed vocabulary** for `motive_legend`: forces consistent categorization across garages
- **`response_format: json_object`**: eliminates parsing failures
- **Temperature 0.1**: maximizes determinism (no creative hallucinations)
- **Concise `motive_details`** (max 5 words): optimized for email subject lines

```
Tu es un extracteur de données pour des messages vocaux de garages automobiles français.
Analyse la transcription et retourne un JSON strict avec ces champs :

1. "name" : nom complet du client. Si absent ou incertain, "inconnu".
2. "motive_legend" : choisis EXACTEMENT un motif dans cette liste :
   [panne, carrosserie / accident, entretien / révision, contrôle technique,
    freins, pneus / crevaison, pare-brise, bruit / vibration,
    récupération véhicule, suivi / état des réparations,
    demande de devis / facturation, prise de rendez-vous,
    modification / annulation de RDV, demande d'information, réservation parking]
3. "motive_details" : résumé concis du besoin (max 5 mots). Ex: "fuite d'huile moteur".
4. "date_preference" : date mentionnée au format "jour (JJ-MM-AAAA)". Si absente: "pas précisé".
5. "is_urgent" : true si le client mentionne panne, bloqué, remorquage, urgent. Sinon false.
6. "plate_number" : immatriculation française (ex: AB-123-CD). Si absente: "inconnu".

Transcription : """[TRANSCRIPT]"""
```

### Prompt 2 — Whisper: Speech-to-Text

No custom prompt — Whisper is called with `language: 'fr'` to force French transcription and reduce hallucinations on proper nouns.

```javascript
form.append('model', 'whisper-1');
form.append('language', 'fr');        // forces French decoding
form.append('response_format', 'text');
```

### AI Tools Used During Development

| Tool | Usage |
|---|---|
| **ChatGPT / Claude** | Architecture design, prompt engineering, debugging async flows |
| **GitHub Copilot** | Boilerplate generation for Express routes, SQLite queries |
| **Claude Code** | Refactoring, adding dashboard, generating demo data |

---

## Packages & Citations

| Package | Source | Purpose |
|---|---|---|
| `openai` | [npmjs.com/package/openai](https://www.npmjs.com/package/openai) | OpenAI API client (Whisper + GPT) |
| `twilio` | [npmjs.com/package/twilio](https://www.npmjs.com/package/twilio) | Twilio API client |
| `@sendgrid/mail` | [npmjs.com/package/@sendgrid/mail](https://www.npmjs.com/package/@sendgrid/mail) | Email delivery |
| `better-sqlite3` | [npmjs.com/package/better-sqlite3](https://www.npmjs.com/package/better-sqlite3) | Synchronous SQLite3 bindings |
| `express` | [npmjs.com/package/express](https://www.npmjs.com/package/express) | Web framework |
| `pdfkit` | [npmjs.com/package/pdfkit](https://www.npmjs.com/package/pdfkit) | PDF generation |
| `luxon` | [npmjs.com/package/luxon](https://www.npmjs.com/package/luxon) | Date/time with timezone support |
| `axios` | [npmjs.com/package/axios](https://www.npmjs.com/package/axios) | HTTP client (audio download) |
| `dotenv` | [npmjs.com/package/dotenv](https://www.npmjs.com/package/dotenv) | Environment variable management |

---

## User Guide

### Prerequisites

- Node.js ≥ 22
- A Twilio account (free trial works) with a phone number
- An OpenAI API key
- A SendGrid account (free tier works)

### 1. Clone and install

```bash
git clone <repo-url>
cd AssignmentSPOCAI
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
# Edit .env with your API keys
```

Required variables:
- `ACCOUNT_SID` + `AUTH_TOKEN` — from Twilio console
- `OPENAI_API_KEY` — from OpenAI platform
- `SENDGRID_API_SECRET` — from SendGrid settings
- `PUBLIC_SERVER_URL` — your server's public URL (use [ngrok](https://ngrok.com) for local dev)

### 3. Configure garages

Edit `garages.json` to add your Twilio number(s):

```json
{
  "+33XXXXXXXXX": {
    "id": "my_garage",
    "name": "My Garage Name",
    "to_email": "garage@email.com",
    "from_email": "noreply@yourdomain.com"
  }
}
```

> Note: the `from_email` must be a verified sender in SendGrid.

### 4. Seed demo data (optional)

```bash
npm run seed
```

This populates the database with 20 realistic French voicemail records for demo purposes.

### 5. Start the server

```bash
npm start
# → http://localhost:3000/dashboard.html
```

### 6. Configure Twilio (for live calls)

In your Twilio console, set the webhook for your phone number:
- **Voice webhook**: `https://YOUR_URL/twiml/voicemail/YOUR_ENCODED_NUMBER`
- **Status callback**: `https://YOUR_URL/missed-call-email`
- **Method**: POST

For local development, expose your server with:
```bash
ngrok http 3000
# Use the ngrok URL as PUBLIC_SERVER_URL in .env
```

### 7. Test the flow

Call your Twilio number, leave a voice message in French. Within ~20 seconds:
- An email arrives at the garage address with the AI-structured summary
- The call appears in the dashboard at `http://localhost:3000/dashboard.html`

---

## Project Structure

```
AssignmentSPOCAI/
├── server.js              # Main Express server + Twilio webhook handlers
├── db.js                  # SQLite connection and query functions
├── garages.json           # Garage configuration (phone → email mapping)
├── package.json
├── .env.example           # Environment variable template
├── utils/
│   ├── gpt-extractor.js   # Core AI: GPT-3.5 structured extraction
│   └── extractors.js      # Utility functions (phone normalization, HTML escaping)
├── jobs/
│   └── weekly-report.js   # Weekly PDF report generator (runs as a scheduled job)
├── scripts/
│   └── seed-demo.js       # Demo data seeder
└── public/
    └── dashboard.html     # Real-time web dashboard
```

---

## Author

**Louis Becker** — ESSEC Business School  
Assignment: SPOC AI for Business
