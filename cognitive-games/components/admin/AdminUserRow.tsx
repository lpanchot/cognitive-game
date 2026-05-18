"use client";

import { useState } from "react";

type User = {
  id: string;
  email: string;
  username: string;
  role: string;
  isBanned: boolean;
  emailVerified: boolean;
};

export function AdminUserRow({ user }: { user: User }) {
  const [u, setU] = useState(user);
  const [loading, setLoading] = useState(false);

  async function patch(body: { isBanned?: boolean; role?: string }) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: u.id, ...body }),
      });
      if (res.ok) {
        const j = await res.json();
        setU((cur) => ({ ...cur, ...j.user }));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <tr>
      <td className="px-4 py-2 font-medium">{u.username}</td>
      <td className="px-4 py-2 text-ink-600">{u.email}</td>
      <td className="px-4 py-2">{u.role}</td>
      <td className="px-4 py-2">{u.emailVerified ? "yes" : "no"}</td>
      <td className="px-4 py-2 text-right space-x-2">
        <button
          disabled={loading}
          onClick={() => patch({ isBanned: !u.isBanned })}
          className={u.isBanned ? "cg-btn-secondary text-xs" : "cg-btn-danger text-xs"}
        >
          {u.isBanned ? "Unban" : "Ban"}
        </button>
        <button
          disabled={loading}
          onClick={() => patch({ role: u.role === "admin" ? "user" : "admin" })}
          className="cg-btn-ghost text-xs"
        >
          {u.role === "admin" ? "Demote" : "Promote"}
        </button>
      </td>
    </tr>
  );
}
