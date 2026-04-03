import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const dbFile = path.join(process.cwd(), "voicemail.db");

if (!fs.existsSync(dbFile)) {
  console.log("📁 Création de la base SQLite...");
  fs.writeFileSync(dbFile, "");
}

const db = new Database(dbFile);

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'garage',
  garage_id TEXT,
  display_name TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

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
`);

export function saveCall(callData) {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO calls (call_sid, from_number, to_number, start_time, end_time, duration, status, has_message, garage_id)
    VALUES (@call_sid, @from_number, @to_number, @start_time, @end_time, @duration, @status, @has_message, @garage_id)
  `);
  stmt.run(callData);
}

export function saveMessage(messageData) {
  const stmt = db.prepare(`
    INSERT INTO messages (call_sid, garage_id, from_number, transcript, analysis, sent_at)
    VALUES (@call_sid, @garage_id, @from_number, @transcript, @analysis, @sent_at)
  `);
  stmt.run(messageData);
}

export function createUser({ username, password_hash, role, garage_id, display_name }) {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO users (username, password_hash, role, garage_id, display_name)
    VALUES (@username, @password_hash, @role, @garage_id, @display_name)
  `);
  return stmt.run({ username, password_hash, role: role || 'garage', garage_id: garage_id || null, display_name: display_name || null });
}

export function findUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
}

export function getAllCalls() {
  return db.prepare(`
    SELECT c.*, m.transcript, m.analysis
    FROM calls c
    LEFT JOIN messages m ON c.call_sid = m.call_sid
    ORDER BY c.created_at DESC
  `).all();
}

export function getRecentCalls(fromNumber, garageId) {
  return db.prepare(`
    SELECT created_at, has_message
    FROM calls
    WHERE from_number = ?
      AND garage_id = ?
      AND status NOT LIKE 'blocked%'
      AND created_at > datetime('now', '-7 days')
    ORDER BY created_at DESC
  `).all(fromNumber, garageId);
}

console.log("✅ Base SQLite initialisée.");

export default db;
