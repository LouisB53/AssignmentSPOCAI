/**
 * MechaniCall — Create default users
 * Run once: npm run create-users
 *
 * Default accounts:
 *   admin     / Admin2025!     (full access)
 *   paris15   / Paris15!       (Paris 15 Auto Garage)
 *   laclyon   / Lyon2025!      (Lyon Lake Garage)
 */
import bcrypt from "bcryptjs";
import { createUser, findUserByUsername } from "../db.js";

const USERS = [
  {
    username: "admin",
    password: process.env.ADMIN_PASSWORD || "Admin2025!",
    role: "admin",
    garage_id: null,
    display_name: "Admin",
  },
  {
    username: "paris15",
    password: process.env.PARIS15_PASSWORD || "Paris15!",
    role: "garage",
    garage_id: "garage_paris_15",
    display_name: "Paris 15 Auto Garage",
  },
  {
    username: "laclyon",
    password: process.env.LACLYON_PASSWORD || "Lyon2025!",
    role: "garage",
    garage_id: "garage_lac_lyon",
    display_name: "Lyon Lake Garage",
  },
];

const SALT_ROUNDS = 10;

console.log("🔐 Creating MechaniCall users...\n");

for (const u of USERS) {
  const existing = findUserByUsername(u.username);
  if (existing) {
    console.log(`  ⚠  ${u.username} — already exists, skipped`);
    continue;
  }
  const password_hash = await bcrypt.hash(u.password, SALT_ROUNDS);
  createUser({ username: u.username, password_hash, role: u.role, garage_id: u.garage_id, display_name: u.display_name });
  console.log(`  ✅ ${u.username.padEnd(12)} role=${u.role.padEnd(6)}  password=${u.password}`);
}

console.log("\n✔  Done. Users ready to log in at /login.html");
