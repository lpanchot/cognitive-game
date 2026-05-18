import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, HttpError } from "@/lib/auth";
import { competitionMonthFor, gameTypeFromSlug } from "@/lib/games";
import { jsonError, ok } from "@/lib/api";

export async function GET(req: NextRequest, { params }: { params: { game: string } }) {
  try {
    const gameType = gameTypeFromSlug(params.game);
    if (!gameType) throw new HttpError(404, "Unknown game");
    const url = new URL(req.url);
    const month = url.searchParams.get("month") || competitionMonthFor();
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 10)));

    // Ranking: by bestScore asc, then by tie-breakers per PRD §12.3.
    const rows = await prisma.leaderboardEntry.findMany({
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
      take: limit,
    });

    const entries = rows.map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      username: r.username,
      bestScore: r.bestScore,
      rawTime: r.rawTime,
      mistakes: r.mistakes,
      attemptsUsed: r.attemptsUsed,
      achievedAt: r.achievedAt,
    }));

    // Include the current user's own row + rank (even if outside the top N).
    let me: null | {
      rank: number | null;
      bestScore: number | null;
      attemptsUsed: number;
    } = null;
    const user = await getCurrentUser();
    if (user) {
      const myEntry = await prisma.leaderboardEntry.findUnique({
        where: {
          userId_gameType_competitionMonth: {
            userId: user.id,
            gameType,
            competitionMonth: month,
          },
        },
      });
      if (myEntry) {
        // Compute rank by counting better entries.
        const better = await prisma.leaderboardEntry.count({
          where: {
            gameType,
            competitionMonth: month,
            bestScore: { lt: myEntry.bestScore },
          },
        });
        me = {
          rank: better + 1,
          bestScore: myEntry.bestScore,
          attemptsUsed: myEntry.attemptsUsed,
        };
      } else {
        me = { rank: null, bestScore: null, attemptsUsed: 0 };
      }
    }

    return ok({ gameType, month, entries, me });
  } catch (err) {
    return jsonError(err);
  }
}
