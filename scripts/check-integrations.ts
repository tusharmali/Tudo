/**
 * Integration health check — exercises each external service the way the app
 * does, using the box's .env. Set SEND_TEST_EMAIL=1 to actually send a test
 * email to SEED_ADMIN_EMAIL.
 *   DB_DRIVER=pg SEND_TEST_EMAIL=1 npx tsx scripts/check-integrations.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import webpush from "web-push";
import { sendEmail } from "../lib/email";
import { aiEnabled, aiComplete } from "../lib/ai";
import { pushEnabled } from "../lib/push";
import { storageReady, putBytes, getObject, deleteObject } from "../lib/storage";

const out: { name: string; ok: boolean; detail: string }[] = [];
function log(name: string, ok: boolean, detail: string) {
  out.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

async function resendDomains() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return log("Resend (key/domain)", false, "RESEND_API_KEY missing");
  const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` } });
  const txt = await r.text();
  if (!r.ok) return log("Resend (key/domain)", false, `HTTP ${r.status}: ${txt.slice(0, 120)}`);
  let detail = `HTTP 200, from=${process.env.EMAIL_FROM}`;
  try {
    const list = (JSON.parse(txt).data || []) as { name: string; status: string }[];
    const g = list.find((x) => (x.name || "").includes("getdigi"));
    detail += g ? `, getdigi.in=${g.status}` : `, domains=[${list.map((x) => `${x.name}:${x.status}`).join(", ") || "none"}]`;
  } catch { /* ignore */ }
  log("Resend (key/domain)", true, detail);
}

async function resendSend() {
  const to = String(process.env.SEED_ADMIN_EMAIL || "").trim();
  if (process.env.SEND_TEST_EMAIL !== "1" || !to) return;
  const r = await sendEmail(to, "Tudo — integration test ✅", "<p>Resend is working from the new server <b>tudo.ch-staging.space</b>. You can ignore this.</p>");
  log("Resend (live send)", r.ok, r.ok ? `queued to your admin email` : (r.error || "failed"));
}

async function storage() {
  if (!storageReady()) return log("S3 storage", false, "not configured (missing endpoint/keys)");
  const key = `healthcheck/test-${Date.now().toString(36)}.txt`;
  try {
    await putBytes(key, Buffer.from("tudo-storage-check"), "text/plain");
    const got = await getObject(key);
    const ok = !!got && got.body.toString() === "tudo-storage-check";
    await deleteObject(key);
    log("S3 storage", ok, ok ? `put+get+delete OK (bucket "${process.env.AWS_S3_BUCKET}")` : "readback mismatch");
  } catch (e) {
    log("S3 storage", false, (e instanceof Error ? e.message : String(e)).slice(0, 160));
  }
}

function push() {
  if (!pushEnabled()) return log("Web-push (VAPID)", false, "VAPID keys missing");
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@tudo.app", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
    log("Web-push (VAPID)", true, `keys valid, subject=${process.env.VAPID_SUBJECT || "(default)"}`);
  } catch (e) {
    log("Web-push (VAPID)", false, (e instanceof Error ? e.message : String(e)).slice(0, 120));
  }
}

async function ai() {
  if (!aiEnabled()) return log("OpenRouter AI", false, "OPENROUTER_API_KEY missing");
  try {
    const reply = await aiComplete("You are a connectivity test.", "Reply with the single word OK.", 0);
    log("OpenRouter AI", !!reply.trim(), `reply=${JSON.stringify(reply.trim().slice(0, 40))}`);
  } catch (e) {
    log("OpenRouter AI", false, (e instanceof Error ? e.message : String(e)).slice(0, 160));
  }
}

async function main() {
  await resendDomains().catch((e) => log("Resend (key/domain)", false, String(e).slice(0, 120)));
  await resendSend().catch((e) => log("Resend (live send)", false, String(e).slice(0, 120)));
  await storage();
  push();
  await ai();
  const pass = out.filter((r) => r.ok).length;
  console.log(`\n=== ${pass}/${out.length} integrations OK ===`);
}
main().then(() => process.exit(0)).catch((e) => { console.error("FATAL", e); process.exit(1); });
