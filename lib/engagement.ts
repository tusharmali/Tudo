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

/** Consecutive working days this user has checked in, walking back from today.
 *  If they haven't checked in yet today, the streak counts up to yesterday (so
 *  it reads e.g. "4 days" in the morning, not 0) and todayDone is false. */
export async function checkInStreak(userId: string, today = todayStr()): Promise<Streak> {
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

  // Approved FULL-day leave dates for this user — these pause the streak.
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

  const todayDone = checkedDates.has(today);
  let days = 0;
  let cursor = todayDone ? today : addDays(today, -1);
  for (let i = 0; i < 180; i++) {
    if (!isWorkingDay(cursor, overrides) || leaveDates.has(cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (checkedDates.has(cursor)) {
      days++;
      cursor = addDays(cursor, -1);
      continue;
    }
    break; // a working day they missed — streak ends here
  }
  return { days, todayDone };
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
