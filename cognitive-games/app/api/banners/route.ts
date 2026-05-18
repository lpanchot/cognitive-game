import { prisma } from "@/lib/prisma";
import { ok, jsonError } from "@/lib/api";

// Public endpoint: returns active banners by slot for the landing page.
export async function GET() {
  try {
    const banners = await prisma.advertisementBanner.findMany({
      where: { isActive: true },
    });
    const bySlot: Record<string, typeof banners[number] | null> = {
      top: null,
      middle: null,
      bottom: null,
    };
    for (const b of banners) {
      // If somehow multiple active per slot, last write wins; admin UI prevents this.
      bySlot[b.slot] = b;
    }
    return ok({ banners: bySlot });
  } catch (err) {
    return jsonError(err);
  }
}
