import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ALL_GAME_TYPES, competitionMonthFor } from "@/lib/games";
import { jsonError, ok } from "@/lib/api";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return ok({ authenticated: false, balances: {} });
    const month = competitionMonthFor();
    const rows = await prisma.attemptBalance.findMany({
      where: { userId: user.id, competitionMonth: month },
    });
    const balances: Record<string, number> = {};
    for (const g of ALL_GAME_TYPES) balances[g] = 0;
    for (const row of rows) balances[row.gameType] = row.attemptsRemaining;
    return ok({ authenticated: true, balances, competitionMonth: month });
  } catch (err) {
    return jsonError(err);
  }
}
