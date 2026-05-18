import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ALL_GAME_TYPES, GAMES, competitionMonthFor } from "@/lib/games";
import { usd, formatDateShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const month = competitionMonthFor();
  const balances = await prisma.attemptBalance.findMany({
    where: { userId: user.id, competitionMonth: month },
  });
  const balanceFor = (g: string) => balances.find((b) => b.gameType === g)?.attemptsRemaining ?? 0;

  const myEntries = await prisma.leaderboardEntry.findMany({
    where: { userId: user.id, competitionMonth: month },
  });
  const myEntryFor = (g: string) => myEntries.find((m) => m.gameType === g);

  const payments = await prisma.payment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Account</h1>
      <p className="text-ink-600 text-sm mt-1">
        Signed in as <span className="text-ink-900 font-medium">{user.username}</span> ({user.email})
      </p>

      <h2 className="text-lg font-semibold mt-8">Attempts this month</h2>
      <div className="mt-3 grid sm:grid-cols-2 gap-3">
        {ALL_GAME_TYPES.map((g) => {
          const game = GAMES[g];
          const remaining = balanceFor(g);
          const my = myEntryFor(g);
          return (
            <div key={g} className="cg-card p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-semibold">{game.name}</h3>
                <span className="text-xs uppercase tracking-wide text-ink-400">{month}</span>
              </div>
              <div className="mt-3 text-3xl font-bold tabular-nums">{remaining}</div>
              <div className="text-sm text-ink-500">attempts remaining</div>
              <div className="mt-3 text-sm text-ink-600">
                Your best:{" "}
                <span className="text-ink-900 tabular-nums">
                  {my ? game.formatScore(my.bestScore) : "—"}
                </span>
              </div>
              <div className="mt-4 flex gap-2">
                <Link href={`/games/${game.slug}`} className="cg-btn-secondary flex-1 text-center">
                  Play
                </Link>
                <Link
                  href={`/games/${game.slug}?intent=compete`}
                  className="cg-btn-primary flex-1 text-center"
                >
                  Buy / Compete
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="text-lg font-semibold mt-10">Recent payments</h2>
      <div className="cg-card mt-3 overflow-hidden">
        {payments.length === 0 ? (
          <p className="p-5 text-sm text-ink-500">No purchases yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-ink-500 uppercase text-xs">
              <tr>
                <th className="px-4 py-2 text-left">Date</th>
                <th className="px-4 py-2 text-left">Game</th>
                <th className="px-4 py-2 text-right">Amount</th>
                <th className="px-4 py-2 text-right">Attempts</th>
                <th className="px-4 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2 text-ink-500">{formatDateShort(p.createdAt)}</td>
                  <td className="px-4 py-2">
                    {p.gameType === "reaction_time" ? "Reaction Time" : "Shape Sorting"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{usd(p.amount)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{p.attemptsGranted}</td>
                  <td className="px-4 py-2 text-right">
                    <span
                      className={
                        p.status === "succeeded"
                          ? "text-success"
                          : p.status === "pending"
                          ? "text-ink-500"
                          : "text-danger"
                      }
                    >
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {user.role === "admin" && (
        <p className="mt-8 text-sm">
          <Link href="/admin" className="text-accent hover:underline">
            Go to admin dashboard →
          </Link>
        </p>
      )}
    </div>
  );
}
