"use client";

import { useEffect, useState } from "react";
import { TudoMark } from "./Logo";

/**
 * Animated logo-reveal splash. Plays once per browser session (so a PWA launch
 * or a fresh tab gets the moment, but navigating around the app does not).
 * The ring draws itself in, the check-in dot pops, the wordmark rises, then the
 * whole overlay fades out. Honours prefers-reduced-motion (quick, static fade).
 */
export default function Splash() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("tudo-splash-seen")) return;
      sessionStorage.setItem("tudo-splash-seen", "1");
    } catch {
      /* private mode — just show it */
    }
    setShow(true);
    const t = setTimeout(() => setShow(false), 1850);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div className="splash" role="presentation" aria-hidden="true">
      <div className="splash-inner">
        <TudoMark size={104} animated />
        <div className="splash-word">tudo</div>
      </div>
    </div>
  );
}
