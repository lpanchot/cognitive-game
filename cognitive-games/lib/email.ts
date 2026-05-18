// Email sender. Defaults to console logging in dev when no provider is configured.
// In production, set RESEND_API_KEY (or swap in your preferred provider).

type SendArgs = { to: string; subject: string; html: string; text?: string };

export async function sendEmail({ to, subject, html, text }: SendArgs) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Cognitive Games <noreply@example.com>";

  if (!apiKey) {
    // Dev fallback: log to console so OTP/receipts are visible.
    console.log("\n[email:dev] ─────────────────────────");
    console.log(`  To:      ${to}`);
    console.log(`  From:    ${from}`);
    console.log(`  Subject: ${subject}`);
    console.log(text ?? html.replace(/<[^>]+>/g, ""));
    console.log("─────────────────────────────────────\n");
    return { ok: true, dev: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend failed: ${res.status} ${body}`);
  }
  return { ok: true, dev: false };
}

export function otpEmail(code: string) {
  return {
    subject: "Your Cognitive Games sign-in code",
    text: `Your verification code is ${code}. It expires in 10 minutes.`,
    html: `
      <div style="font-family: ui-sans-serif, system-ui; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px;">Your sign-in code</h2>
        <p style="color: #4b4b59; margin: 0 0 24px;">Enter this code to verify your email. It expires in 10 minutes.</p>
        <div style="font-size: 36px; letter-spacing: 8px; font-weight: 700; padding: 16px 24px; background: #f7f7f8; border-radius: 12px; text-align: center;">${code}</div>
        <p style="color: #8a8a9b; margin-top: 24px; font-size: 13px;">If you didn't request this, you can safely ignore the email.</p>
      </div>`,
  };
}

export function paymentReceiptEmail(opts: {
  username: string;
  gameName: string;
  amountCents: number;
  attemptsGranted: number;
  potContributionCents: number;
}) {
  const usd = (c: number) => `$${(c / 100).toFixed(2)}`;
  return {
    subject: `Receipt — ${opts.gameName} attempt pack`,
    text: `Thanks ${opts.username}! You purchased ${opts.attemptsGranted} attempts for ${opts.gameName} for ${usd(opts.amountCents)}. ${usd(opts.potContributionCents)} of that was added to this month's pot. Good luck!`,
    html: `
      <div style="font-family: ui-sans-serif, system-ui; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px;">Thanks, ${opts.username}!</h2>
        <p style="color: #4b4b59;">You purchased <strong>${opts.attemptsGranted} attempts</strong> for <strong>${opts.gameName}</strong>.</p>
        <ul style="color: #4b4b59;">
          <li>Charge: ${usd(opts.amountCents)}</li>
          <li>Added to monthly pot: ${usd(opts.potContributionCents)}</li>
        </ul>
        <p>Good luck on the leaderboard.</p>
      </div>`,
  };
}
