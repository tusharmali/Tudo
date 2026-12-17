import { allRows, appendRow, updateWhere, deleteWhere, genId } from "./db";

export interface Release {
  id: string;
  title: string;
  scheduledDate: string;
  points: string; // newline-separated — full INTERNAL detail
  usPoints: string; // newline-separated — concise US / client-facing summary
  resources: string; // newline-separated "Label|url"
  status: string; // scheduled | live | shipped
  createdAt: string;
}

const splitLines = (s: string): string[] => (s || "").split("\n").map((l) => l.trim()).filter(Boolean);

export async function listReleases(): Promise<Release[]> {
  const rows = (await allRows("Releases")) as unknown as Release[];
  // Normalise the optional column so callers never see undefined.
  for (const r of rows) r.usPoints = r.usPoints || "";
  return rows.sort((a, b) => (a.scheduledDate || "").localeCompare(b.scheduledDate || ""));
}

export async function createRelease(input: {
  title: string;
  scheduledDate: string;
  points: string;
  usPoints: string;
  resources: string;
  status: string;
}): Promise<void> {
  await appendRow("Releases", {
    id: genId("rel"),
    title: input.title,
    scheduledDate: input.scheduledDate,
    points: input.points,
    usPoints: input.usPoints,
    resources: input.resources,
    status: input.status || "scheduled",
    createdAt: new Date().toISOString(),
  });
}

/** Patch any subset of a release's editable fields. */
export async function updateRelease(
  id: string,
  patch: Partial<Pick<Release, "title" | "scheduledDate" | "points" | "usPoints" | "resources" | "status">>,
): Promise<void> {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) clean[k] = v;
  if (!Object.keys(clean).length) return;
  await updateWhere("Releases", (r) => r.id === id, clean);
}

export async function updateReleaseStatus(id: string, status: string): Promise<void> {
  await updateWhere("Releases", (r) => r.id === id, { status });
}

/**
 * Move one point (by its index) from the `points` of one release to the end of
 * another release's `points`. Internal detail only — the US summary is separate.
 * Returns false if the source/target can't be resolved so the caller can report it.
 */
export async function movePoint(fromId: string, toId: string, index: number): Promise<boolean> {
  if (fromId === toId) return false;
  const rows = (await allRows("Releases")) as unknown as Release[];
  const from = rows.find((r) => r.id === fromId);
  const to = rows.find((r) => r.id === toId);
  if (!from || !to) return false;
  const fromLines = splitLines(from.points);
  if (index < 0 || index >= fromLines.length) return false;
  const [moved] = fromLines.splice(index, 1);
  const toLines = splitLines(to.points);
  toLines.push(moved);
  await updateWhere("Releases", (r) => r.id === fromId, { points: fromLines.join("\n") });
  await updateWhere("Releases", (r) => r.id === toId, { points: toLines.join("\n") });
  return true;
}

export async function deleteRelease(id: string): Promise<void> {
  await deleteWhere("Releases", (r) => r.id === id);
}
