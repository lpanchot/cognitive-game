import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  ALL_GAME_TYPES,
  GAMES,
  competitionMonthFor,
} from "@/lib/games";
import { BannerSlot } from "@/components/BannerSlot";
import { GameCard } from "@/components/GameCard";
import { PotCard } from "@/components/PotCard";
import { LeaderboardTable } from "@/components/LeaderboardTable";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const month = competitionMonthFor();

  const pots = await prisma.monthlyPot.findMany({
    where: { competitionMonth: month, gameType: { in: ALL_GAME_TYPES } },
  });
  const potBy = (g: string) => pots.find((p) => p.gameType === g);

  const leaderboards = await Promise.all(
    ALL_GAME_TYPES.map(async (g) => {
      const rows = await prisma.leaderboardEntry.findMany({
        where: { gameType: g, competitionMonth: month },
        orderBy:
          g === "reaction_time"
            ? [{ bestScore: "asc" }, { achievedAt: "asc" }]
            : [
                { bestScore: "asc" },
                { mistakes: "asc" },
                { rawTime: "asc" },
                { achievedAt: "asc" },
              ],
        take: 5,
      });
      return {
        gameType: g,
        entries: rows.map((r, i) => ({
          rank: i + 1,
          username: r.username,
          bestScore: r.bestScore,
          rawTime: r.rawTime,
          mistakes: r.mistakes,
          attemptsUsed: r.attemptsUsed,
          achievedAt: r.achievedAt,
        })),
      };
    }),
  );

  const topByGame: Record<string, number | null> = {};
  for (const lb of leaderboards) {
    topByGame[lb.gameType] = lb.entries[0]?.bestScore ?? null;
  }

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-12 text-center">
        <p className="text-accent text-sm uppercase tracking-wide font-medium">
          Cognitive Games You Can Play When Bored
        </p>
        <h1 className="mt-3 text-4xl md:text-5xl font-bold leading-tight tracking-tight">
          Quick browser games for{" "}
          <span className="text-accent">reflexes, focus, and visual processing.</span>
        </h1>
        <p className="mt-5 text-ink-600 text-lg max-w-2xl mx-auto">
          Play free in seconds. Or pay $1 for five attempts and compete for that game's monthly prize
          pot.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link href="#games" className="cg-btn-primary px-5 py-2.5">
            Play Now
          </Link>
          <Link href="/login" className="cg-btn-secondary px-5 py-2.5">
            Compete for the Monthly Pot
          </Link>
        </div>
      </section>

      {/* Top banner */}
      <BannerSlot slot="top" />

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-6 mt-16">
        <h2 className="text-2xl font-semibold">How it works</h2>
        <ol className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          {[
            "Play either game for free.",
            "Free scores are shown only to you.",
            "Create an account to compete.",
            "Pay $1 for five attempts in one game.",
            "$0.30 of each purchase goes into that game's monthly pot.",
            "The winner of each game's monthly leaderboard wins that game's pot.",
          ].map((step, i) => (
            <li key={i} className="cg-card p-4">
              <div className="text-xs uppercase tracking-wide text-accent">Step {i + 1}</div>
              <p className="mt-1 text-ink-800">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Games preview */}
      <section id="games" className="mx-auto max-w-6xl px-6 mt-16">
        <h2 className="text-2xl font-semibold">Games</h2>
        <div className="mt-6 grid md:grid-cols-2 gap-4">
          {ALL_GAME_TYPES.map((g) => (
            <GameCard
              key={g}
              gameType={g}
              prizeAmountCents={potBy(g)?.prizeAmount ?? 0}
              topScore={topByGame[g]}
            />
          ))}
        </div>
      </section>

      {/* Middle banner */}
      <div className="mt-16">
        <BannerSlot slot="middle" />
      </div>

      {/* Leaderboards */}
      <section className="mx-auto max-w-6xl px-6 mt-16">
        <h2 className="text-2xl font-semibold">This month's leaderboards</h2>
        <div className="mt-6 grid md:grid-cols-2 gap-6">
          {leaderboards.map((lb) => (
            <div key={lb.gameType}>
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="font-semibold">{GAMES[lb.gameType].name}</h3>
                <Link
                  href={`/games/${GAMES[lb.gameType].slug}`}
                  className="text-sm text-accent hover:underline"
                >
                  Play
                </Link>
              </div>
              <LeaderboardTable gameType={lb.gameType} entries={lb.entries} />
            </div>
          ))}
        </div>
      </section>

      {/* Monthly pots */}
      <section className="mx-auto max-w-6xl px-6 mt-16">
        <h2 className="text-2xl font-semibold">Monthly pots</h2>
        <div className="mt-6 grid md:grid-cols-2 gap-4">
          {ALL_GAME_TYPES.map((g) => {
            const p = potBy(g);
            const top = leaderboards.find((l) => l.gameType === g)?.entries[0];
            return (
              <PotCard
                key={g}
                gameType={g}
                prizeAmountCents={p?.prizeAmount ?? 0}
                paidEntries={p?.paidEntries ?? 0}
                month={month}
                topPlayer={top ? { username: top.username, bestScore: top.bestScore } : null}
              />
            );
          })}
        </div>
      </section>

      {/* Bottom banner */}
      <div className="mt-16 mb-16">
        <BannerSlot slot="bottom" />
      </div>
    </div>
  );
}
