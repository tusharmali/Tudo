/**
 * Engagement helpers — the stuff that makes people *want* to open the dashboard
 * and reward real work, not time-pass.
 *
 *  - checkInStreak(): consecutive working days a person checked in. Weekends,
 *    holidays and approved full-leave days are skipped (they neither break nor
 *    pad the streak); a working day with no check-in ends it.
 *  - whatMovedToday(): a live "team pulse" of real output today — tasks wrapped
 *    and kudos given — so the dashboard shows momentum, not idle presence.
 */
import { allRows, todayStr } from "./db";
import type { AttRecord } from "./attendance";
import { listOverrides, type DayOverride } from "./workcal";
import { listAllApproved } from "./leave";
import { listKudos, categoryMeta } from "./kudos";
import { listByDate as listTasksByDate } from "./tasks";

/** 0 = Sunday … 6 = Saturday, for a YYYY-MM-DD calendar date. */
function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** A working day = weekday, unless the calendar marks it a holiday; or a weekend
 *  explicitly flipped to "working" by a manager. */
function isWorkingDay(date: string, overrides: Record<string, DayOverride>): boolean {
  const t = overrides[date]?.type;
  if (t === "holiday") return false;
  if (t === "working") return true;
  const d = weekday(date);
  return d !== 0 && d !== 6;
}

/** Async convenience: is `date` (YYYY-MM-DD) a working day for the workspace,
 *  honouring manager calendar overrides (a flipped-on weekend, or a holiday)?
 *  Used by the reminders cron so nothing fires on Sat/Sun or holidays. */
export async function isWorkingDate(date: string): Promise<boolean> {
  return isWorkingDay(date, await listOverrides());
}

