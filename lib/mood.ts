/**
 * Mood / pulse check-in — a 1-tap daily "how are you feeling?". Stored per user
 * per day. Individuals see only their own mood; managers see an ANONYMIZED
 * aggregate (distribution + average), never who felt what — it's a wellbeing
 * read, not surveillance.
 */
import { allRows, appendRow, updateWhere, genId, todayStr, type Row } from "./db";

export interface MoodOption {
  key: string;
  emoji: string;
  label: string;
  score: number; // 1 (low) … 5 (great), for averaging
}

export const MOODS: MoodOption[] = [
  { key: "great", emoji: "😄", label: "Great", score: 5 },
  { key: "good", emoji: "🙂", label: "Good", score: 4 },
  { key: "okay", emoji: "😐", label: "Okay", score: 3 },
  { key: "low", emoji: "😕", label: "Low", score: 2 },
  { key: "stressed", emoji: "😣", label: "Stressed", score: 1 },
];

export function moodMeta(key: string): MoodOption | undefined {
  return MOODS.find((m) => m.key === key);
}

interface MoodRow {
  id: string;
  userId: string;
  date: string;
  mood: string;
  updatedAt: string;
}

/** Set (or change) this user's mood for a day. One row per user per day. */
export async function setMood(userId: string, mood: string, date = todayStr()): Promise<void> {
  if (!moodMeta(mood)) throw new Error("Unknown mood.");
  const now = new Date().toISOString();
  const changed = await updateWhere(
    "Moods",
    (r) => r.userId === userId && r.date === date,
    { mood, updatedAt: now } as Row,
  );
  if (!changed) {
    await appendRow("Moods", { id: genId("mood"), userId, date, mood, updatedAt: now });
  }
}

/** This user's mood for a day, or "" if they haven't logged one. */
export async function moodFor(userId: string, date = todayStr()): Promise<string> {
  const rows = (await allRows("Moods")) as unknown as MoodRow[];
  return rows.find((r) => r.userId === userId && r.date === date)?.mood || "";
}

export interface MoodPulse {
  count: number; // how many people logged a mood today
  average: number; // mean score (0 if none)
  averageMeta: MoodOption | null; // the mood option nearest the average
  distribution: { option: MoodOption; count: number }[]; // highest-score first
}

/** Anonymized team mood for a day: distribution + average, no names. Pass the
 *  set of active user ids so suspended/removed people don't skew it. */
export async function teamMoodPulse(activeUserIds: Set<string>, date = todayStr()): Promise<MoodPulse> {
  const rows = (await allRows("Moods")) as unknown as MoodRow[];
  const todays = rows.filter((r) => r.date === date && activeUserIds.has(r.userId) && moodMeta(r.mood));

  const counts = new Map<string, number>();
  let total = 0;
  for (const r of todays) {
    counts.set(r.mood, (counts.get(r.mood) || 0) + 1);
    total += moodMeta(r.mood)!.score;
  }

  const count = todays.length;
  const average = count ? total / count : 0;
  const averageMeta = count
    ? MOODS.reduce((best, m) => (Math.abs(m.score - average) < Math.abs(best.score - average) ? m : best))
    : null;

  const distribution = MOODS.map((option) => ({ option, count: counts.get(option.key) || 0 }));

  return { count, average, averageMeta, distribution };
}
