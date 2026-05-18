import { GAMES, GameType } from "@/lib/games";
import { formatDateShort } from "@/lib/format";

export function LeaderboardTable({
  gameType,
  entries,
}: {
  gameType: GameType;
  entries: Array<{
    rank: number;
    username: string;
    bestScore: number;
    rawTime: number | null;
    mistakes: number | null;
    attemptsUsed: number;
    achievedAt: Date;
  }>;
}) {
  const game = GAMES[gameType];
  if (entries.length === 0) {
    return (
      <div className="cg-card p-6 text-sm text-ink-500">
        No scores yet this month. Be the first.
      </div>
    );
  }
  return (
    <div className="cg-card overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-ink-50 text-ink-500 uppercase text-xs">
          <tr>
            <th className="px-4 py-2 text-left w-12">#</th>
            <th className="px-4 py-2 text-left">Player</th>
            <th className="px-4 py-2 text-right">{game.name === "Reaction Time Challenge" ? "Time" : "Score"}</th>
            {gameType === "shape_sorting" && (
              <th className="px-4 py-2 text-right hidden sm:table-cell">Mistakes</th>
            )}
            <th className="px-4 py-2 text-right hidden sm:table-cell">Attempts</th>
            <th className="px-4 py-2 text-right hidden md:table-cell">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {entries.map((e) => (
            <tr key={e.username + e.rank}>
              <td className="px-4 py-2 tabular-nums text-ink-500">{e.rank}</td>
              <td className="px-4 py-2 font-medium">{e.username}</td>
              <td className="px-4 py-2 tabular-nums text-right">
                {game.formatScore(e.bestScore)}
              </td>
              {gameType === "shape_sorting" && (
                <td className="px-4 py-2 tabular-nums text-right hidden sm:table-cell">
                  {e.mistakes ?? 0}
                </td>
              )}
              <td className="px-4 py-2 tabular-nums text-right hidden sm:table-cell">
                {e.attemptsUsed}
              </td>
              <td className="px-4 py-2 text-right text-ink-500 hidden md:table-cell">
                {formatDateShort(e.achievedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
