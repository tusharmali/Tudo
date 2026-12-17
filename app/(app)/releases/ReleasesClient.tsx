"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createReleaseAction,
  updateReleaseAction,
  deleteReleaseAction,
  updateReleaseStatusAction,
  movePointAction,
} from "@/app/actions/releases";
import { toast } from "@/components/Toaster";
import type { Release } from "@/lib/releases";
import { groupPoints, splitHeading } from "@/lib/release-points";

const STATUS: Record<string, { label: string; cls: string }> = {
  scheduled: { label: "Scheduled", cls: "p-peri" },
  live: { label: "Live", cls: "p-warn" },
  shipped: { label: "Shipped", cls: "p-good" },
};

type View = "internal" | "us";
type Form = { title: string; scheduledDate: string; status: string; points: string; usPoints: string; resources: string };
const EMPTY: Form = { title: "", scheduledDate: "", status: "scheduled", points: "", usPoints: "", resources: "" };

function dayMonth(iso: string): { d: string; m: string } {
  if (!iso) return { d: "—", m: "TBD" };
  const parts = iso.split("-");
  const d = parts[2] || "–";
  const date = new Date(`${iso}T00:00:00`);
  const m = isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { month: "short" });
  return { d, m };
}
/** Ascending by date, but undated (TBD) releases always sort to the very end. */
function byDateAsc(a: Release, b: Release): number {
  const da = a.scheduledDate || "";
  const db = b.scheduledDate || "";
  if (!da && !db) return 0;
  if (!da) return 1;
  if (!db) return -1;
  return da.localeCompare(db);
}
const lines = (s: string): string[] => (s || "").split("\n").map((l) => l.trim()).filter(Boolean);
function parseResources(s: string): { label: string; url: string }[] {
  return lines(s).map((l) => {
    const i = l.indexOf("|");
    return i >= 0 ? { label: l.slice(0, i).trim(), url: l.slice(i + 1).trim() } : { label: l, url: l };
  });
}

