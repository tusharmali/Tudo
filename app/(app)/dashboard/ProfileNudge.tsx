import Link from "next/link";

/** A gentle, dismissible-by-completing prompt to fill in the profile basics.
 *  Shown on the dashboard to anyone still missing a key field, listing what's
 *  left so the ask is concrete. Disappears on its own once they're done. */
export default function ProfileNudge({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null;
  return (
    <Link href="/account" className="profile-nudge">
      <span className="pn-emoji">👋</span>
      <span className="pn-body">
        <span className="pn-title">Complete your profile</span>
        <span className="pn-sub">
          Add your {missing.join(", ")} so the team can celebrate you and reach someone if needed.
        </span>
      </span>
      <span className="pill p-peri pn-cta">Add details →</span>
    </Link>
  );
}
