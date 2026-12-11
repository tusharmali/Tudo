import Avatar, { avatarSrc } from "@/components/Avatar";
import type { Celebration } from "@/lib/celebrations";

function whenLabel(inDays: number): string {
  if (inDays === 0) return "Today";
  if (inDays === 1) return "Tomorrow";
  return `in ${inDays} days`;
}

function line(c: Celebration): string {
  if (c.type === "birthday") return c.inDays === 0 ? `It's ${c.name}'s birthday! 🎂` : `${c.name}'s birthday`;
  if (c.type === "wedding") return c.inDays === 0 ? `${c.name}'s wedding anniversary! 💍` : `${c.name}'s wedding anniversary`;
  const yr = `${c.years} year${c.years === 1 ? "" : "s"}`;
  return c.inDays === 0 ? `${c.name} — ${yr} with us today! 🎉` : `${c.name} · ${yr} with us`;
}

function subLabel(type: Celebration["type"]): string {
  if (type === "birthday") return "🎂 Birthday";
  if (type === "wedding") return "💍 Wedding anniversary";
  return "🏆 Work anniversary";
}

/** "Celebrations" — upcoming birthdays & work anniversaries. Shown to everyone,
 *  and only when there's at least one in the window (keeps the dashboard calm). */
export default function CelebrationsCard({ items }: { items: Celebration[] }) {
  if (items.length === 0) return null;
  return (
    <div className="card pad" style={{ marginBottom: 18 }}>
      <div className="between" style={{ marginBottom: 12 }}>
        <h3 className="sec">🎉 Celebrations</h3>
        <span className="tiny faint">Next 7 days</span>
      </div>
      <div className="celeb-list">
        {items.map((c) => (
          <div className={`celeb-row${c.inDays === 0 ? " today" : ""}`} key={`${c.type}:${c.userId}:${c.date}`}>
            <Avatar name={c.name} color={c.color} src={avatarSrc({ id: c.userId, avatar: c.avatar })} size="sm" />
            <div className="celeb-body">
              <div className="celeb-text">{line(c)}</div>
              <div className="celeb-sub">{subLabel(c.type)}</div>
            </div>
            <span className={`pill ${c.inDays === 0 ? "p-good" : "p-neut"}`}>{whenLabel(c.inDays)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
