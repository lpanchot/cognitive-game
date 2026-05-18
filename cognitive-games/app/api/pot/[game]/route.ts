import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/auth";
import { competitionMonthFor, endOfCompetitionMonth, gameTypeFromSlug } from "@/lib/games";
import { jsonError, ok } from "@/lib/api";

export async function GET(req: NextRequest, { params }: { params: { game: string } }) {
  try {
    const gameType = gameTypeFromSlug(params.game);
    if (!gameType) throw new HttpError(404, "Unknown game");
    const url = new URL(req.url);
    const month = url.searchParams.get("month") || competitionMonthFor();

    const pot = await prisma.monthlyPot.findUnique({
      where: { gameType_competitionMonth: { gameType, competitionMonth: month } },
    });

    // Current first place (if any).
    const top = await prisma.leaderboardEntry.findFirst({
      where: { gameType, competitionMonth: month },
      orderBy:
        gameType === "reaction_time"
          ? [{ bestScore: "asc" }, { achievedAt: "asc" }]
          : [
              { bestScore: "asc" },
              { mistakes: "asc" },
              { rawTime: "asc" },
              { achievedAt: "asc" },
            ],
    });

    return ok({
      gameType,
      month,
      prizeAmountCents: pot?.prizeAmount ?? 0,
      paidEntries: pot?.paidEntries ?? 0,
      grossRevenueCents: pot?.grossRevenue ?? 0,
      platformFeesCents: pot?.platformFees ?? 0,
      status: pot?.status ?? "active",
      endsAt: endOfCompetitionMonth(month).toISOString(),
      topPlayer: top
        ? {
            username: top.username,
            bestScore: top.bestScore,
            achievedAt: top.achievedAt,
          }
        : null,
    });
  } catch (err) {
    return jsonError(err);
  }
}
