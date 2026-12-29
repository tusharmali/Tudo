"use client";

import { useActionState } from "react";
import { requestReset, confirmReset } from "@/app/actions/auth";
import { TudoMark } from "@/components/Logo";

export default function ForgotForm() {
  const [reqState, reqAction, reqPending] = useActionState(requestReset, undefined);
  const [confState, confAction, confPending] = useActionState(confirmReset, undefined);

  // Once a code has been requested, switch to the code + new-password step.
  const codePhase = !!reqState?.sent || !!confState?.sent;
  const email = confState?.email || reqState?.email || "";

  if (codePhase) {
    return (
      <form className="login-card" action={confAction}>
        <div className="brand">
          <TudoMark size={38} />
          <div className="brand-name">tudo</div>
        </div>
        <h1>Set a new password</h1>
        <p className="sub">
          If {email || "that email"} is registered, we&apos;ve sent a 6-digit code. Enter it below with your new password.
        </p>

        <input type="hidden" name="email" value={email} />

        <div className="field">
          <label htmlFor="code">Verification code</label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="000000"
            required
            autoFocus
            style={{ letterSpacing: "0.4em", textAlign: "center", fontSize: 20 }}
            suppressHydrationWarning
          />
        </div>
        <div className="field">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" placeholder="At least 6 characters" minLength={6} required suppressHydrationWarning />
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm new password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" placeholder="Re-enter the new password" minLength={6} required suppressHydrationWarning />
        </div>

        {confState?.error && <p className="form-error">{confState.error}</p>}

        <button className="btn btn-primary btn-block" type="submit" disabled={confPending}>
          {confPending ? "Updating…" : "Update password →"}
        </button>
        <p className="sub" style={{ marginTop: 12, textAlign: "center" }}>
          <a href="/login" style={{ color: "var(--accent-ink)", textDecoration: "none" }}>← Back to sign in</a>
        </p>
      </form>
    );
  }

  return (
    <form className="login-card" action={reqAction}>
      <div className="brand">
        <TudoMark size={38} />
        <div className="brand-name">tudo</div>
      </div>
      <h1>Forgot your password?</h1>
      <p className="sub">Enter your email and we&apos;ll send you a code to reset it.</p>

      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" placeholder="you@company.com" required autoFocus suppressHydrationWarning />
      </div>

      {reqState?.error && <p className="form-error">{reqState.error}</p>}

      <button className="btn btn-primary btn-block" type="submit" disabled={reqPending}>
        {reqPending ? "Sending…" : "Send reset code →"}
      </button>
      <p className="sub" style={{ marginTop: 12, textAlign: "center" }}>
        <a href="/login" style={{ color: "var(--accent-ink)", textDecoration: "none" }}>← Back to sign in</a>
      </p>
    </form>
  );
}
