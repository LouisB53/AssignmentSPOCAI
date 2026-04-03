# MechaniCall — AI Voicemail Assistant for Auto Garages

> *"Never miss a customer call again."*
>
> **AAA Application** — Autonomous AI Agent that transcribes, understands, and routes voicemail messages for auto repair garages — in real time, 24/7.

---

## What is MechaniCall?

Auto repair garages miss up to 40% of customer calls daily when mechanics are busy with repairs. Each missed call is a potential lost booking — a revenue gap that compounds over time.

**MechaniCall** is an autonomous AI-powered voicemail assistant that:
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

| Without MechaniCall | With MechaniCall |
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
| Speech-to-Text | **OpenAI Whisper** (`whisper-1`) | Transcribe voicemails |
| NLU / Extraction | **OpenAI GPT-3.5-turbo** | Extract structured data from transcription |
| Backend | **Node.js + Express** | API server, webhook handler |
| Database | **SQLite (better-sqlite3)** | Lightweight persistent storage |
| Email delivery | **SendGrid** | Transactional email + PDF reports |
| PDF generation | **PDFKit** | Weekly reports, pure Node.js |
| Date handling | **Luxon** | Timezone-aware timestamps |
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

Transcription: """[TRANSCRIPT]"""
```

### Prompt 2 — Whisper: Speech-to-Text

No custom prompt — Whisper is called with `language: 'en'` to force English transcription and reduce hallucinations on proper nouns.

```javascript
form.append('model', 'whisper-1');
form.append('language', 'en');
form.append('response_format', 'text');
```

### AI Tools Used During Development

| Tool | Usage |
|---|---|
| **ChatGPT / Claude** | Architecture design, prompt engineering, debugging async flows |
| **GitHub Copilot** | Boilerplate generation for Express routes, SQLite queries |
| **Claude Code** | Refactoring, dashboard, demo data generation |

---

## Dataset

The `data/voicemail_dataset_100.json` file contains **100 labeled voicemail transcripts** across all 15 categories. This dataset was used to:
- Validate the 15-category taxonomy covers real-world garage call patterns
- Test the GPT extraction prompt for accuracy and edge cases
- Demonstrate the diversity of call types the system handles

Each entry contains a realistic voicemail transcript paired with its expected classification output (name, motive_legend, motive_details, is_urgent, date_preference, plate_number).

**Category distribution:**

| Category | Count |
|---|---|
| breakdown / engine failure | 12 |
| service / oil change | 10 |
| brakes | 7 |
| tires / flat tire | 7 |
| bodywork / accident damage | 6 |
| MOT / roadworthiness test | 7 |
| appointment booking | 7 |
| noise / vibration | 7 |
| quote / billing | 6 |
| repair status update | 6 |
| vehicle pickup | 5 |
| appointment change / cancellation | 5 |
| general inquiry | 5 |
| windshield | 5 |
| parking reservation | 1 |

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
cd mechanicall
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
# Edit .env with your API keys
```

