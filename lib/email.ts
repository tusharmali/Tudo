/** Transactional email via Resend (REST — no SDK dependency). Node runtime. */

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "Email isn't configured (RESEND_API_KEY missing)." };
  const from = process.env.EMAIL_FROM || "Tudo <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, error: `Resend ${res.status}: ${body.slice(0, 160)}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Email send failed." };
  }
}

/** A branded reminder email (daily check-in / post-your-update nudges). */
export function reminderEmailHtml(o: {
  greeting: string;
  title: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
}): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f3fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;padding:32px 16px">
  <div style="max-width:460px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e9e8f3">
    <div style="background:#7178DD;padding:22px 28px;color:#fff;font-weight:800;font-size:20px">Tudo</div>
    <div style="padding:28px">
      <p style="margin:0 0 14px;font-size:14px;color:#6c6a82">${o.greeting}</p>
      <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#2b2a3a">${o.title}</p>
      <p style="margin:0 0 22px;font-size:14px;line-height:1.5;color:#4a4860">${o.body}</p>
      <a href="${o.ctaUrl}" style="display:inline-block;background:#7178DD;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:12px">${o.ctaText}</a>
      <p style="margin:24px 0 0;font-size:12px;color:#9c9ab2">You're getting this because reminders are on for your team. Managers can turn these off in Tudo → Activity Log.</p>
    </div>
  </div></body></html>`;
}

export function resetEmailHtml(code: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f3fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;padding:32px 16px">
  <div style="max-width:440px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e9e8f3">
    <div style="background:#7178DD;padding:22px 28px;color:#fff;font-weight:800;font-size:20px">Tudo</div>
    <div style="padding:28px">
      <p style="margin:0 0 6px;font-size:15px;color:#2b2a3a">Reset your password</p>
      <p style="margin:0 0 18px;font-size:13px;color:#6c6a82">Enter this code on the reset page to set a new password. It expires in 10 minutes.</p>
      <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#2b2a3a;background:#f4f3fb;border-radius:12px;padding:16px;text-align:center">${code}</div>
      <p style="margin:18px 0 0;font-size:12px;color:#9c9ab2">If you didn't request a password reset, you can safely ignore this email — your password won't change.</p>
    </div>
  </div></body></html>`;
}

export function otpEmailHtml(code: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f3fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;padding:32px 16px">
  <div style="max-width:440px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e9e8f3">
    <div style="background:#7178DD;padding:22px 28px;color:#fff;font-weight:800;font-size:20px">Tudo</div>
    <div style="padding:28px">
      <p style="margin:0 0 6px;font-size:15px;color:#2b2a3a">Your sign-in code</p>
      <p style="margin:0 0 18px;font-size:13px;color:#6c6a82">Enter this code to finish signing in. It expires in 10 minutes.</p>
      <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#2b2a3a;background:#f4f3fb;border-radius:12px;padding:16px;text-align:center">${code}</div>
      <p style="margin:18px 0 0;font-size:12px;color:#9c9ab2">If you didn't try to sign in, you can ignore this email.</p>
    </div>
  </div></body></html>`;
}
