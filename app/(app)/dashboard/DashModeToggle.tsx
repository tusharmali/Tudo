"use client";

import { useEffect, useState } from "react";

type Mode = "me" | "all";

/** Managers-only "My view / Whole team" switch. Flips a data-mode attribute on
 *  the dashboard wrapper (CSS shows the matching sections — instant, no reload)
 *  and remembers the choice in localStorage. */
export default function DashModeToggle() {
  const [mode, setMode] = useState<Mode>("all");

  useEffect(() => {
    const el = document.getElementById("dashwrap");
    const cur = (el?.dataset.mode as Mode) || "all";
    setMode(cur);
  }, []);

  function pick(m: Mode) {
    setMode(m);
    const el = document.getElementById("dashwrap");
    if (el) el.dataset.mode = m;
    try {
      localStorage.setItem("tudo-dash-mode", m);
    } catch {
      /* private mode — fine, just won't persist */
    }
  }

  return (
    <div className="seg" style={{ marginBottom: 16 }} role="tablist" aria-label="Dashboard view">
      <button type="button" role="tab" aria-selected={mode === "me"} className={mode === "me" ? "on" : ""} onClick={() => pick("me")}>
        My view
      </button>
      <button type="button" role="tab" aria-selected={mode === "all"} className={mode === "all" ? "on" : ""} onClick={() => pick("all")}>
        Whole team
      </button>
    </div>
  );
}
