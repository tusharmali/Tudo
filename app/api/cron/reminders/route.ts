/**
 * Scheduled reminders — triggered by an external scheduler (e.g. cron-job.org, or
 * a server crontab) every few minutes. Secured by CRON_SECRET: callers must send
 * `Authorization: Bearer <secret>`. All times are IST wall-clock.
 *
 *   • Shift (push/in-app):  30 min before a member's sign-in → "check in"; at their
 *     sign-out time, if still on shift → checkout buzzer. Per-member times from /team.
 *   • 10:35 (email):        anyone who hasn't checked in and isn't on approved leave
 *     → "please check in".
 *   • 19:00 (email):        anyone who HAS checked in today → "please post your update".
 *
 * Every reminder is deduped to one send per member per reminder per day.
 */
import { listUsers } from "@/lib/users";
import { listActiveForToday } from "@/lib/attendance";
import { listApprovedForDate } from "@/lib/leave";
import { notifyUser } from "@/lib/notifications";
import { isNotifyEnabled } from "@/lib/notify-prefs";
import { getSetting, setSetting } from "@/lib/settings";
import { sendEmail, emailConfigured, reminderEmailHtml } from "@/lib/email";
import { todayStr } from "@/lib/db";

export const dynamic = "force-dynamic";

const WINDOW = 6; // minutes — must be >= the cron interval so no shift target is missed
const CHECKIN_EMAIL_MIN = 10 * 60 + 35; // 10:35 — nudge the not-yet-checked-in
const UPDATE_EMAIL_MIN = 19 * 60; //        19:00 — nudge the checked-in to post an update

function toMin(hm: string): number {
  const m = (hm || "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}
function nowISTMin(): number {
  const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  return toMin(hm);
}
/** Is `nowMin` within the window starting at `targetMin` (wrapping midnight)? For
 *  per-member shift times, which need a frequent poll to be caught. */
function due(nowMin: number, targetMin: number): boolean {
  if (targetMin < 0) return false;
  const diff = (((nowMin - targetMin) % 1440) + 1440) % 1440;
  return diff < WINDOW;
}
const EMAIL_WINDOW = 20; // minutes — fire within this window just after a fixed target

/** Within the window just after a fixed daytime target — so a precise cron fires
 *  once at the intended time (via the daily claim), without a mid-day catch-up
 *  blast if the scheduler happens to be wired up hours later. */
function dueEmail(nowMin: number, targetMin: number): boolean {
  return nowMin >= targetMin && nowMin < targetMin + EMAIL_WINDOW;
}
/** First call for this key today wins (marks it sent); later calls return false. */
async function claim(key: string): Promise<boolean> {
  if ((await getSetting(key, "")) === "sent") return false;
  await setSetting(key, "sent");
  return true;
}
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const origin = new URL(req.url).origin;
  const nowMin = nowISTMin();
  const date = todayStr();
  const [users, active] = await Promise.all([listUsers(), listActiveForToday()]);
  const notSuspended = (u: { status?: string }) => (u.status || "active") !== "suspended";
  const sent: string[] = [];

  // ---------- per-member shift reminders (push / in-app) ----------
  if (await isNotifyEnabled("attendance.reminder")) {
    const onShift = new Set(active.filter((r) => r.checkIn && !r.checkOut).map((r) => r.userId));
    for (const u of users) {
      if (!notSuspended(u)) continue;
      const inMin = toMin(u.shiftIn || "");
      const outMin = toMin(u.shiftOut || "");
      // 30 min before sign-in → nudge to check in
      if (inMin >= 0) {
        const target = (inMin - 30 + 1440) % 1440;
        if (due(nowMin, target) && (await claim(`remind:in:${u.id}:${date}`))) {
          await notifyUser(u.id, "⏰ Shift starting soon", "Your shift's about to start — remember to check in on Tudo.", "system", "/attendance");
          sent.push(`in:${u.handle}`);
        }
      }
      // at sign-out → checkout buzzer, but only for someone still on shift
      if (outMin >= 0 && onShift.has(u.id) && due(nowMin, outMin) && (await claim(`remind:out:${u.id}:${date}`))) {
        await notifyUser(u.id, "🔔 Time to check out", "Wrapping up for the day? Don't forget to check out on Tudo before you leave.", "system", "/attendance");
        sent.push(`out:${u.handle}`);
      }
    }
  }

  // ---------- daily email reminders ----------
  const checkinDue = dueEmail(nowMin, CHECKIN_EMAIL_MIN);
  const updateDue = dueEmail(nowMin, UPDATE_EMAIL_MIN);
  if ((checkinDue || updateDue) && emailConfigured()) {
    const checkedIn = new Set(active.filter((r) => r.checkIn).map((r) => r.userId));

    // 10:35 → check-in nudge for everyone not checked in and not on leave
    if (checkinDue && (await isNotifyEnabled("checkin.email"))) {
      const leave = await listApprovedForDate(date);
      // Full-day leave, or a morning half-day, means no check-in is expected today.
      const offToday = new Set(leave.filter((r) => r.type === "leave" || (r.type === "half" && r.half === "first")).map((r) => r.userId));
      for (const u of users) {
        if (!notSuspended(u) || !u.email || checkedIn.has(u.id) || offToday.has(u.id)) continue;
        if (!(await claim(`email:checkin:${u.id}:${date}`))) continue;
        const html = reminderEmailHtml({
          greeting: `Hi ${firstName(u.name)},`,
          title: "You haven't checked in yet",
          body: "It's past 10:35 and we don't see a check-in from you on Tudo today. If you're working, please check in now. If you're off, apply for leave so your team knows.",
          ctaText: "Check in now",
          ctaUrl: `${origin}/attendance`,
        });
        const r = await sendEmail(u.email, "⏰ Please check in on Tudo", html);
        await notifyUser(u.id, "⏰ Please check in", "We don't see a check-in from you today.", "system", "/attendance");
        sent.push(`checkin-email:${u.handle}${r.ok ? "" : "(fail)"}`);
      }
    }

    // 19:00 → "post your update" for everyone who checked in today
    if (updateDue && (await isNotifyEnabled("dayupdate.email"))) {
      for (const u of users) {
        if (!notSuspended(u) || !u.email || !checkedIn.has(u.id)) continue;
        if (!(await claim(`email:update:${u.id}:${date}`))) continue;
        const html = reminderEmailHtml({
          greeting: `Hi ${firstName(u.name)},`,
          title: "Time to post today's update",
          body: "Wrapping up for the day? Please post your update on Tudo so your team and manager can see what moved today.",
          ctaText: "Post my update",
          ctaUrl: `${origin}/updates`,
        });
        const r = await sendEmail(u.email, "📝 Please post your Tudo update", html);
        await notifyUser(u.id, "📝 Post your update", "Please add today's update before you log off.", "system", "/updates");
        sent.push(`update-email:${u.handle}${r.ok ? "" : "(fail)"}`);
      }
    }
  }

  return Response.json({ ok: true, nowMin, count: sent.length, sent });
}
