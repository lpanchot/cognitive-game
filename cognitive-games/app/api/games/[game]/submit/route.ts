import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, HttpError } from "@/lib/auth";
import {
  competitionMonthFor,
  gameTypeFromSlug,
  isReactionTimeScoreValid,
  isShapeSortingScoreValid,
} from "@/lib/games";
import { verifyGameToken } from "@/lib/gameToken";
import { jsonError, ok } from "@/lib/api";

const schema = z.object({
  mode: z.enum(["free", "competitive"]),
  score: z.number().int().nonnegative(),
  // Shape sorting only:
  rawTime: z.number().int().nonnegative().optional(),
  mistakes: z.number().int().nonnegative().optional(),
  // Competitive only:
  sessionToken: z.string().optional(),
  startedAt: z.number().int().optional(),
  endedAt: z.number().int().optional(),
});

export async function POST(req: NextRequest, { params }: { params: { game: string } }) {
  try {
    const gameType = gameTypeFromSlug(params.game);
    if (!gameType) throw new HttpError(404, "Unknown game");
    const body = schema.parse(await req.json());

    // ---- Validate score server-side ----
    let isValid = true;
    let invalidReason: string | null = null;
    if (gameType === "reaction_time") {
      const v = isReactionTimeScoreValid(body.score);
      if (v !== true) {
        isValid = false;
        invalidReason = v;
      }
    } else {
      const raw = body.rawTime ?? 0;
      const mistakes = body.mistakes ?? 0;
      const v = isShapeSortingScoreValid(body.score, raw, mistakes);
      if (v !== true) {
        isValid = false;
        invalidReason = v;
      }
    }

    const user = await getCurrentUser();
    const month = competitionMonthFor();

    if (body.mode === "free") {
      // Free attempts aren't credited or leaderboarded; we still record
      // them anonymously so we have aggregate analytics, but only when
      // valid (cheap junk filter).
      if (isValid) {
        await prisma.gameAttempt.create({
          data: {
            userId: user?.id ?? null,
            gameType,
            mode: "free",
            score: body.score,
            rawTime: body.rawTime ?? null,
            mistakes: body.mistakes ?? null,
            isValid: true,
            competitionMonth: month,
          },
        });
      }
      return ok({ accepted: true, isValid, invalidReason });
    }

    // ---- Competitive: requires auth + valid token + attempts balance ----
    if (!user) throw new HttpError(401, "Sign in to submit competitive scores.");
    if (!user.emailVerified) throw new HttpError(403, "Verify your email first.");
    if (user.isBanned) throw new HttpError(403, "Account is banned.");
    if (!body.sessionToken) throw new HttpError(400, "Missing session token.");
    const tok = verifyGameToken(body.sessionToken, user.id, gameType);
    if (!tok.ok) throw new HttpError(400, `Invalid session token: ${tok.reason}`);

    const balance = await prisma.attemptBalance.findUnique({
      where: {
        userId_gameType_competitionMonth: {
          userId: user.id,
          gameType,
          competitionMonth: month,
        },
      },
    });
    if (!balance || balance.attemptsRemaining <= 0) {
      throw new HttpError(402, "No attempts remaining for this game this month.");
    }

    // Each submission consumes one attempt — even failed ones (PRD §7.4 & §8.5).
    await prisma.$transaction(async (tx) => {
      await tx.attemptBalance.update({
        where: { id: balance.id },
        data: { attemptsRemaining: balance.attemptsRemaining - 1 },
      });
      await tx.gameAttempt.create({
        data: {
          userId: user.id,
          gameType,
          mode: "competitive",
          score: body.score,
          rawTime: body.rawTime ?? null,
          mistakes: body.mistakes ?? null,
          isValid,
          invalidReason,
          sessionToken: body.sessionToken,
          startedAt: body.startedAt ? new Date(body.startedAt) : null,
          endedAt: body.endedAt ? new Date(body.endedAt) : null,
          competitionMonth: month,
        },
      });

      if (!isValid) return;

      // Update leaderboard entry if this is the user's new best.
      const existing = await tx.leaderboardEntry.findUnique({
        where: {
          userId_gameType_competitionMonth: {
            userId: user.id,
            gameType,
            competitionMonth: month,
          },
        },
      });
      if (!existing || body.score < existing.bestScore) {
        if (existing) {
          await tx.leaderboardEntry.update({
            where: { id: existing.id },
            data: {
              bestScore: body.score,
              rawTime: body.rawTime ?? null,
              mistakes: body.mistakes ?? null,
              attemptsUsed: existing.attemptsUsed + 1,
              achievedAt: new Date(),
            },
          });
        } else {
          await tx.leaderboardEntry.create({
            data: {
              userId: user.id,
              username: user.username,
              gameType,
              competitionMonth: month,
              bestScore: body.score,
              rawTime: body.rawTime ?? null,
              mistakes: body.mistakes ?? null,
              attemptsUsed: 1,
              achievedAt: new Date(),
            },
          });
        }
      } else {
        await tx.leaderboardEntry.update({
          where: { id: existing.id },
          data: { attemptsUsed: existing.attemptsUsed + 1 },
        });
      }
    });

    const newBalance = await prisma.attemptBalance.findUnique({ where: { id: balance.id } });
    return ok({
      accepted: true,
      isValid,
      invalidReason,
      attemptsRemaining: newBalance?.attemptsRemaining ?? 0,
    });
  } catch (err) {
    return jsonError(err);
  }
}
