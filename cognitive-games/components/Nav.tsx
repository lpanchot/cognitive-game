"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Me = { id: string; username: string; role: string } | null;

export function Nav() {
  const [me, setMe] = useState<Me>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => setMe(j.user))
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    location.href = "/";
  }

  return (
    <header className="border-b border-ink-200 bg-white">
      <div className="mx-auto max-w-6xl px-6 h-14 flex items-center justify-between">
        <Link href="/" className="font-semibold text-ink-900 flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block w-2.5 h-2.5 rounded-full bg-accent shadow-[0_0_0_4px_rgba(91,108,255,0.15)]"
          />
          Cognitive Games
        </Link>
        <nav className="flex items-center gap-1">
          <Link href="/games/reaction-time" className="cg-btn-ghost">
            Reaction Time
          </Link>
          <Link href="/games/shape-sorting" className="cg-btn-ghost">
            Shape Sorting
          </Link>
          {!loading && me ? (
            <>
              <Link href="/account" className="cg-btn-ghost">
                {me.username}
              </Link>
              {me.role === "admin" && (
                <Link href="/admin" className="cg-btn-ghost">
                  Admin
                </Link>
              )}
              <button onClick={logout} className="cg-btn-ghost">
                Log out
              </button>
            </>
          ) : !loading ? (
            <Link href="/login" className="cg-btn-primary">
              Sign in
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
