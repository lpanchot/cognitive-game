import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, HttpError, isBootstrapAdminEmail, verifyOtp } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { jsonError, ok } from "@/lib/api";

const schema = z.object({
  email: z.string().email().max(254),
  code: z.string().regex(/^\d{6}$/),
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code, username } = schema.parse(body);
    const normalizedEmail = email.toLowerCase().trim();

    // Brute-force protection: 10 attempts/min per email.
    const rl = rateLimit({
      key: `verify:${normalizedEmail}`,
      capacity: 10,
      refillPerSec: 10 / 60,
    });
    if (!rl.ok) throw new HttpError(429, "Too many attempts. Please wait a moment.");

    const otp = await prisma.otp.findFirst({
      where: { email: normalizedEmail, usedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!otp) throw new HttpError(400, "No active code. Please request a new one.");
    if (otp.expiresAt < new Date()) throw new HttpError(400, "Code expired. Please request a new one.");
    if (otp.attempts >= 5) {
      await prisma.otp.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
      throw new HttpError(429, "Too many invalid attempts. Request a new code.");
    }

    if (!verifyOtp(code, otp.codeHash)) {
      await prisma.otp.update({ where: { id: otp.id }, data: { attempts: otp.attempts + 1 } });
      throw new HttpError(400, "Incorrect code.");
    }

    // Mark OTP as used.
    await prisma.otp.update({ where: { id: otp.id }, data: { usedAt: new Date() } });

    // Lazy-create or fetch the user.
    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      if (!username) {
        // Username is required at first verify (account creation).
        throw new HttpError(400, "Username is required to create an account.");
      }
      const taken = await prisma.user.findUnique({ where: { username } });
      if (taken) throw new HttpError(409, "That username is already taken.");
      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          username,
          emailVerified: true,
          role: isBootstrapAdminEmail(normalizedEmail) ? "admin" : "user",
        },
      });
    } else if (!user.emailVerified) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    } else if (isBootstrapAdminEmail(normalizedEmail) && user.role !== "admin") {
      user = await prisma.user.update({ where: { id: user.id }, data: { role: "admin" } });
    }

    if (user.isBanned) throw new HttpError(403, "This account has been banned.");

    await createSession(user.id);

    return ok({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
