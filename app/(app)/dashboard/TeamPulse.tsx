import type { PulseItem } from "@/lib/engagement";

/** "What moved today" — a compact, read-only feed of real output across the team
 *  (tasks wrapped + kudos given). Draws people back to the dashboard to see
 *  momentum, and rewards finishing work rather than idling. */
export default function TeamPulse({
  items,
  doneCount,
  kudoCount,
}: {
  items: PulseItem[];
  doneCount: number;
  kudoCount: number;
}) {
  return (
    <div className="card pad" style={{ marginBottom: 18 }}>
      <div className="between" style={{ marginBottom: 12 }}>
        <h3 className="sec">What moved today</h3>
        <span className="tiny faint">
          {doneCount} wrapped · {kudoCount} kudos
        </span>
      </div>
      {items.length === 0 ? (
        <div className="empty">
          <div className="t">Quiet so far</div>
          <div className="s">Wrap a task or send a teammate kudos to get things rolling.</div>
        </div>
      ) : (
        <div className="pulse">
          {items.map((it, i) => (
            <div className="pulse-row" key={i}>
              <span className="pulse-emoji">{it.emoji}</span>
              <div className="pulse-body">
                <div className="pulse-text">{it.text}</div>
                {it.sub && <div className="pulse-sub">{it.sub}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
