# Tudo reminders cron (Cloudflare Worker)

Pings the Tudo app's `/api/cron/reminders` endpoint every 5 minutes so the
scheduled emails fire on time:

- **10:35 IST** — check-in nudge to anyone not checked in and not on leave
- **19:00 IST** — "post your update" nudge to anyone who checked in
- (plus any per-person shift reminders configured on `/team`)

The endpoint dedupes to one send per person per reminder per day, so polling
every 5 minutes is safe.

## Deploy (one time)

From this folder (`cron-worker/`):

```sh
npx wrangler login                     # use your PERSONAL Cloudflare account
npx wrangler secret put CRON_SECRET    # paste the value from ../.env
npx wrangler deploy
```

The `CRON_SECRET` here **must match** the `CRON_SECRET` set in the Tudo app's
Vercel environment, or the endpoint will reject the calls with 401.

To print the secret to copy it:

```sh
grep '^CRON_SECRET=' ../.env
```

## Test it

After deploy, trigger a run manually (replace `<SECRET>`):

```sh
curl "https://tudo-reminders-cron.<your-subdomain>.workers.dev/?key=<SECRET>"
```

A `200` with `{"ok":true,...}` means it reached the app and ran. `sent` lists
who was emailed (empty if nothing was due at that moment).

## Also required in Vercel (Tudo app env)

- `CRON_SECRET` = same value as above
- `EMAIL_FROM` = `Tudo <noreply@getdigi.in>` (a Resend-verified sender)
