"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { findUserByEmail, getUserById, setPassword } from "@/lib/users";
import { verifyPassword } from "@/lib/auth";
import {
  signSession,
  signPending,
  verifyPending,
  signReset,
  verifyReset,
  signTrust,
  verifyTrust,
  COOKIE_NAME,
  PENDING_COOKIE,
  RESET_COOKIE,
  TRUST_COOKIE,
  TRUST_MAX_AGE,
  cookieOptions,
} from "@/lib/session";
import { twofaEnabled, issueCode, verifyCode, issueResetCode, verifyResetCode } from "@/lib/twofa";
import { sendEmail, otpEmailHtml, resetEmailHtml } from "@/lib/email";
import type { User } from "@/lib/types";

export type LoginState = { error?: string; twofa?: boolean; email?: string } | undefined;

function safeNext(n: string): string {
  return n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

async function mintSession(u: User): Promise<void> {
  const token = await signSession({
    sub: u.id,
    name: u.name,
    handle: u.handle,
    role: u.role,
    dept: u.department,
    manageDepts: u.manageDepts,
    color: u.avatarColor,
    avatar: u.avatar,
  });
  (await cookies()).set(COOKIE_NAME, token, cookieOptions());
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/dashboard"));

  if (!email || !password) return { error: "Enter your email and password." };

  let found;
  try {
    found = await findUserByEmail(email);
  } catch (e) {
    console.error("login: user lookup failed", e);
    return { error: "Server isn't configured yet — set your database and env vars, then try again." };
  }

  if (!found) return { error: "Invalid email or password." };
  if (found.status && found.status !== "active") {
    return { error: "Your account is suspended. Contact your admin." };
  }
  const ok = await verifyPassword(password, found.passwordHash);
  if (!ok) return { error: "Invalid email or password." };

  const u = found.user;
  const store = await cookies();

  // Email 2FA gate — only when enabled, and only on a device we don't already trust.
  if (await twofaEnabled()) {
    const trust = store.get(TRUST_COOKIE)?.value;
    const trusted = trust ? (await verifyTrust(trust))?.sub === u.id : false;
    if (!trusted) {
      const code = await issueCode(u.id);
      const sent = await sendEmail(u.email, "Your Tudo sign-in code", otpEmailHtml(code));
      if (!sent.ok) return { error: "Couldn't email your sign-in code. Contact an admin." };
      store.set(PENDING_COOKIE, await signPending(u.id, u.email), { ...cookieOptions(), maxAge: 600 });
      return { twofa: true, email: u.email };
    }
  }

  await mintSession(u);
  redirect(next);
}

export async function verifyOtp(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const code = String(formData.get("code") ?? "").trim();
  const remember = String(formData.get("remember") ?? "") === "on";
  const next = safeNext(String(formData.get("next") ?? "/dashboard"));
  const store = await cookies();

  const pendingTok = store.get(PENDING_COOKIE)?.value;
  const pending = pendingTok ? await verifyPending(pendingTok) : null;
  if (!pending) return { error: "Your sign-in session expired. Please start again." };
  if (!/^\d{6}$/.test(code)) return { twofa: true, email: pending.email, error: "Enter the 6-digit code from your email." };

  const good = await verifyCode(pending.sub, code);
  if (!good) return { twofa: true, email: pending.email, error: "That code is invalid or expired." };

  const u = await getUserById(pending.sub);
  if (!u) return { error: "Account not found." };

  await mintSession(u);
  store.delete(PENDING_COOKIE);
  if (remember) store.set(TRUST_COOKIE, await signTrust(u.id), { ...cookieOptions(), maxAge: TRUST_MAX_AGE });
  redirect(next);
}

export async function logout() {
  (await cookies()).set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Self-service password reset (for a locked-out user). Mirrors the 2FA email-
// code flow: request a code by email, then enter the code + a new password.
// ---------------------------------------------------------------------------

export type ResetState = { error?: string; sent?: boolean; email?: string } | undefined;

/** Step 1: email a reset code. Always reports success (never reveals whether the
 *  email is registered); the code + reset cookie are only issued on a real match. */
export async function requestReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter your email address." };

  let found;
  try {
    found = await findUserByEmail(email);
  } catch (e) {
    console.error("requestReset: user lookup failed", e);
    return { error: "Server isn't configured yet — try again later." };
  }

  if (found && (!found.status || found.status === "active")) {
    const code = await issueResetCode(found.user.id);
    const sent = await sendEmail(found.user.email, "Reset your Tudo password", resetEmailHtml(code));
    // Only arm the reset session if the email actually went out.
    if (sent.ok) {
      (await cookies()).set(RESET_COOKIE, await signReset(found.user.id, found.user.email), { ...cookieOptions(), maxAge: 600 });
    } else {
      console.error("requestReset: email send failed", sent.error);
    }
  }
  // Identical response whether or not the account exists (no user enumeration).
  return { sent: true, email };
}

/** Step 2: verify the code and set the new password. The account comes from the
 *  signed reset cookie, never from the form, so the code can't be redirected to
 *  another account. */
export async function confirmReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const code = String(formData.get("code") ?? "").trim();
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const email = String(formData.get("email") ?? "");

  const pendingTok = (await cookies()).get(RESET_COOKIE)?.value;
  const pending = pendingTok ? await verifyReset(pendingTok) : null;
  if (!pending) return { error: "Your reset session expired. Please request a new code." };
  if (!/^\d{6}$/.test(code)) return { sent: true, email, error: "Enter the 6-digit code from your email." };
  if (next.length < 6) return { sent: true, email, error: "New password must be at least 6 characters." };
  if (next !== confirm) return { sent: true, email, error: "The two passwords don't match." };

  const good = await verifyResetCode(pending.sub, code);
  if (!good) return { sent: true, email, error: "That code is invalid or expired." };

  try {
    await setPassword(pending.sub, next);
  } catch (e) {
    return { sent: true, email, error: e instanceof Error ? e.message : "Couldn't update your password." };
  }

  (await cookies()).delete(RESET_COOKIE);
  redirect("/login?reset=1");
}
