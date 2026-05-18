"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ReactionTimeGame } from "./ReactionTimeGame";
import { ShapeSortingGame } from "./ShapeSortingGame";

type Me = { id: string; username: string; role: string } | null;
type Balances = Record<string, number>;

const GAME_NAMES: Record<string, string> = {
  "reaction-time": "Reaction Time Challenge",
  "shape-sorting": "Shape Sorting Challenge",
};
const GAME_TYPES: Record<string, "reaction_time" | "shape_sorting"> = {
  "reaction-time": "reaction_time",
  "shape-sorting": "shape_sorting",
};

export function GameClient({ slug, initialIntent }: { slug: string; initialIntent?: string }) {
  const [me, setMe] = useState<Me>(null);
  const [balances, setBalances] = useState<Balances>({ reaction_time: 0, shape_sorting: 0 });
  const [mode, setMode] = useState<"free" | "competitive">(
    initialIntent === "compete" ? "competitive" : "free",
  );
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  const gameType = GAME_TYPES[slug];

  async function refresh() {
    const [meRes, atRes] = await Promise.all([fetch("/api/auth/me"), fetch("/api/attempts")]);
    const meJson = await meRes.json();
    setMe(meJson.user);
    const atJson = await atRes.json();
    if (atJson.balances) setBalances(atJson.balances);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function startCompetitive() {
    setError(null);
    setTokenLoading(true);
    try {
      const res = await fetch(`/api/games/${slug}/start`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start competitive attempt.");
      setSessionToken(data.token);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setTokenLoading(false);
    }
  }

  async function buy() {
    setError(null);
    setBuying(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed.");
      window.location.href = data.url;
    } catch (err: any) {
      setError(err.message);
      setBuying(false);
    }
  }

  const myAttempts = balances[gameType] ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex items-baseline justify-between mb-4">
        <h1 className="text-2xl font-semibold">{GAME_NAMES[slug]}</h1>
        <Link href="/" className="text-sm text-accent hover:underline">
          ← Back
        </Link>
      </div>

      <div className="flex gap-2 mb-5">
        <button
          onClick={() => {
            setMode("free");
            setSessionToken(null);
          }}
          className={mode === "free" ? "cg-btn-primary" : "cg-btn-secondary"}
        >
          Free play
        </button>
        <button
          onClick={() => setMode("competitive")}
          className={mode === "competitive" ? "cg-btn-primary" : "cg-btn-secondary"}
        >
          Competitive
        </button>
      </div>

      {mode === "competitive" && (
        <div className="cg-card p-5 mb-5">
          {!me ? (
            <CompetitiveSignInPrompt />
          ) : myAttempts <= 0 ? (
            <CompetitiveBuyPrompt buy={buy} buying={buying} />
          ) : !sessionToken ? (
            <CompetitiveReady
              onStart={startCompetitive}
              loading={tokenLoading}
              attempts={myAttempts}
            />
          ) : (
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-sm text-ink-500">
                  Competitive attempt active. Result will be submitted to the leaderboard.
                </p>
                <p className="text-sm mt-1">
                  Attempts remaining:{" "}
                  <span className="font-semibold tabular-nums">{myAttempts}</span>
                </p>
              </div>
              <button onClick={buy} className="cg-btn-ghost text-sm">
                Buy more
              </button>
            </div>
          )}
          {error && <p className="text-danger text-sm mt-3">{error}</p>}
        </div>
      )}

      {mode === "free" || (mode === "competitive" && me && myAttempts > 0 && sessionToken) ? (
        slug === "reaction-time" ? (
          <ReactionTimeGame
            mode={mode}
            sessionToken={sessionToken}
            onAttemptUsed={async () => {
              setSessionToken(null);
              await refresh();
            }}
            onResult={() => {}}
            disabled={mode === "competitive" && !sessionToken}
          />
        ) : (
          <ShapeSortingGame
            mode={mode}
            sessionToken={sessionToken}
            onAttemptUsed={async () => {
              setSessionToken(null);
              await refresh();
            }}
            onResult={() => {}}
            disabled={mode === "competitive" && !sessionToken}
          />
        )
      ) : (
        // Show a static preview so the page isn't empty during competitive setup.
        <div className="cg-card aspect-[16/10] flex items-center justify-center text-ink-500">
          <span className="text-sm">Configure your session above to start playing.</span>
        </div>
      )}
    </div>
  );
}

function CompetitiveSignInPrompt() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h3 className="font-semibold">Sign in to compete</h3>
        <p className="text-sm text-ink-600">
          Competitive play requires a verified email. We'll send a one-time code.
        </p>
      </div>
      <Link href="/login" className="cg-btn-primary">
        Sign in
      </Link>
    </div>
  );
}

function CompetitiveBuyPrompt({ buy, buying }: { buy: () => void; buying: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h3 className="font-semibold">Buy a competitive pack</h3>
        <p className="text-sm text-ink-600">
          $1 for 5 attempts. $0.30 goes into this game's monthly pot. Unlimited packs allowed.
        </p>
      </div>
      <button onClick={buy} disabled={buying} className="cg-btn-primary disabled:opacity-60">
        {buying ? "Redirecting…" : "Pay $1 for 5 attempts"}
      </button>
    </div>
  );
}

function CompetitiveReady({
  onStart,
  loading,
  attempts,
}: {
  onStart: () => void;
  loading: boolean;
  attempts: number;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h3 className="font-semibold">
          {attempts} competitive attempt{attempts === 1 ? "" : "s"} available
        </h3>
        <p className="text-sm text-ink-600">
          Start a session — each play consumes one attempt, win or lose.
        </p>
      </div>
      <button onClick={onStart} disabled={loading} className="cg-btn-primary disabled:opacity-60">
        {loading ? "Preparing…" : "Start competitive session"}
      </button>
    </div>
  );
}
