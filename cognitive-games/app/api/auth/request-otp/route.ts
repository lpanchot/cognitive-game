import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOtpCode, hashOtp, HttpError } from "@/lib/auth";
import { sendEmail, otpEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rateLimit";
import { jsonError, ok } from "@/lib/api";

const schema = z.object({
  email: z.string().email().max(254),
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Letters, digits, and underscores only")
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, username } = schema.parse(body);
    const normalizedEmail = email.toLowerCase().trim();

    // Per-email rate limit: 1 token/30s, burst of 3.
    const rl = rateLimit({
      key: `otp:${normalizedEmail}`,
      capacity: 3,
      refillPerSec: 1 / 30,
    });
    if (!rl.ok) {
      throw new HttpError(429, `Please wait ${Math.ceil(rl.retryAfterMs / 1000)}s before requesting another code.`);
    }

    // Ensure a user record exists (created lazily on first verify, but we
    // need to ensure no other user is already using this username).
    if (username) {
      const taken = await prisma.user.findFirst({
        where: { username, NOT: { email: normalizedEmail } },
      });
      if (taken) throw new HttpError(409, "That username is already taken.");
    }

    const code = generateOtpCode();
    const codeHash = hashOtp(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Invalidate prior unused OTPs for this email.
    await prisma.otp.updateMany({
      where: { email: normalizedEmail, usedAt: null },
      data: { usedAt: new Date() },
    });
    await prisma.otp.create({
      data: { email: normalizedEmail, codeHash, expiresAt },
    });

    const { subject, html, text } = otpEmail(code);
    await sendEmail({ to: normalizedEmail, subject, html, text });

    // Pass username through to the verify step via the response so the client
    // can hold it while the user types the code.
    return ok({ ok: true, email: normalizedEmail, username: username ?? null });
  } catch (err) {
    return jsonError(err);
  }
}
