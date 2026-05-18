"use client";

import { useState } from "react";

export function AdminScoreActions({ scoreId }: { scoreId: string }) {
  const [removed, setRemoved] = useState(false);
  const [loading, setLoading] = useState(false);

  async function remove() {
    if (!confirm("Remove this leaderboard entry?")) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/scores/${scoreId}`, { method: "DELETE" });
      if (res.ok) setRemoved(true);
    } finally {
      setLoading(false);
    }
  }

  if (removed) return <span className="text-sm text-ink-400">removed</span>;
  return (
    <button onClick={remove} disabled={loading} className="cg-btn-danger text-xs">
      Remove
    </button>
  );
}
