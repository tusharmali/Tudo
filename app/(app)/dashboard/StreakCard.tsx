import type { StreakStats, HeatState } from "@/lib/engagement";

const STATE_LABEL: Record<HeatState, string> = {
  checked: "Checked in",
  leave: "On leave",
  off: "Day off",
  absent: "Missed",
  future: "",
};

/** "Your check-in streak" — current + best run, milestone badges, and a 13-week
 *  heatmap of check-ins. Personal card; lives in the dashboard's My view. */
export default function StreakCard({ s }: { s: StreakStats }) {
  const pct = s.nextMilestone
    ? Math.min(100, Math.round((s.current / s.nextMilestone.days) * 100))
    : 100;

  return (
    <div className="card pad">
      <div className="between" style={{ marginBottom: 14 }}>
        <h3 className="sec">Your check-in streak</h3>
        <span className="tiny faint">Last 13 weeks</span>
      </div>

      <div className="streak-top">
        <div className="streak-now">
          <div className="streak-big">🔥 {s.current}</div>
          <div className="tiny muted" style={{ marginTop: 2 }}>
            working day{s.current === 1 ? "" : "s"} in a row · best {s.best}
          </div>
          {s.nextMilestone ? (
            <div style={{ marginTop: 12 }}>
              <div className="tiny muted" style={{ marginBottom: 5 }}>
                {s.nextMilestone.toGo} day{s.nextMilestone.toGo === 1 ? "" : "s"} to your next badge
              </div>
              <div className="mini-prog">
                <i style={{ width: `${pct}%` }} />
              </div>
            </div>
          ) : (
            <div className="tiny muted" style={{ marginTop: 12 }}>Every badge earned 👑</div>
          )}
        </div>

        <div className="heat-wrap">
          <div className="heat">
            {s.heat.map((c) => (
              <span
                key={c.date}
                className={`heat-cell ${c.state}`}
                title={c.state === "future" ? c.date : `${c.date} · ${STATE_LABEL[c.state]}`}
              />
            ))}
          </div>
          <div className="heat-legend">
            <span><i className="heat-cell checked" /> Checked in</span>
            <span><i className="heat-cell leave" /> Leave</span>
            <span><i className="heat-cell absent" /> Missed</span>
            <span><i className="heat-cell off" /> Off</span>
          </div>
        </div>
      </div>

      <div className="badge-row">
        {s.badges.map((b) => (
          <span key={b.days} className={`mbadge ${b.earned ? "earned" : "locked"}`} title={`${b.days}-day streak`}>
            <span className="me">{b.emoji}</span> {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}
