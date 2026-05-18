import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, HttpError } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  destinationUrl: z.string().url().nullable().optional(),
  altText: z.string().max(200).nullable().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin();
    const body = patchSchema.parse(await req.json());
    const banner = await prisma.advertisementBanner.findUnique({ where: { id: params.id } });
    if (!banner) throw new HttpError(404, "Banner not found");

    // Enforce single-active-per-slot if turning this one on.
    if (body.isActive === true) {
      await prisma.advertisementBanner.updateMany({
        where: { slot: banner.slot, isActive: true, NOT: { id: banner.id } },
        data: { isActive: false },
      });
    }

    const updated = await prisma.advertisementBanner.update({
      where: { id: banner.id },
      data: body,
    });
    return ok({ banner: updated });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin();
    await prisma.advertisementBanner.delete({ where: { id: params.id } });
    return ok();
  } catch (err) {
    return jsonError(err);
  }
}
