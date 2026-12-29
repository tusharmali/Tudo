"use client";

import { useId } from "react";

/**
 * Tudo "Orbit" mark — a day-progress ring with a check-in dot.
 * Geometry is locked to a 116×116 viewBox (the approved concept) and scaled
 * via width/height. Ring + dot colours come from CSS (`.tm-*` classes in
 * globals.css) so the mark follows whatever accent the user has chosen; the
 * tile + dot-knockout stay a fixed graphite so it reads as a real app icon
 * on both light and dark surfaces.
 */
export function TudoMark({
  size = 38,
  className = "",
  animated = false,
}: {
  size?: number;
  className?: string;
  animated?: boolean;
}) {
  const gid = useId().replace(/[:]/g, "");
  return (
    <svg
      className={`tudo-mark${animated ? " tudo-mark-anim" : ""}${className ? ` ${className}` : ""}`}
      width={size}
      height={size}
      viewBox="0 0 116 116"
      role="img"
      aria-label="Tudo"
    >
      <defs>
        <linearGradient id={`tg-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#242a34" />
          <stop offset="1" stopColor="#11141a" />
        </linearGradient>
      </defs>
      <rect width="116" height="116" rx="27" fill={`url(#tg-${gid})`} />
      <ellipse cx="58" cy="15" rx="46" ry="12" fill="#ffffff" opacity="0.07" />
      {/* progress track */}
      <circle
        className="tm-track"
        cx="58"
        cy="60"
        r="30"
        fill="none"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray="150 38"
        transform="rotate(-125 58 60)"
      />
      {/* progress arc */}
      <circle
        className="tm-prog"
        cx="58"
        cy="60"
        r="30"
        fill="none"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray="95 93"
        transform="rotate(-125 58 60)"
      />
      {/* check-in dot, lifted off the track with a graphite knockout */}
      <circle className="tm-dotbg" cx="81.5" cy="41" r="12" />
      <circle className="tm-dot" cx="81.5" cy="41" r="9.5" />
    </svg>
  );
}

export default TudoMark;