export default function ReleasesClient({ releases, isAdmin }: { releases: Release[]; isAdmin: boolean }) {
  const router = useRouter();
  const [view, setView] = useState<View>("internal");
  const [addOpen, setAddOpen] = useState(false);
  const [addF, setAddF] = useState<Form>(EMPTY);
  const [editId, setEditId] = useState<string | null>(null);
  const [editF, setEditF] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [showShipped, setShowShipped] = useState(false);

  // Upcoming (scheduled/live) soonest-first; shipped newest-first, collapsed below.
  const active = releases.filter((r) => r.status !== "shipped").sort(byDateAsc);
  const shipped = releases
    .filter((r) => r.status === "shipped")
    .sort((a, b) => (b.scheduledDate || "").localeCompare(a.scheduledDate || ""));

  const canEdit = isAdmin && view === "internal";

  async function add() {
    if (!addF.title.trim() || !addF.scheduledDate) return toast("Add a title and date");
    setBusy(true);
    const r = await createReleaseAction(addF);
    if (r.ok) {
      toast(r.message || "Added");
      setAddF(EMPTY);
      setAddOpen(false);
      router.refresh();
    } else toast(r.error || "Error");
    setBusy(false);
  }
  function startEdit(rel: Release) {
    setEditId(rel.id);
    setEditF({ title: rel.title, scheduledDate: rel.scheduledDate, status: rel.status, points: rel.points, usPoints: rel.usPoints, resources: rel.resources });
  }
  async function saveEdit() {
    if (!editId) return;
    if (!editF.title.trim() || !editF.scheduledDate) return toast("Add a title and date");
    setBusy(true);
    const r = await updateReleaseAction({ id: editId, ...editF });
    if (r.ok) {
      toast(r.message || "Saved");
      setEditId(null);
      router.refresh();
    } else toast(r.error || "Error");
    setBusy(false);
  }
  async function del(id: string) {
    if (typeof window !== "undefined" && !window.confirm("Delete this release? This can't be undone.")) return;
    const r = await deleteReleaseAction({ id });
    if (r.ok) {
      toast(r.message || "Removed");
      router.refresh();
    } else toast(r.error || "Error");
  }
  async function setStatus(id: string, status: string) {
    const r = await updateReleaseStatusAction({ id, status });
    if (r.ok) router.refresh();
    else toast(r.error || "Error");
  }
  async function movePt(fromId: string, toId: string, index: number) {
    if (!toId) return;
    const r = await movePointAction({ fromId, toId, index });
    if (r.ok) {
      toast(r.message || "Moved");
      router.refresh();
    } else toast(r.error || "Error");
  }

  function fields(f: Form, set: (f: Form) => void) {
    return (
      <>
        <div className="grid g-2" style={{ gap: 10, marginBottom: 10 }}>
          <input className="inp" placeholder="Title (e.g. Tuesday Release)" value={f.title} onChange={(e) => set({ ...f, title: e.target.value })} />
          <input className="inp" type="date" value={f.scheduledDate} onChange={(e) => set({ ...f, scheduledDate: e.target.value })} />
        </div>
        <label className="lbl">Internal points — a main point per line; sub-points / detail start with a dash (-)</label>
        <textarea className="inp" placeholder={"Isoclear Win Back\n- Patients get an offer that fits their reason for leaving\n- New Win Back report with CSV download\nPayment Center (beta)\n- All payments in one place, searchable"} value={f.points} onChange={(e) => set({ ...f, points: e.target.value })} style={{ minHeight: 140, marginBottom: 10, fontFamily: "var(--mono, ui-monospace, monospace)", fontSize: 12.5 }} />
        <label className="lbl">US / client summary — concise main points, same dash style for any sub-points (blank = show title only)</label>
        <textarea className="inp" placeholder={"Isoclear Win Back flow\nPayment Center (beta)"} value={f.usPoints} onChange={(e) => set({ ...f, usPoints: e.target.value })} style={{ minHeight: 72, marginBottom: 10 }} />
        <textarea className="inp" placeholder={"Resources — one per line as  Label|url\nJira board|https://…"} value={f.resources} onChange={(e) => set({ ...f, resources: e.target.value })} style={{ minHeight: 56, marginBottom: 10 }} />
        <div className="row" style={{ gap: 10 }}>
          <select className="inp" style={{ maxWidth: 180 }} value={f.status} onChange={(e) => set({ ...f, status: e.target.value })}>
            <option value="scheduled">Scheduled</option>
            <option value="live">Live</option>
            <option value="shipped">Shipped</option>
          </select>
        </div>
      </>
    );
  }

  function Card({ rel }: { rel: Release }) {
    const st = STATUS[rel.status] || STATUS.scheduled;
    const dm = dayMonth(rel.scheduledDate);
    const intGroups = groupPoints(rel.points);
    const usGroups = groupPoints(rel.usPoints);
    const res = parseResources(rel.resources);
    const editing = editId === rel.id;
    const others = releases.filter((r) => r.id !== rel.id);

    const renderGroup = (g: { main: string; subs: string[] }, gi: number, movable: boolean) => {
      const { head, desc } = splitHeading(g.main);
      const subs = desc ? [desc, ...g.subs] : g.subs;
      return (
        <div className="rel-group" key={gi}>
          {g.main && (
            <div className="rel-main">
              <span>{head}</span>
              {movable && others.length > 0 && (
                <select
                  className="move-sel"
                  value=""
                  title="Move this whole point to another release"
                  onChange={(e) => movePt(rel.id, e.target.value, gi)}
                >
                  <option value="">move →</option>
                  {others.map((o) => {
                    const odm = dayMonth(o.scheduledDate);
                    return (
                      <option key={o.id} value={o.id}>
                        {o.title} · {odm.d} {odm.m}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          )}
          {subs.length > 0 && (
            <ul>
              {subs.map((s, si) => (
                <li key={si}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      );
    };

    return (
      <div className="rel" style={rel.status === "shipped" ? { opacity: 0.78 } : undefined}>
        <div className="date">
          <div className="dd">{dm.d}</div>
          <div className="mm">{dm.m}</div>
        </div>
        <div className="rel-body">
          <div className="between">
            <div style={{ fontFamily: "var(--round)", fontWeight: 750, fontSize: 16 }}>{rel.title}</div>
            <span className={`pill ${st.cls}`}>
              <span className="d" />
              {st.label}
            </span>
          </div>

          {editing ? (
            <div className="card pad" style={{ marginTop: 12 }}>
              {fields(editF, setEditF)}
              <div className="row" style={{ gap: 10, marginTop: 10 }}>
                <button className="btn btn-primary" onClick={saveEdit} disabled={busy}>
                  {busy ? "Saving…" : "Save changes"}
                </button>
                <button className="btn btn-ghost" onClick={() => setEditId(null)}>Cancel</button>
              </div>
            </div>
          ) : view === "us" ? (
            usGroups.length > 0 && <div className="rel-points">{usGroups.map((g, gi) => renderGroup(g, gi, false))}</div>
          ) : (
            <>
              {intGroups.length > 0 && <div className="rel-points">{intGroups.map((g, gi) => renderGroup(g, gi, canEdit))}</div>}
              {(res.length > 0 || canEdit) && (
                <div className="row" style={{ marginTop: 12, gap: 8, flexWrap: "wrap" }}>
                  {res.map((r, i) => (
                    <a key={i} className="chip link" href={r.url} target="_blank" rel="noopener noreferrer">
                      🔗 {r.label}
                    </a>
                  ))}
                  {canEdit && (
                    <>
                      <select
                        className="inp"
                        style={{ maxWidth: 150, padding: "5px 10px", fontSize: 12 }}
                        value={rel.status}
                        onChange={(e) => setStatus(rel.id, e.target.value)}
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="live">Live</option>
                        <option value="shipped">Shipped</option>
                      </select>
                      <button className="chip" onClick={() => startEdit(rel)} type="button">Edit</button>
                      <button className="chip" onClick={() => del(rel.id)} type="button">Delete</button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="between" style={{ marginBottom: 16, gap: 10, flexWrap: "wrap" }}>
        <div className="seg" role="tablist" aria-label="Release detail level">
          <button type="button" role="tab" aria-selected={view === "internal"} className={view === "internal" ? "on" : ""} onClick={() => setView("internal")}>
            Internal
          </button>
          <button type="button" role="tab" aria-selected={view === "us"} className={view === "us" ? "on" : ""} onClick={() => setView("us")}>
            US / Client
          </button>
        </div>
        {isAdmin && view === "internal" && (
          <button className="btn btn-primary" onClick={() => setAddOpen((v) => !v)}>
            {addOpen ? "Close" : "+ Add release"}
          </button>
        )}
      </div>

      {view === "us" && (
        <p className="muted tiny" style={{ margin: "-6px 0 14px" }}>
          Client-facing summary — concise points only. Switch to <strong>Internal</strong> for the full detail.
        </p>
      )}

      {addOpen && isAdmin && view === "internal" && (
        <div className="card pad" style={{ marginBottom: 16 }}>
          {fields(addF, setAddF)}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn btn-primary" onClick={add} disabled={busy}>
              {busy ? "Adding…" : "Add release"}
            </button>
          </div>
        </div>
      )}

      {releases.length === 0 && (
        <div className="empty">
          <div className="t">No releases yet</div>
          <div className="s">{isAdmin ? "Add your first release above." : "Nothing scheduled right now."}</div>
        </div>
      )}

      {active.map((rel) => (
        <Card key={rel.id} rel={rel} />
      ))}

      {shipped.length > 0 && (
        <>
          <button className="ship-div" type="button" onClick={() => setShowShipped((v) => !v)}>
            <span>Shipped · {shipped.length}</span>
            <span className="chev">{showShipped ? "▲ hide" : "▼ show"}</span>
          </button>
          {showShipped && shipped.map((rel) => <Card key={rel.id} rel={rel} />)}
        </>
      )}
    </>
  );
}
