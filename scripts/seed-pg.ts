/**
 * Seed the Postgres backend: default Settings + AttendanceConfig, and the first
 * super-admin login from SEED_ADMIN_* env. Uses the active data layer (lib/db),
 * so it works against self-hosted Postgres (DB_DRIVER=pg) or Neon. Idempotent.
 *   DB_DRIVER=pg npx tsx scripts/seed-pg.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import bcrypt from "bcryptjs";
import { allRows, appendRow, genId } from "../lib/db";
import { SETTINGS_DEFAULTS, ATTENDANCE_CONFIG_DEFAULTS } from "../lib/schema";

async function seedKV(tab: string, defaults: Record<string, string>) {
  const have = new Set((await allRows(tab)).map((r) => r.key));
  let added = 0;
  for (const [key, value] of Object.entries(defaults)) {
    if (!have.has(key)) { await appendRow(tab, { key, value }); added++; }
  }
  console.log(`${tab}: +${added} default(s) (had ${have.size})`);
}

async function main() {
  await seedKV("Settings", SETTINGS_DEFAULTS);
  await seedKV("AttendanceConfig", ATTENDANCE_CONFIG_DEFAULTS);

  const email = String(process.env.SEED_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = String(process.env.SEED_ADMIN_PASSWORD ?? "");
  const name = String(process.env.SEED_ADMIN_NAME ?? "Super Admin").trim();
  const handle = String(process.env.SEED_ADMIN_HANDLE ?? "admin").trim();

  if (!email || !password) {
    console.log("No SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD set — skipped creating a login.");
    console.log("DONE");
    return;
  }

  const exists = (await allRows("Users")).some(
    (u) => (u.email ?? "").trim().toLowerCase() === email,
  );
  if (exists) {
    console.log(`super-admin already exists for that email (left untouched).`);
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    await appendRow("Users", {
      id: genId("u"),
      name,
      handle,
      email,
      passwordHash,
      role: "superadmin",
      department: "Leadership",
      avatarColor: "#7178DD",
      status: "active",
      createdAt: new Date().toISOString(),
    });
    console.log(`seeded super-admin login (email hidden).`);
  }
  console.log("DONE");
}

main().then(() => process.exit(0)).catch((e) => { console.error("FAILED:", e); process.exit(1); });
