import Link from "next/link";
import { GAMES, GameType } from "@/lib/games";
import { usd } from "@/lib/format";

export function GameCard({
  gameType,
  prizeAmountCents,
  topScore,
}: {
  gameType: GameType;
  prizeAmountCents: number;
  topScore: number | null;
}) {
  const game = GAMES[gameType];
  return (
    <div className="cg-card p-6 flex flex-col">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-accent">Game</div>
          <h3 className="text-xl font-semibold mt-1">{game.name}</h3>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-ink-400">Monthly pot</div>
          <div className="text-2xl font-bold tabular-nums">{usd(prizeAmountCents)}</div>
        </div>
      </div>
      <p className="text-ink-600 mt-3">{game.shortDescription}</p>
      <div className="mt-4 text-sm text-ink-500">
        Top score this month:{" "}
        <span className="text-ink-800 tabular-nums">
          {topScore != null ? game.formatScore(topScore) : "—"}
        </span>
      </div>
      <div className="mt-6 flex gap-2">
        <Link href={`/games/${game.slug}`} className="cg-btn-secondary flex-1 text-center">
          Play Free
        </Link>
        <Link
          href={`/games/${game.slug}?intent=compete`}
          className="cg-btn-primary flex-1 text-center"
        >
          Compete
        </Link>
      </div>
    </div>
  );
}
