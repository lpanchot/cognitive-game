import { GAMES, GameType, endOfCompetitionMonth } from "@/lib/games";
import { formatTimeLeft, usd } from "@/lib/format";

export function PotCard({
  gameType,
  prizeAmountCents,
  paidEntries,
  month,
  topPlayer,
}: {
  gameType: GameType;
  prizeAmountCents: number;
  paidEntries: number;
  month: string;
  topPlayer: { username: string; bestScore: number } | null;
}) {
  const game = GAMES[gameType];
  const endsAt = endOfCompetitionMonth(month);
  return (
    <div className="cg-card p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold">{game.name} pot</h3>
        <span className="text-xs uppercase tracking-wide text-ink-400">{month}</span>
      </div>
      <div className="mt-3 text-4xl font-bold tabular-nums">{usd(prizeAmountCents)}</div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-ink-500">Paid entries</dt>
          <dd className="text-ink-800 tabular-nums">{paidEntries}</dd>
        </div>
        <div>
          <dt className="text-ink-500">Time left</dt>
          <dd className="text-ink-800 tabular-nums">{formatTimeLeft(endsAt)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-ink-500">Current first place</dt>
          <dd className="text-ink-800">
            {topPlayer
              ? `${topPlayer.username} — ${game.formatScore(topPlayer.bestScore)}`
              : "No qualifying scores yet"}
          </dd>
        </div>
      </dl>
    </div>
  );
}
