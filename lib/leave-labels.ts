/**
 * Client-safe leave types + label helper — NO data layer imports, so client
 * components can use these without pulling the server db (and its driver) into
 * the browser bundle. The server module lib/leave.ts re-exports these.
 */
export type LeaveType = "leave" | "wfh" | "half" | "short";
export type LeaveStatus = "pending" | "approved" | "rejected";

/** leave = full day off · wfh = work from home · half = half-day leave
 *  (portion in `half`) · short = leaving early / urgency. half & short are
 *  partial-day, so they don't lock attendance. */
export function leaveLabel(type: string, half = ""): string {
  if (type === "wfh") return "WFH";
  if (type === "half") return half === "first" ? "Half day (1st)" : half === "second" ? "Half day (2nd)" : "Half day";
  if (type === "short") return "Early out";
  return "Leave";
}
