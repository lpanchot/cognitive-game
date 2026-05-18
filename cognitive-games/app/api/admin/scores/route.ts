import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const game = url.searchParams.get("game") || undefined;
    const where = game ? { gameType: game } : {};
    const entries = await prisma.leaderboardEntry.findMany({
      where,
      orderBy: { bestScore: "asc" },
      take: 200,
    });
    return ok({ entries });
  } catch (err) {
    return jsonError(err);
  }
}
