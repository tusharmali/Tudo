/**
 * Release points are stored as newline-separated text, but render as a two-level
 * list: a MAIN point (bold heading) with optional SUB-points / description below.
 *
 * Convention (so the textarea stays easy to author, and pasted notes just work):
 *   - A line that starts with a bullet marker (-, –, —, *, •) OR is indented with
 *     leading whitespace  →  a SUB-point of the main point above it.
 *   - Any other non-empty line  →  a new MAIN point.
 *
 * Pure module (no DB import) so both the client component and the server data
 * layer can share it.
 */

export interface PointGroup {
  main: string;
  subs: string[];
}

/** Classify one raw line. */
export function classifyLine(raw: string): { kind: "main" | "sub" | "empty"; text: string } {
  if (!raw || !raw.trim()) return { kind: "empty", text: "" };
  const indented = /^\s/.test(raw);
  const trimmed = raw.trim();
  const marker = trimmed.match(/^[-–—*•]\s*/);
  if (marker) return { kind: "sub", text: trimmed.slice(marker[0].length).trim() };
  if (indented) return { kind: "sub", text: trimmed };
  return { kind: "main", text: trimmed };
}

/** Group newline text into main points, each with its sub-points. */
export function groupPoints(text: string): PointGroup[] {
  const groups: PointGroup[] = [];
  let cur: PointGroup | null = null;
  for (const raw of (text || "").split("\n")) {
    const c = classifyLine(raw);
    if (c.kind === "empty") continue;
    if (c.kind === "main") {
      cur = { main: c.text, subs: [] };
      groups.push(cur);
    } else {
      if (!cur) {
        cur = { main: "", subs: [] };
        groups.push(cur);
      }
      cur.subs.push(c.text);
    }
  }
  return groups;
}

/** Turn groups back into canonical newline text (sub-points get a "- " prefix). */
export function serializeGroups(groups: PointGroup[]): string {
  const out: string[] = [];
  for (const g of groups) {
    if (g.main) out.push(g.main);
    for (const s of g.subs) out.push(`- ${s}`);
  }
  return out.join("\n");
}

/** Split a main heading written as "Heading — description" into the heading and
 *  its description (used when a point carries its detail inline on one line). */
export function splitHeading(main: string): { head: string; desc: string } {
  for (const sep of [" — ", " – ", " - "]) {
    const i = main.indexOf(sep);
    if (i > 0) return { head: main.slice(0, i).trim(), desc: main.slice(i + sep.length).trim() };
  }
  return { head: main, desc: "" };
}
