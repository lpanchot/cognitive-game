import { NextRequest } from "next/server";
import { z } from "zod";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin, HttpError } from "@/lib/auth";
import { jsonError, ok } from "@/lib/api";

export const runtime = "nodejs";

// GET: list all banners (admin view).
export async function GET() {
  try {
    await requireAdmin();
    const banners = await prisma.advertisementBanner.findMany({
      orderBy: [{ slot: "asc" }, { updatedAt: "desc" }],
    });
    return ok({ banners });
  } catch (err) {
    return jsonError(err);
  }
}

const SLOTS = ["top", "middle", "bottom"] as const;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

// POST: create a new banner (multipart form: image, slot, destinationUrl?, mobileImage?, altText?).
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const form = await req.formData();
    const slot = String(form.get("slot") ?? "");
    if (!SLOTS.includes(slot as typeof SLOTS[number])) throw new HttpError(400, "Invalid slot");
    const destinationUrl = (form.get("destinationUrl") || "").toString().trim() || null;
    if (destinationUrl) z.string().url().parse(destinationUrl);
    const altText = (form.get("altText") || "").toString().trim().slice(0, 200) || null;
    const isActive = form.get("isActive") === "true";

    const image = form.get("image");
    const mobileImage = form.get("mobileImage");
    if (!(image instanceof Blob) || image.size === 0) throw new HttpError(400, "Missing image");
    if (!ALLOWED_TYPES.includes(image.type)) throw new HttpError(400, "Unsupported image type");
    if (image.size > MAX_BYTES) throw new HttpError(400, "Image exceeds 2MB");

    const desktopPath = await saveImage(image);
    let mobilePath: string | null = null;
    if (mobileImage instanceof Blob && mobileImage.size > 0) {
      if (!ALLOWED_TYPES.includes(mobileImage.type)) throw new HttpError(400, "Unsupported mobile image type");
      if (mobileImage.size > MAX_BYTES) throw new HttpError(400, "Mobile image exceeds 2MB");
      mobilePath = await saveImage(mobileImage);
    }

    // If activating this banner, deactivate any other banner in the same slot
    // so only one banner is active per slot at a time.
    if (isActive) {
      await prisma.advertisementBanner.updateMany({
        where: { slot, isActive: true },
        data: { isActive: false },
      });
    }

    const banner = await prisma.advertisementBanner.create({
      data: {
        slot,
        imageUrl: desktopPath,
        mobileImageUrl: mobilePath,
        destinationUrl,
        altText,
        isActive,
        uploadedByAdminEmail: admin.email,
      },
    });
    return ok({ banner });
  } catch (err) {
    return jsonError(err);
  }
}

async function saveImage(blob: Blob): Promise<string> {
  const bytes = Buffer.from(await blob.arrayBuffer());
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
  const dir = path.join(process.cwd(), "public", "banners", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return `/banners/uploads/${name}`;
}
