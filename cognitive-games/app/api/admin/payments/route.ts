import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

export async function GET() {
  try {
    await requireAdmin();
    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: { id: true, email: true, username: true } } },
    });
    return ok({ payments });
  } catch (err) {
    return jsonError(err);
  }
}
