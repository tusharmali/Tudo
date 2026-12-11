/**
 * Celebrations — upcoming birthdays and work anniversaries, computed from the
 * birthday (MM-DD) and joinedOn (YYYY-MM-DD) a person sets on their profile.
 * Used by the dashboard "Celebrations" card (and, later, on-the-day nudges).
 */
import { todayStr } from "./db";
import type { User } from "./types";

export interface Celebration {
  userId: string;
  name: string;
  avatar: string;
  color: string;
  type: "birthday" | "anniversary" | "wedding";
  date: string; // the upcoming occurrence, YYYY-MM-DD
  inDays: number; // 0 = today, 1 = tomorrow …
  years?: number; // work anniversary only (≥ 1)
}

/** YYYY-MM-DD shifted by whole days (UTC-anchored, calendar-stable). */
function addDays(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Birthdays + anniversaries falling within the next `daysAhead` days (today
 *  included), soonest first. A Feb-29 birthday lands on Feb-28 in common years. */
export function upcomingCelebrations(
  users: Pick<User, "id" | "name" | "avatar" | "avatarColor" | "birthday" | "joinedOn" | "anniversary">[],
  today = todayStr(),
  daysAhead = 7,
): Celebration[] {
  const out: Celebration[] = [];

  for (let d = 0; d <= daysAhead; d++) {
    const date = addDays(today, d);
    const year = Number(date.slice(0, 4));
    const md = date.slice(5); // MM-DD
    const feb28 = md === "02-28" && !isLeap(year);

    for (const u of users) {
      // Birthday (MM-DD, year-agnostic)
      const bday = (u.birthday || "").trim();
      if (bday && (bday === md || (feb28 && bday === "02-29"))) {
        out.push({
          userId: u.id,
          name: u.name,
          avatar: u.avatar || "",
          color: u.avatarColor || "#7178DD",
          type: "birthday",
          date,
          inDays: d,
        });
      }

      // Wedding anniversary (MM-DD, year-agnostic).
      const wed = (u.anniversary || "").trim();
      if (wed && (wed === md || (feb28 && wed === "02-29"))) {
        out.push({
          userId: u.id,
          name: u.name,
          avatar: u.avatar || "",
          color: u.avatarColor || "#7178DD",
          type: "wedding",
          date,
          inDays: d,
        });
      }

      // Work anniversary (from joinedOn's MM-DD), only from year 1 onward.
      const joined = (u.joinedOn || "").trim();
      if (joined && /^\d{4}-\d{2}-\d{2}$/.test(joined)) {
        const joinMd = joined.slice(5);
        const matches = joinMd === md || (feb28 && joinMd === "02-29");
        if (matches) {
          const years = year - Number(joined.slice(0, 4));
          if (years >= 1) {
            out.push({
              userId: u.id,
              name: u.name,
              avatar: u.avatar || "",
              color: u.avatarColor || "#7178DD",
              type: "anniversary",
              date,
              inDays: d,
              years,
            });
          }
        }
      }
    }
  }

  // Soonest first; birthdays before anniversaries on the same day; then by name.
  return out.sort(
    (a, b) =>
      a.inDays - b.inDays ||
      (a.type === b.type ? 0 : a.type === "birthday" ? -1 : 1) ||
      a.name.localeCompare(b.name),
  );
}
