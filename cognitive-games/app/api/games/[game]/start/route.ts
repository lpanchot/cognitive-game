import { NextRequest } from "next/server";
import { requireUser, HttpError } from "@/lib/auth";
import { gameTypeFromSlug, competitionMonthFor } from "@/lib/games";
import { prisma } from "@/lib/prisma";
import { jsonError, ok } from "@/lib/api";
import { issueGameToken } from "@/lib/gameToken";

// Issue a signed session token for a competitive attempt. The client must
// echo this back when submitting a score. Token expires in 10 minutes.
export async function POST(_req: NextRequest, { params }: { params: { game: string } }) {
  try {
    const user = await requireUser();
    const gameType = gameTypeFromSlug(params.game);
    if (!gameType) throw new HttpError(404, "Unknown game");

    const month = competitionMonthFor();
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
      throw new HttpError(402, "No competitive attempts remaining. Buy more to play competitively.");
    }

    const { token, expiresAt } = issueGameToken(user.id, gameType);
    return ok({ token, attemptsRemaining: balance.attemptsRemaining, expiresAt });
  } catch (err) {
    return jsonError(err);
  }
}
