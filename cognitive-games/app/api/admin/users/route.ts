import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

const patchSchema = z.object({
  userId: z.string(),
  isBanned: z.boolean().optional(),
  role: z.enum(["user", "admin"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const where = q
      ? {
          OR: [
            { email: { contains: q } },
            { username: { contains: q } },
          ],
        }
      : {};
    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        emailVerified: true,
        isBanned: true,
        createdAt: true,
      },
    });
    return ok({ users });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin();
    const body = patchSchema.parse(await req.json());
    const user = await prisma.user.update({
      where: { id: body.userId },
      data: {
        ...(body.isBanned !== undefined ? { isBanned: body.isBanned } : {}),
        ...(body.role ? { role: body.role } : {}),
      },
    });
    return ok({ user: { id: user.id, role: user.role, isBanned: user.isBanned } });
  } catch (err) {
    return jsonError(err);
  }
}
