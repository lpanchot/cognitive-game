import { createHmac, randomBytes } from "crypto";

function sign(payload: string): string {
  const secret = process.env.SESSION_SECRET ?? "dev-secret";
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function issueGameToken(userId: string, gameType: string): { token: string; expiresAt: number } {
  const nonce = randomBytes(16).toString("hex");
  const issuedAt = Date.now();
  const expiresAt = issuedAt + 10 * 60 * 1000;
  const payload = `${userId}.${gameType}.${nonce}.${issuedAt}.${expiresAt}`;
  const token = `${payload}.${sign(payload)}`;
  return { token, expiresAt };
}

export function verifyGameToken(
  token: string,
  expectedUserId: string,
  expectedGameType: string,
): { ok: true; issuedAt: number } | { ok: false; reason: string } {
  const parts = token.split(".");
  if (parts.length !== 6) return { ok: false, reason: "Malformed token" };
  const [userId, gameType, nonce, issuedAtStr, expiresAtStr, sig] = parts;
  const payload = `${userId}.${gameType}.${nonce}.${issuedAtStr}.${expiresAtStr}`;
  if (sign(payload) !== sig) return { ok: false, reason: "Invalid signature" };
  if (userId !== expectedUserId) return { ok: false, reason: "Token does not match user" };
  if (gameType !== expectedGameType) return { ok: false, reason: "Token does not match game" };
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    return { ok: false, reason: "Token expired" };
  }
  return { ok: true, issuedAt: Number(issuedAtStr) };
}
