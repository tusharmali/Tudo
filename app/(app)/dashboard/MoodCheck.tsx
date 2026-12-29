"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setMoodAction } from "@/app/actions/mood";
import { MOODS, moodMeta } from "@/lib/mood-options";
import { toast } from "@/components/Toaster";

/** 1-tap daily mood check. Shows the emoji row until logged, then a calm
 *  "you felt …" summary with a Change option. */
export default function MoodCheck({ current }: { current: string }) {
  const router = useRouter();
  const [mood, setMood] = useState(current);
  const [editing, setEditing] = useState(!current);
  const [busy, setBusy] = useState("");

  async function pick(key: string) {
    setBusy(key);
    const r = await setMoodAction({ mood: key });
    if (r.ok) {
      setMood(key);
      setEditing(false);
      toast(r.message || "Saved");
      router.refresh();
    } else toast(r.error || "Error");
    setBusy("");
  }

  const picked = moodMeta(mood);

  return (
    <div className="card pad mood-card">
      {editing ? (
        <>
          <div className="mood-q">How are you feeling today?</div>
          <div className="mood-row">
            {MOODS.map((m) => (
              <button
                key={m.key}
                type="button"
                className={`mood-opt${mood === m.key ? " on" : ""}`}
                onClick={() => pick(m.key)}
                disabled={!!busy}
                title={m.label}
              >
                <span className="mood-emoji">{m.emoji}</span>
                <span className="mood-label">{m.label}</span>
              </button>
            ))}
          </div>
          <div className="tiny faint" style={{ marginTop: 10 }}>
            Private to you — your team only ever sees an anonymous average.
          </div>
        </>
      ) : (
        <div className="between">
          <div className="row" style={{ gap: 11, alignItems: "center" }}>
            <span style={{ fontSize: 26, lineHeight: 1 }}>{picked?.emoji}</span>
            <div>
              <div style={{ fontWeight: 650, fontSize: 14 }}>You felt {picked?.label.toLowerCase()} today</div>
              <div className="tiny faint">Thanks for checking in on yourself.</div>
            </div>
          </div>
          <button type="button" className="pill p-neut" onClick={() => setEditing(true)}>
            Change
          </button>
        </div>
      )}
    </div>
  );
}
