import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ALL_GAME_TYPES, GAMES, competitionMonthFor } from "@/lib/games";
import { usd, formatDateShort } from "@/lib/format";
import { AdminPotControls } from "@/components/admin/AdminPotControls";
import { AdminUserRow } from "@/components/admin/AdminUserRow";
import { AdminScoreActions } from "@/components/admin/AdminScoreActions";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const month = competitionMonthFor();
  const [pots, recentPayments, recentUsers, topScores] = await Promise.all([
    prisma.monthlyPot.findMany({ where: { competitionMonth: month } }),
    prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { user: { select: { email: true, username: true } } },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        isBanned: true,
        emailVerified: true,
        createdAt: true,
      },
    }),
    prisma.leaderboardEntry.findMany({
      where: { competitionMonth: month },
      orderBy: { bestScore: "asc" },
      take: 10,
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Admin dashboard</h1>
        <Link href="/admin/banners" className="cg-btn-secondary">
          Manage banners
        </Link>
      </div>

      <h2 className="text-lg font-semibold mt-8">This month's pots</h2>
      <div className="mt-3 grid sm:grid-cols-2 gap-3">
        {ALL_GAME_TYPES.map((g) => {
          const p = pots.find((x) => x.gameType === g);
          return (
            <div key={g} className="cg-card p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-semibold">{GAMES[g].name}</h3>
                <span className="text-xs uppercase tracking-wide text-ink-400">{month}</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <Stat label="Pot" value={usd(p?.prizeAmount ?? 0)} />
                <Stat label="Gross" value={usd(p?.grossRevenue ?? 0)} />
                <Stat label="Fees" value={usd(p?.platformFees ?? 0)} />
                <Stat label="Entries" value={String(p?.paidEntries ?? 0)} />
                <Stat label="Status" value={p?.status ?? "—"} />
              </div>
              {p && <AdminPotControls potId={p.id} status={p.status} />}
            </div>
          );
        })}
      </div>

      <h2 className="text-lg font-semibold mt-10">Recent payments</h2>
      <div className="cg-card mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-ink-500 uppercase text-xs">
            <tr>
              <th className="px-4 py-2 text-left">Date</th>
              <th className="px-4 py-2 text-left">User</th>
              <th className="px-4 py-2 text-left">Game</th>
              <th className="px-4 py-2 text-right">Amount</th>
              <th className="px-4 py-2 text-right">Pot</th>
              <th className="px-4 py-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {recentPayments.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-500">
                  No payments yet.
                </td>
              </tr>
            ) : (
              recentPayments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2 text-ink-500">{formatDateShort(p.createdAt)}</td>
                  <td className="px-4 py-2">{p.user.username}</td>
                  <td className="px-4 py-2">
                    {p.gameType === "reaction_time" ? "Reaction Time" : "Shape Sorting"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{usd(p.amount)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{usd(p.potContribution)}</td>
                  <td className="px-4 py-2 text-right">{p.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <h2 className="text-lg font-semibold mt-10">Recent users</h2>
      <div className="cg-card mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-ink-500 uppercase text-xs">
            <tr>
              <th className="px-4 py-2 text-left">Username</th>
              <th className="px-4 py-2 text-left">Email</th>
              <th className="px-4 py-2 text-left">Role</th>
              <th className="px-4 py-2 text-left">Verified</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {recentUsers.map((u) => (
              <AdminUserRow key={u.id} user={u} />
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="text-lg font-semibold mt-10">Top scores this month</h2>
      <p className="text-sm text-ink-500">Use this to spot suspicious entries before payout.</p>
      <div className="cg-card mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-ink-500 uppercase text-xs">
            <tr>
              <th className="px-4 py-2 text-left">Player</th>
              <th className="px-4 py-2 text-left">Game</th>
              <th className="px-4 py-2 text-right">Score</th>
              <th className="px-4 py-2 text-right">Date</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {topScores.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-500">
                  No qualifying scores yet.
                </td>
              </tr>
            ) : (
              topScores.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2">{s.username}</td>
                  <td className="px-4 py-2">
                    {s.gameType === "reaction_time" ? "Reaction Time" : "Shape Sorting"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {GAMES[s.gameType as keyof typeof GAMES].formatScore(s.bestScore)}
                  </td>
                  <td className="px-4 py-2 text-right text-ink-500">
                    {formatDateShort(s.achievedAt)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <AdminScoreActions scoreId={s.id} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-ink-400">{label}</div>
      <div className="text-ink-800 tabular-nums">{value}</div>
    </div>
  );
}
