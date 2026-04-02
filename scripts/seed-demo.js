/**
 * seed-demo.js — Populates the database with realistic French voicemail demo data.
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
  // ── Garage Auto Paris 15 ──────────────────────────────────────────────────
  {
    call_sid: 'CA001', from: '+33612345001', to: '+33123456789', garage: 'garage_paris_15',
    days: 0, hour: 9, duration: 47, has_message: 1,
    transcript: "Bonjour, je m'appelle Michel Renard, mon véhicule ne démarre plus ce matin, j'ai un voyant rouge allumé. C'est urgent, je suis bloqué au parking Montparnasse. Mon immatriculation c'est AB-421-ZK. Merci de me rappeler rapidement au 06 12 34 50 01.",
    analysis: { name: 'Michel Renard', motive_legend: 'panne', motive_details: 'véhicule ne démarre plus', date_preference: "aujourd'hui", is_urgent: true, plate_number: 'AB-421-ZK' }
  },
  {
    call_sid: 'CA002', from: '+33612345002', to: '+33123456789', garage: 'garage_paris_15',
    days: 0, hour: 10, duration: 32, has_message: 1,
    transcript: "Bonjour, je suis Marie-Claire Dupont. Je voulais prendre rendez-vous pour la révision annuelle de ma Peugeot 308. Je suis disponible jeudi prochain ou vendredi matin. Mon numéro c'est le 06 12 34 50 02. Merci.",
    analysis: { name: 'Marie-Claire Dupont', motive_legend: 'entretien / révision', motive_details: 'révision annuelle Peugeot 308', date_preference: 'jeudi (10-04-2026)', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA003', from: '+33612345003', to: '+33123456789', garage: 'garage_paris_15',
    days: 1, hour: 8, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA004', from: '+33612345004', to: '+33123456789', garage: 'garage_paris_15',
    days: 1, hour: 14, duration: 55, has_message: 1,
    transcript: "Bonjour c'est Thomas Girard, je rappelle pour savoir si ma voiture est prête. Vous deviez changer les plaquettes de frein avant. Vous m'aviez dit que ce serait fait pour aujourd'hui. Mon véhicule est une Renault Clio, immatriculation DK-789-LP. Merci.",
    analysis: { name: 'Thomas Girard', motive_legend: 'suivi / état des réparations', motive_details: 'voiture prête plaquettes frein', date_preference: "aujourd'hui", is_urgent: false, plate_number: 'DK-789-LP' }
  },
  {
    call_sid: 'CA005', from: '+33612345005', to: '+33123456789', garage: 'garage_paris_15',
    days: 2, hour: 9, duration: 41, has_message: 1,
    transcript: "Bonjour, Isabelle Morel à l'appareil. J'entends un bruit de claquement à l'avant droit depuis deux jours, surtout quand je tourne. C'est peut-être la rotule ou un amortisseur ? Est-ce que vous pouvez me prendre en urgence cette semaine ? Merci.",
    analysis: { name: 'Isabelle Morel', motive_legend: 'bruit / vibration', motive_details: 'claquement avant droit en virage', date_preference: 'cette semaine', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA006', from: '+33612345006', to: '+33123456789', garage: 'garage_paris_15',
    days: 2, hour: 11, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA007', from: '+33612345007', to: '+33123456789', garage: 'garage_paris_15',
    days: 3, hour: 16, duration: 38, has_message: 1,
    transcript: "Bonjour, je m'appelle Sébastien Faure. J'ai un pneu crevé sur mon Volkswagen Golf, je suis actuellement sur le côté de la route avenue de la République. C'est urgent, je dois récupérer mes enfants dans une heure. Immatriculation EF-033-PQ.",
    analysis: { name: 'Sébastien Faure', motive_legend: 'pneus / crevaison', motive_details: 'pneu crevé bord de route', date_preference: "aujourd'hui", is_urgent: true, plate_number: 'EF-033-PQ' }
  },
  {
    call_sid: 'CA008', from: '+33612345008', to: '+33123456789', garage: 'garage_paris_15',
    days: 4, hour: 9, duration: 28, has_message: 1,
    transcript: "Bonjour, Nathalie Simon. Je souhaiterais un devis pour le remplacement de mes quatre pneus hiver. J'ai une Audi A3. Merci de me rappeler au 06 12 34 50 08.",
    analysis: { name: 'Nathalie Simon', motive_legend: 'demande de devis / facturation', motive_details: 'devis 4 pneus hiver Audi A3', date_preference: 'pas précisé', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA009', from: '+33612345009', to: '+33123456789', garage: 'garage_paris_15',
    days: 4, hour: 17, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA010', from: '+33612345010', to: '+33123456789', garage: 'garage_paris_15',
    days: 5, hour: 10, duration: 44, has_message: 1,
    transcript: "Allô, bonjour. C'est François Petit, j'ai eu un petit accrochage au parking hier soir, la portière avant gauche est enfoncée. Je voudrais savoir si vous faites de la carrosserie et avoir un devis. Mon immatriculation c'est GH-567-RS.",
    analysis: { name: 'François Petit', motive_legend: 'carrosserie / accident', motive_details: 'portière enfoncée parking', date_preference: 'pas précisé', is_urgent: false, plate_number: 'GH-567-RS' }
  },
  {
    call_sid: 'CA011', from: '+33612345011', to: '+33123456789', garage: 'garage_paris_15',
    days: 6, hour: 8, duration: 29, has_message: 1,
    transcript: "Bonjour c'est Laure Charpentier. Je devais avoir rendez-vous mercredi pour le contrôle technique mais je dois l'annuler. Pouvez-vous me proposer un autre créneau la semaine prochaine ? Merci.",
    analysis: { name: 'Laure Charpentier', motive_legend: 'modification / annulation de RDV', motive_details: 'annulation contrôle technique', date_preference: 'semaine prochaine', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA012', from: '+33612345012', to: '+33123456789', garage: 'garage_paris_15',
    days: 7, hour: 15, duration: 35, has_message: 1,
    transcript: "Bonjour, je m'appelle Céline Rousseau. Mon pare-brise est fissuré suite à un caillou sur l'autoroute, une fissure d'environ 20 centimètres en bas à droite. Est-ce que vous pouvez le remplacer rapidement ? Merci.",
    analysis: { name: 'Céline Rousseau', motive_legend: 'pare-brise', motive_details: 'fissure pare-brise 20cm', date_preference: 'pas précisé', is_urgent: false, plate_number: 'inconnu' }
  },

  // ── Garage du Lac Lyon ────────────────────────────────────────────────────
  {
    call_sid: 'CA013', from: '+33607654001', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 0, hour: 9, duration: 51, has_message: 1,
    transcript: "Bonjour, je m'appelle Bruno Leroy. Ma voiture ne veut pas démarrer depuis ce matin, le moteur tourne mais ça ne part pas. J'ai une Citroën C3, immatriculation IJ-901-TU. Je suis bloqué devant chez moi à Lyon 7. C'est urgent, je travaille ce matin.",
    analysis: { name: 'Bruno Leroy', motive_legend: 'panne', motive_details: 'moteur tourne ne démarre pas', date_preference: "aujourd'hui", is_urgent: true, plate_number: 'IJ-901-TU' }
  },
  {
    call_sid: 'CA014', from: '+33607654002', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 1, hour: 11, duration: 33, has_message: 1,
    transcript: "Bonjour, Amélie Mercier. Je voudrais prendre rendez-vous pour la vidange de ma voiture et la vérification des freins avant. Je suis disponible n'importe quand la semaine du 7 avril. Merci.",
    analysis: { name: 'Amélie Mercier', motive_legend: 'entretien / révision', motive_details: 'vidange + vérification freins', date_preference: 'semaine du 07-04-2026', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA015', from: '+33607654003', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 2, hour: 8, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA016', from: '+33607654004', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 2, hour: 14, duration: 42, has_message: 1,
    transcript: "Bonsoir, Julien Fontaine. Est-ce que vous pouvez me dire les horaires d'ouverture du samedi ? Et aussi si vous faites les contrôles techniques le samedi matin ? Merci d'avance.",
    analysis: { name: 'Julien Fontaine', motive_legend: "demande d'information", motive_details: 'horaires samedi et CT', date_preference: 'samedi', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA017', from: '+33607654005', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 3, hour: 9, duration: 38, has_message: 1,
    transcript: "Bonjour je m'appelle Patrick Moreau. Ma voiture est chez vous depuis lundi pour la courroie de distribution. Vous m'aviez dit qu'elle serait prête mercredi. Je passe la récupérer cet après-midi, est-ce que c'est bon ? Immatriculation KL-234-VW.",
    analysis: { name: 'Patrick Moreau', motive_legend: 'récupération véhicule', motive_details: 'récupération après courroie distribution', date_preference: "aujourd'hui", is_urgent: false, plate_number: 'KL-234-VW' }
  },
  {
    call_sid: 'CA018', from: '+33607654006', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 4, hour: 10, duration: 0, has_message: 0,
    transcript: null, analysis: null
  },
  {
    call_sid: 'CA019', from: '+33607654007', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 5, hour: 16, duration: 45, has_message: 1,
    transcript: "Bonjour, Valérie Blanc. J'ai besoin de faire le contrôle technique de ma voiture avant fin avril, sinon je risque une amende. Est-ce que vous avez des créneaux disponibles cette semaine ou la semaine prochaine ? Merci.",
    analysis: { name: 'Valérie Blanc', motive_legend: 'contrôle technique', motive_details: 'CT urgent avant fin avril', date_preference: 'cette semaine ou semaine prochaine', is_urgent: false, plate_number: 'inconnu' }
  },
  {
    call_sid: 'CA020', from: '+33607654008', to: '+33987654321', garage: 'garage_lac_lyon',
    days: 6, hour: 11, duration: 36, has_message: 1,
    transcript: "Bonjour, je m'appelle Nicolas Garnier. J'entends un sifflement quand je freine, surtout à basse vitesse. Ça fait une semaine que ça dure. Est-ce que c'est les plaquettes ? Je voudrais que vous regardiez ça rapidement. Immatriculation MN-456-XY.",
    analysis: { name: 'Nicolas Garnier', motive_legend: 'freins', motive_details: 'sifflement freinage basse vitesse', date_preference: 'pas précisé', is_urgent: false, plate_number: 'MN-456-XY' }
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

console.log(`✅ Seed terminé : ${callsInserted} appels, ${messagesInserted} messages insérés.`);
db.close();
