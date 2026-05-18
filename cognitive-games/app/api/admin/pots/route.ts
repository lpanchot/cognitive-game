import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

export async function GET() {
  try {
    await requireAdmin();
    const pots = await prisma.monthlyPot.findMany({
      orderBy: [{ competitionMonth: "desc" }, { gameType: "asc" }],
      take: 24,
    });
    return ok({ pots });
  } catch (err) {
    return jsonError(err);
  }
}

const patchSchema = z.object({
  id: z.string(),
  status: z.enum(["active", "finalized", "paid"]).optional(),
  winnerUserId: z.string().nullable().optional(),
  markPaid: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin();
    const body = patchSchema.parse(await req.json());
    const data: Record<string, unknown> = {};
    if (body.status) data.status = body.status;
    if (body.winnerUserId !== undefined) data.winnerUserId = body.winnerUserId;
    if (body.markPaid) {
      data.status = "paid";
      data.winnerPaidAt = new Date();
    }
    const pot = await prisma.monthlyPot.update({ where: { id: body.id }, data });
    return ok({ pot });
  } catch (err) {
    return jsonError(err);
  }
}
