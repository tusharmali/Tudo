/**
 * Set a user's password (bcrypt) by email, via the active data layer.
 *   ADMIN_EMAIL=you@co NEW_ADMIN_PW=secret DB_DRIVER=pg npx tsx scripts/set-admin-pw.ts
 * ADMIN_EMAIL defaults to SEED_ADMIN_EMAIL from .env.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import bcrypt from "bcryptjs";
import { allRows, updateWhere } from "../lib/db";

async function main() {
  const email = String(process.env.ADMIN_EMAIL ?? process.env.SEED_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const pw = String(process.env.NEW_ADMIN_PW ?? "");
  if (!email || !pw) { console.error("Need ADMIN_EMAIL (or SEED_ADMIN_EMAIL) + NEW_ADMIN_PW"); process.exit(1); }
  const found = (await allRows("Users")).some((u) => (u.email ?? "").trim().toLowerCase() === email);
  if (!found) { console.error(`No user with that email.`); process.exit(1); }
  const passwordHash = await bcrypt.hash(pw, 10);
  const n = await updateWhere("Users", (u) => (u.email ?? "").trim().toLowerCase() === email, { passwordHash });
  console.log(`password updated for ${n} user(s).`);
}

main().then(() => process.exit(0)).catch((e) => { console.error("FAILED:", e); process.exit(1); });
