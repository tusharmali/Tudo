/**
 * Tudo reminders scheduler — a tiny Cloudflare Worker that pings the app's
 * reminder endpoint on a cron trigger. The endpoint itself decides what's due
 * (10:35 IST check-in nudge, 19:00 IST update nudge, plus any per-person shift
 * reminders) and dedupes to one send per person per day, so this Worker just
 * needs to call it regularly.
 *
 * Auth: sends `Authorization: Bearer <CRON_SECRET>`, which must match the
 * CRON_SECRET set in the Tudo app's (Vercel) environment.
 *
 * Config (wrangler.toml / secrets):
 *   - var    TUDO_CRON_URL  = https://hi-tudo.vercel.app/api/cron/reminders
 *   - secret CRON_SECRET    = (wrangler secret put CRON_SECRET)
 */
async function runReminders(env) {
  if (!env.TUDO_CRON_URL || !env.CRON_SECRET) {
    console.error("Missing TUDO_CRON_URL or CRON_SECRET");
    return new Response("Not configured", { status: 500 });
  }
  const res = await fetch(env.TUDO_CRON_URL, {
    headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
  });
  const body = await res.text();
  console.log(`reminders ${res.status}: ${body.slice(0, 300)}`);
  return new Response(body, {
    status: res.status,
    headers: { "content-type": "application/json" },
  });
}

export default {
  // Fired by the cron trigger (see [triggers] in wrangler.toml).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runReminders(env).catch((e) => console.error("reminders failed", e)));
  },

  // Manual trigger for testing: GET https://<worker-url>/?key=<CRON_SECRET>
  async fetch(req, env) {
    const key = new URL(req.url).searchParams.get("key");
    if (!env.CRON_SECRET || key !== env.CRON_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }
    return runReminders(env);
  },
};
