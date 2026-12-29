/**
 * Client-safe mood options — NO data layer imports, so client components (the
 * check-in widget) can use these without pulling the server db into the browser
 * bundle. The server module lib/mood.ts re-exports these.
 */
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
