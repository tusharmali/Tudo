import { allRows, appendRow, updateWhere, deleteWhere, genId } from "./db";
import { groupPoints, serializeGroups } from "./release-points";

export interface Release {
  id: string;
  title: string;
  scheduledDate: string;
  points: string; // newline-separated — full INTERNAL detail
  usPoints: string; // newline-separated — concise US / client-facing summary
  resources: string; // newline-separated "Label|url"
  status: string; // scheduled | live | shipped | backlog
  developers: string; // INTERNAL ONLY — who built it (free text, never shown in US view)
  repos: string; // INTERNAL ONLY — repos touched, e.g. "bl, fa, ba" (never shown in US view)
  createdAt: string;
}

/** The single "developed but not yet released" pool — a release row flagged
 *  status="backlog" with no date. Items live here until moved into a release. */
export const BACKLOG_ID = "rel_backlog";
export const isBacklog = (r: Release): boolean => r.status === "backlog";

export async function listReleases(): Promise<Release[]> {
  const rows = (await allRows("Releases")) as unknown as Release[];
  // Normalise optional columns so callers never see undefined.
  for (const r of rows) {
    r.usPoints = r.usPoints || "";
    r.developers = r.developers || "";
    r.repos = r.repos || "";
  }
  return rows.sort((a, b) => (a.scheduledDate || "").localeCompare(b.scheduledDate || ""));
}

export async function createRelease(input: {
  title: string;
  scheduledDate: string;
  points: string;
  usPoints: string;
  resources: string;
  status: string;
  developers?: string;
  repos?: string;
}): Promise<void> {
  await appendRow("Releases", {
    id: genId("rel"),
    title: input.title,
    scheduledDate: input.scheduledDate,
    points: input.points,
    usPoints: input.usPoints,
    resources: input.resources,
    status: input.status || "scheduled",
    developers: input.developers || "",
    repos: input.repos || "",
    createdAt: new Date().toISOString(),
  });
}

/** Patch any subset of a release's editable fields. */
export async function updateRelease(
  id: string,
  patch: Partial<Pick<Release, "title" | "scheduledDate" | "points" | "usPoints" | "resources" | "status" | "developers" | "repos">>,
): Promise<void> {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) clean[k] = v;
  if (!Object.keys(clean).length) return;
  await updateWhere("Releases", (r) => r.id === id, clean);
}

/** Make sure the backlog pool row exists; returns its id. */
export async function ensureBacklog(): Promise<string> {
  const rows = (await allRows("Releases")) as unknown as Release[];
  const existing = rows.find((r) => r.status === "backlog");
  if (existing) return existing.id;
  await appendRow("Releases", {
    id: BACKLOG_ID,
    title: "Backlog",
    scheduledDate: "",
    points: "",
    usPoints: "",
    resources: "",
    status: "backlog",
    developers: "",
    repos: "",
    createdAt: new Date().toISOString(),
  });
  return BACKLOG_ID;
}

/** Replace the backlog pool's item list (creating the pool if needed). */
export async function saveBacklog(points: string): Promise<void> {
  await ensureBacklog();
  await updateWhere("Releases", (r) => r.status === "backlog", { points });
}

export async function updateReleaseStatus(id: string, status: string): Promise<void> {
  await updateWhere("Releases", (r) => r.id === id, { status });
}

/**
 * Move one whole point-group (a main point and its sub-points, by group index)
 * from one release to the end of another's internal points. The US summary is
 * separate and untouched. Returns false if source/target/index can't resolve.
 */
export async function movePoint(fromId: string, toId: string, index: number): Promise<boolean> {
  if (fromId === toId) return false;
  const rows = (await allRows("Releases")) as unknown as Release[];
  const from = rows.find((r) => r.id === fromId);
  const to = rows.find((r) => r.id === toId);
  if (!from || !to) return false;
  const fromGroups = groupPoints(from.points);
  if (index < 0 || index >= fromGroups.length) return false;
  const [moved] = fromGroups.splice(index, 1);
  const toGroups = groupPoints(to.points);
  toGroups.push(moved);
  await updateWhere("Releases", (r) => r.id === fromId, { points: serializeGroups(fromGroups) });
  await updateWhere("Releases", (r) => r.id === toId, { points: serializeGroups(toGroups) });
  return true;
}

export async function deleteRelease(id: string): Promise<void> {
  await deleteWhere("Releases", (r) => r.id === id);
}
