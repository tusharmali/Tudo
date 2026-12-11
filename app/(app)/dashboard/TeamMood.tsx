import type { MoodPulse } from "@/lib/mood";

/** Anonymized team wellbeing for today — average + distribution, no names.
 *  Managers only; hidden until at least one person has logged a mood. */
export default function TeamMood({ pulse }: { pulse: MoodPulse }) {
  if (pulse.count === 0) return null;
  const max = Math.max(...pulse.distribution.map((d) => d.count), 1);

  return (
    <div className="card pad" style={{ marginBottom: 18 }}>
      <div className="between" style={{ marginBottom: 12 }}>
        <h3 className="sec">Team mood today</h3>
        <span className="tiny faint">{pulse.count} shared · anonymous</span>
      </div>
      <div className="mood-pulse">
        <div className="mood-avg">
          <div style={{ fontSize: 34, lineHeight: 1 }}>{pulse.averageMeta?.emoji}</div>
          <div className="tiny muted" style={{ marginTop: 4 }}>
            avg {pulse.average.toFixed(1)}/5 · {pulse.averageMeta?.label}
          </div>
        </div>
        <div className="mood-bars">
          {pulse.distribution.map((d) => (
            <div className="mood-bar-row" key={d.option.key}>
              <span className="mood-bar-emoji" title={d.option.label}>{d.option.emoji}</span>
              <div className="mood-bar-track">
                <i style={{ width: `${Math.round((d.count / max) * 100)}%` }} />
              </div>
              <span className="mood-bar-n">{d.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