Required variables:
- `ACCOUNT_SID` + `AUTH_TOKEN` — from [Twilio console](https://console.twilio.com)
- `OPENAI_API_KEY` — from [OpenAI platform](https://platform.openai.com/api-keys)
- `SENDGRID_API_SECRET` — from [SendGrid settings](https://app.sendgrid.com/settings/api_keys)
- `PUBLIC_SERVER_URL` — your server's public URL (use [ngrok](https://ngrok.com) for local dev)
- `JWT_SECRET` — any random string (used to sign login tokens)

### 3. Configure garages

Edit `garages.json` to map your Twilio number(s) to garage email addresses:

```json
{
  "+33XXXXXXXXX": {
    "id": "my_garage",
    "name": "My Garage Name",
    "to_email": "garage@example.com",
    "from_email": "noreply@yourdomain.com"
  }
}
```

> The `from_email` must be a **verified sender** in SendGrid.

### 4. Create user accounts

```bash
npm run create-users
```

This creates three default accounts — one admin and one per garage. Passwords are set via `.env` variables (`ADMIN_PASSWORD`, `PARIS15_PASSWORD`, `LACLYON_PASSWORD`) or fall back to the defaults in `scripts/create-users.js`.

### 5. Seed demo data (optional)

```bash
npm run seed
```

Populates the database with 20 realistic English voicemail records for demo or testing purposes. **Warning: this wipes existing call data.**

### 6. Start the server

```bash
npm start
```

Then open: [http://localhost:3000/dashboard.html](http://localhost:3000/dashboard.html)

Log in with one of the demo accounts:

| Username | Password | Access |
|---|---|---|
| `admin` | `Admin2025!` | All garages |
| `paris15` | `Paris15!` | Paris 15 Auto Garage only |
| `laclyon` | `Lyon2025!` | Lyon Lake Garage only |

### 7. Configure Twilio for live calls

**Option A — Using a Twilio Function (recommended):**

1. Create a Twilio Function with the following code:
```javascript
exports.handler = function(context, event, callback) {
  const twiml = new Twilio.twiml.VoiceResponse();
  const baseUrl = context.MECHANICALL_SERVER_URL;
  twiml.record({
    action: baseUrl + "/email-voicemail",
    method: 'POST',
    maxLength: 60,
    timeout: 3,
    playBeep: true,
  });
  twiml.hangup();
  callback(null, twiml);
};
```
2. Set the environment variable `MECHANICALL_SERVER_URL` in the Twilio Function to your server URL (ngrok URL for local dev).
3. In your Twilio phone number settings, set **A call comes in → Function → your function**.

**Option B — Direct webhook:**

In your Twilio phone number settings:
- **Voice URL**: `https://YOUR_URL/twiml/voicemail/YOUR_ENCODED_TWILIO_NUMBER`
- **Method**: POST

### 8. Set up call forwarding on your existing line

Ask your phone operator to activate **"call forwarding on no answer"** to your Twilio number. This is a standard operator feature — usually set up in 2 minutes via your operator's app or by calling their support line.

Once active: when the garage doesn't pick up within N rings, the call is forwarded to Twilio → recorded → processed by MechaniCall.

### 9. Test the full flow

1. Call your Twilio number and leave a voice message
2. Within ~20 seconds, a structured email arrives at the garage address
3. Refresh the dashboard — the call appears with AI-extracted details

### 10. Local development with ngrok

```bash
# Start your server
node server.js

# In a separate terminal, expose it publicly
ngrok http 3000

# Copy the ngrok URL (e.g. https://xxxx.ngrok-free.app)
# Set it as PUBLIC_SERVER_URL in .env
# Set it as MECHANICALL_SERVER_URL in your Twilio Function
```

> ngrok URLs change every time you restart ngrok (free tier). Update the Twilio Function variable each session.

---

## Project Structure

```
mechanicall/
├── server.js              # Main Express server + Twilio webhook handlers
├── db.js                  # SQLite connection and query functions
├── garages.json           # Garage configuration (phone → email mapping)
├── package.json
├── .env.example           # Environment variable template
├── data/
│   └── voicemail_dataset_100.json   # 100 labeled voicemail examples
├── utils/
│   ├── gpt-extractor.js   # Core AI: GPT-3.5 structured extraction
│   └── extractors.js      # Utility functions (phone normalization, HTML escaping)
├── jobs/
│   └── weekly-report.js   # Weekly PDF report generator
├── scripts/
│   ├── seed-demo.js       # Demo data seeder (20 calls)
│   └── create-users.js    # User account setup
└── public/
    ├── dashboard.html     # Real-time web dashboard
    └── login.html         # Authentication page
```

---

## Security Notes

- Never commit your `.env` file — it is excluded by `.gitignore`
- Change `JWT_SECRET` to a long random string in production
- The `BCC_EMAIL` env variable can be set to monitor all outgoing emails
- Non-French calls are automatically blocked (configurable via `CallerCountry` check in `server.js`)

---

## Author

Antoine TASTE
Ismail GHMIMAT
Kamel FALHALGOU
Louis BECKER
Tanguy TONEL