/** YYYY-MM-DD shifted by whole days (UTC-anchored, so it's calendar-stable). */
function addDays(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** The workspace (IST) calendar date an ISO timestamp falls on. */
function istDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export interface Streak {
  days: number; // consecutive working days checked in (incl. today if done)
  todayDone: boolean; // checked in today already?
}

interface StreakCtx {
  checkedDates: Set<string>; // dates this user checked in
  leaveDates: Set<string>; // approved full-day leave dates (pause the streak)
  overrides: Record<string, DayOverride>;
}

/** Load the attendance / calendar / leave facts a streak calculation needs.
 *  The data layer's 4s read-cache coalesces these reads across callers, so it's
 *  cheap even when checkInStreak and streakStats both run on one page. */
async function loadStreakCtx(userId: string): Promise<StreakCtx> {
  const [attRows, overrides, approved] = await Promise.all([
    allRows("Attendance"),
    listOverrides(),
    listAllApproved(),
  ]);

  const checkedDates = new Set(
    (attRows as unknown as AttRecord[])
      .filter((r) => r.userId === userId && r.checkIn)
      .map((r) => r.date),
  );

  const leaveDates = new Set<string>();
  for (const r of approved) {
    if (r.userId !== userId || r.type !== "leave") continue;
    let d = r.fromDate;
    const end = r.toDate || r.fromDate;
    for (let g = 0; d <= end && g < 400; g++) {
      leaveDates.add(d);
      d = addDays(d, 1);
    }
  }

  return { checkedDates, leaveDates, overrides };
}

/** Current streak = consecutive working days checked in, walking back from today
 *  (or yesterday if today isn't done yet), skipping weekends/holidays/leave. */
function currentFrom(ctx: StreakCtx, today: string): Streak {
  const todayDone = ctx.checkedDates.has(today);
  let days = 0;
  let cursor = todayDone ? today : addDays(today, -1);
  for (let i = 0; i < 180; i++) {
    if (!isWorkingDay(cursor, ctx.overrides) || ctx.leaveDates.has(cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (ctx.checkedDates.has(cursor)) {
      days++;
      cursor = addDays(cursor, -1);
      continue;
    }
    break; // a working day they missed — streak ends here
  }
  return { days, todayDone };
}

/** Consecutive working days this user has checked in, walking back from today.
 *  If they haven't checked in yet today, the streak counts up to yesterday (so
 *  it reads e.g. "4 days" in the morning, not 0) and todayDone is false. */
export async function checkInStreak(userId: string, today = todayStr()): Promise<Streak> {
  return currentFrom(await loadStreakCtx(userId), today);
}

export type HeatState = "checked" | "leave" | "off" | "absent" | "future";
export interface HeatCell {
  date: string;
  state: HeatState;
}
export interface Milestone {
  days: number;
  label: string;
  emoji: string;
  earned: boolean;
}
export interface StreakStats {
  current: number;
  todayDone: boolean;
  best: number; // longest run of check-ins in the last year
  badges: Milestone[];
  nextMilestone: { days: number; toGo: number } | null;
  heat: HeatCell[]; // column-major: 7 cells per week, oldest week first
  heatWeeks: number;
}

// Streak milestones — earned when your BEST run reaches the threshold (a badge,
// once earned, stays), while "next milestone" nudges from your CURRENT streak.
const MILESTONES: { days: number; label: string; emoji: string }[] = [
  { days: 3, label: "Getting going", emoji: "🌱" },
  { days: 7, label: "One week", emoji: "🔥" },
  { days: 14, label: "Two weeks", emoji: "⚡" },
  { days: 30, label: "One month", emoji: "🏅" },
  { days: 60, label: "Two months", emoji: "💎" },
  { days: 100, label: "Century", emoji: "👑" },
];

/** The full picture behind the streak: current + best run, milestone badges, and
 *  a 13-week check-in heatmap (GitHub-style) — the dashboard's "Your streak" card.
 *  A day off (weekend / holiday / approved leave) never counts as a miss. */
export async function streakStats(userId: string, today = todayStr()): Promise<StreakStats> {
  const ctx = await loadStreakCtx(userId);
  const { days: current, todayDone } = currentFrom(ctx, today);

  // Best run over the last year: walk forward, counting runs of checked working
  // days, resetting on a missed working day. Today, if not yet checked in, is
  // "not over" — it neither counts nor breaks the run.
  let run = 0;
  let best = 0;
  for (let d = addDays(today, -365); d <= today; d = addDays(d, 1)) {
    if (!isWorkingDay(d, ctx.overrides) || ctx.leaveDates.has(d)) continue;
    if (ctx.checkedDates.has(d)) {
      run++;
      if (run > best) best = run;
    } else if (d === today) {
      // today not done yet — leave the run intact
    } else {
      run = 0;
    }
  }
  best = Math.max(best, current);

  const badges: Milestone[] = MILESTONES.map((m) => ({ ...m, earned: best >= m.days }));
  const next = MILESTONES.find((m) => m.days > current) || null;
  const nextMilestone = next ? { days: next.days, toGo: next.days - current } : null;

  // 13-week heatmap, aligned to Sunday-start columns ending on today's week.
  const heatWeeks = 13;
  let start = addDays(today, -((heatWeeks - 1) * 7));
  start = addDays(start, -weekday(start)); // back up to Sunday
  const heat: HeatCell[] = [];
  for (let w = 0; w < heatWeeks; w++) {
    for (let dow = 0; dow < 7; dow++) {
      const date = addDays(start, w * 7 + dow);
      let state: HeatState;
      if (date > today) state = "future";
      else if (ctx.checkedDates.has(date)) state = "checked";
      else if (ctx.leaveDates.has(date)) state = "leave";
      else if (!isWorkingDay(date, ctx.overrides)) state = "off";
      else state = "absent";
      heat.push({ date, state });
    }
  }

  return { current, todayDone, best, badges, nextMilestone, heat, heatWeeks };
}

export interface PulseItem {
  emoji: string;
  text: string;
  sub: string;
}

export interface TeamPulse {
  items: PulseItem[];
  doneCount: number; // tasks wrapped across the team today
  kudoCount: number; // kudos given today
  movers: number; // how many people wrapped at least one task
}

/** A compact feed of real output today — kudos given + tasks wrapped — for the
 *  dashboard's "What moved today" card. Task *titles* are intentionally left out
 *  (only counts), so it motivates without leaking the content of anyone's work.
 *  Kudos messages are included — they're public appreciation by design. */
export async function whatMovedToday(
  users: { id: string; name: string }[],
  today = todayStr(),
): Promise<TeamPulse> {
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name || "Someone";
  const [tasks, kudos] = await Promise.all([listTasksByDate(today), listKudos()]);

  // Tasks wrapped today, per person (top-level tasks only).
  const donePer: Record<string, number> = {};
  for (const t of tasks) {
    if (t.parentId) continue;
    if (t.status === "done") donePer[t.userId] = (donePer[t.userId] || 0) + 1;
  }
  const doneCount = Object.values(donePer).reduce((a, b) => a + b, 0);
  const movers = Object.keys(donePer).length;

  const todayKudos = kudos.filter((k) => istDate(k.createdAt) === today);

  const items: PulseItem[] = [];
  for (const k of todayKudos.slice(0, 6)) {
    const m = categoryMeta(k.category);
    items.push({
      emoji: m.emoji,
      text: `${nameOf(k.fromUserId)} thanked ${nameOf(k.toUserId)}`,
      sub: k.message ? `“${k.message.slice(0, 90)}”` : m.label,
    });
  }
  for (const [uid, n] of Object.entries(donePer).sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    items.push({ emoji: "✅", text: `${nameOf(uid)} wrapped ${n} task${n > 1 ? "s" : ""}`, sub: "today" });
  }

  return { items: items.slice(0, 9), doneCount, kudoCount: todayKudos.length, movers };
}
