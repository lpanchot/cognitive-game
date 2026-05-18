"use client";

import { useState } from "react";

export function AdminPotControls({ potId, status }: { potId: string; status: string }) {
  const [s, setS] = useState(status);
  const [loading, setLoading] = useState(false);

  async function patch(body: { status?: string; markPaid?: boolean }) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/pots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: potId, ...body }),
      });
      if (res.ok) {
        const j = await res.json();
        setS(j.pot.status);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {s !== "finalized" && s !== "paid" && (
        <button
          onClick={() => patch({ status: "finalized" })}
          disabled={loading}
          className="cg-btn-secondary text-xs"
        >
          Finalize
        </button>
      )}
      {s !== "paid" && (
        <button
          onClick={() => patch({ markPaid: true })}
          disabled={loading}
          className="cg-btn-primary text-xs"
        >
          Mark prize as paid
        </button>
      )}
    </div>
  );
}
