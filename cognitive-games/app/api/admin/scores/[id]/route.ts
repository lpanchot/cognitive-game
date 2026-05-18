import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

// Remove a leaderboard entry (e.g., suspicious score).
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin();
    await prisma.leaderboardEntry.delete({ where: { id: params.id } });
    return ok();
  } catch (err) {
    return jsonError(err);
  }
}
