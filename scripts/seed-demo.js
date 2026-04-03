/**
 * seed-demo.js — Populates the database with realistic English voicemail demo data.
 * Run with: npm run seed
 * WARNING: This will wipe existing data and replace it with demo data.
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'voicemail.db');

const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    call_sid TEXT UNIQUE,
    from_number TEXT,
    to_number TEXT,
    start_time TEXT,
    end_time TEXT,
    duration INTEGER,
    status TEXT,
    has_message INTEGER DEFAULT 0,
    garage_id TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    call_sid TEXT,
    garage_id TEXT,
    from_number TEXT,
    transcript TEXT,
    analysis TEXT,
    sent_at TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
  DELETE FROM messages;
  DELETE FROM calls;
`);

// Helper: ISO datetime string N days ago + random hour
function daysAgo(n, hour = null) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour ?? (8 + Math.floor(Math.random() * 10)));
  d.setMinutes(Math.floor(Math.random() * 60));
  d.setSeconds(0);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

const DEMO_DATA = [
  // ── Paris 15 Auto Garage ──────────────────────────────────────────────────
  {
    call_sid: 'CA001', from: '+33612345001', to: '+33123456789', garage: 'garage_paris_15',
    days: 0, hour: 9, duration: 47, has_message: 1,
    transcript: "Hi, my name is Michael Reynolds, my car won't start this morning, I have a red warning light on. It's urgent, I'm stranded in the Montparnasse parking lot. My license plate is AB-421-ZK. Please call me back as soon as possible at 06 12 34 50 01.",
    analysis: { name: 'Michael Reynolds', motive_legend: 'breakdown / engine failure', motive_details: 'car won\'t start', date_preference: 'today', is_urgent: true, plate_number: 'AB-421-ZK' }
  },
  {
    call_sid: 'CA002', from: '+33612345002', to: '+33123456789', garage: 'garage_paris_15',
    days: 0, hour: 10, duration: 32, has_message: 1,
    transcript: "Hello, this is Mary Clarke. I'd like to book an appointment for the annual service on my Peugeot 308. I'm available next Thursday or Friday morning. My number is 06 12 34 50 02. Thank you.",
    analysis: { name: 'Mary Clarke', motive_legend: 'service / oil change', motive_details: 'annual service Peugeot 308', date_preference: 'Thursday (04-10-2026)', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA003', from: '+33612345003', to: '+33123456789', garage: 'garage_paris_15',
    days: 1, hour: 8, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA004', from: '+33612345004', to: '+33123456789', garage: 'garage_paris_15',
    days: 1, hour: 14, duration: 55, has_message: 1,
    transcript: "Hi this is Thomas Grant, I'm calling to check if my car is ready. You were supposed to replace the front brake pads. You told me it would be done today. My vehicle is a Renault Clio, license plate DK-789-LP. Thanks.",
    analysis: { name: 'Thomas Grant', motive_legend: 'repair status update', motive_details: 'car ready brake pads', date_preference: 'today', is_urgent: false, plate_number: 'DK-789-LP' }
  },
  {
    call_sid: 'CA005', from: '+33612345005', to: '+33123456789', garage: 'garage_paris_15',
    days: 2, hour: 9, duration: 41, has_message: 1,
    transcript: "Hello, this is Isabella Moore speaking. I've been hearing a clunking noise from the front right for two days, especially when turning. Could be the ball joint or a shock absorber? Can you fit me in urgently this week? Thank you.",
    analysis: { name: 'Isabella Moore', motive_legend: 'noise / vibration', motive_details: 'clunking front right turning', date_preference: 'this week', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA006', from: '+33612345006', to: '+33123456789', garage: 'garage_paris_15',
    days: 2, hour: 11, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA007', from: '+33612345007', to: '+33123456789', garage: 'garage_paris_15',
    days: 3, hour: 16, duration: 38, has_message: 1,
    transcript: "Hello, my name is Sebastian Ford. I have a flat tire on my Volkswagen Golf, I'm currently pulled over on the side of République Avenue. It's urgent, I need to pick up my kids in an hour. License plate EF-033-PQ.",
    analysis: { name: 'Sebastian Ford', motive_legend: 'tires / flat tire', motive_details: 'flat tire roadside', date_preference: 'today', is_urgent: true, plate_number: 'EF-033-PQ' }
  },
  {
    call_sid: 'CA008', from: '+33612345008', to: '+33123456789', garage: 'garage_paris_15',
    days: 4, hour: 9, duration: 28, has_message: 1,
    transcript: "Hello, Natalie Simon here. I'd like a quote for replacing all four winter tires. I drive an Audi A3. Please call me back at 06 12 34 50 08.",
    analysis: { name: 'Natalie Simon', motive_legend: 'quote / billing', motive_details: 'quote 4 winter tires Audi A3', date_preference: 'not specified', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA009', from: '+33612345009', to: '+33123456789', garage: 'garage_paris_15',
    days: 4, hour: 17, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA010', from: '+33612345010', to: '+33123456789', garage: 'garage_paris_15',
    days: 5, hour: 10, duration: 44, has_message: 1,
    transcript: "Hello. This is Frank Peters, I had a small collision in the parking lot last night, the front left door is dented. I'd like to know if you do bodywork and get a quote. My license plate is GH-567-RS.",
    analysis: { name: 'Frank Peters', motive_legend: 'bodywork / accident damage', motive_details: 'dented door parking lot', date_preference: 'not specified', is_urgent: false, plate_number: 'GH-567-RS' }
  },
  {
    call_sid: 'CA011', from: '+33612345011', to: '+33123456789', garage: 'garage_paris_15',
    days: 6, hour: 8, duration: 29, has_message: 1,
    transcript: "Hello this is Laura Chapman. I had a Wednesday appointment for my MOT but I need to cancel it. Could you offer me another slot next week? Thank you.",
    analysis: { name: 'Laura Chapman', motive_legend: 'appointment change / cancellation', motive_details: 'cancel MOT appointment', date_preference: 'next week', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA012', from: '+33612345012', to: '+33123456789', garage: 'garage_paris_15',
    days: 7, hour: 15, duration: 35, has_message: 1,
    transcript: "Hello, my name is Celine Ross. My windshield is cracked from a stone on the highway, there's about an 8-inch crack at the bottom right. Can you replace it quickly? Thanks.",
    analysis: { name: 'Celine Ross', motive_legend: 'windshield', motive_details: 'cracked windshield 8 inch', date_preference: 'not specified', is_urgent: false, plate_number: 'unknown' }
  },

  // ── Lyon Lake Garage ────────────────────────────────────────────────────
  {
    call_sid: 'CA013', from: '+33607654001', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 0, hour: 9, duration: 51, has_message: 1,
    transcript: "Hello, my name is Brian Lee. My car won't start this morning, the engine turns over but won't fire. I have a Citroën C3, license plate IJ-901-TU. I'm stranded outside my home in Lyon 7. It's urgent, I have work this morning.",
    analysis: { name: 'Brian Lee', motive_legend: 'breakdown / engine failure', motive_details: 'engine cranks won\'t start', date_preference: 'today', is_urgent: true, plate_number: 'IJ-901-TU' }
  },
  {
    call_sid: 'CA014', from: '+33607654002', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 1, hour: 11, duration: 33, has_message: 1,
    transcript: "Hello, Amy Mitchell here. I'd like to book an appointment for an oil change and a check on my front brakes. I'm available anytime during the week of April 7th. Thank you.",
    analysis: { name: 'Amy Mitchell', motive_legend: 'service / oil change', motive_details: 'oil change + brake check', date_preference: 'week of 04-07-2026', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA015', from: '+33607654003', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 2, hour: 8, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA016', from: '+33607654004', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 2, hour: 14, duration: 42, has_message: 1,
    transcript: "Good evening, Julian Foster here. Could you let me know your Saturday opening hours? And also whether you do MOTs on Saturday mornings? Thanks in advance.",
    analysis: { name: 'Julian Foster', motive_legend: 'general inquiry', motive_details: 'Saturday hours and MOT', date_preference: 'Saturday', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA017', from: '+33607654005', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 3, hour: 9, duration: 38, has_message: 1,
    transcript: "Hello, my name is Patrick Morris. My car has been with you since Monday for the timing belt. You told me it would be ready by Wednesday. I'm coming to pick it up this afternoon, is that okay? License plate KL-234-VW.",
    analysis: { name: 'Patrick Morris', motive_legend: 'vehicle pickup', motive_details: 'pickup after timing belt', date_preference: 'today', is_urgent: false, plate_number: 'KL-234-VW' }
  },
  {
    call_sid: 'CA018', from: '+33607654006', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 4, hour: 10, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA019', from: '+33607654007', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 5, hour: 16, duration: 45, has_message: 1,
    transcript: "Hello, Valerie White here. I need to get my MOT done before the end of April or I'll get a fine. Do you have any available slots this week or next week? Thank you.",
    analysis: { name: 'Valerie White', motive_legend: 'MOT / roadworthiness test', motive_details: 'MOT urgent before end April', date_preference: 'this week or next week', is_urgent: false, plate_number: 'unknown' }
  },
  {
    call_sid: 'CA020', from: '+33607654008', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 6, hour: 11, duration: 36, has_message: 1,
    transcript: "Hello, my name is Nick Gardner. I've been hearing a squealing noise when I brake, especially at low speed. It's been going on for a week. Could it be the brake pads? I'd like you to check it soon. License plate MN-456-XY.",
    analysis: { name: 'Nick Gardner', motive_legend: 'brakes', motive_details: 'squealing brakes low speed', date_preference: 'not specified', is_urgent: false, plate_number: 'MN-456-XY' }
  },
];

// Insert calls and messages
const insertCall = db.prepare(`
  INSERT OR IGNORE INTO calls (call_sid, from_number, to_number, start_time, end_time, duration, status, has_message, garage_id, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertMessage = db.prepare(`
  INSERT INTO messages (call_sid, garage_id, from_number, transcript, analysis, sent_at, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

let callsInserted = 0;
let messagesInserted = 0;

for (const d of DEMO_DATA) {
  const createdAt = daysAgo(d.days, d.hour);
  const status = d.has_message ? 'completed' : 'missed';

  insertCall.run(
    d.call_sid, d.from, d.to, createdAt, createdAt,
    d.duration, status, d.has_message, d.garage, createdAt
  );
  callsInserted++;

  if (d.has_message && d.transcript && d.analysis) {
    insertMessage.run(
      d.call_sid, d.garage, d.from,
      d.transcript, JSON.stringify(d.analysis),
      createdAt, createdAt
    );
    messagesInserted++;
  }
}

console.log(`✅ Seed complete: ${callsInserted} calls, ${messagesInserted} messages inserted.`);
db.close();
