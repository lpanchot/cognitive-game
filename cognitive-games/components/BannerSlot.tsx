import { prisma } from "@/lib/prisma";

export async function BannerSlot({ slot }: { slot: "top" | "middle" | "bottom" }) {
  const banner = await prisma.advertisementBanner.findFirst({
    where: { slot, isActive: true },
    orderBy: { updatedAt: "desc" },
  });
  if (!banner) return null;
  const inner = (
    <picture className="block w-full">
      {banner.mobileImageUrl && (
        <source media="(max-width: 640px)" srcSet={banner.mobileImageUrl} />
      )}
      {/* Using a plain img to support any external URL without next.config tweaks */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={banner.imageUrl}
        alt={banner.altText || "Sponsored"}
        className="w-full h-auto rounded-2xl border border-ink-200 bg-white"
      />
    </picture>
  );
  const wrapperClass = "mx-auto max-w-6xl px-6";
  return (
    <div className={wrapperClass}>
      {banner.destinationUrl ? (
        <a href={banner.destinationUrl} target="_blank" rel="noopener noreferrer sponsored">
          {inner}
        </a>
      ) : (
        inner
      )}
    </div>
  );
}
