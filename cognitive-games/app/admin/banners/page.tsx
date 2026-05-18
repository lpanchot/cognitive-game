import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminBannerManager } from "@/components/admin/AdminBannerManager";

export const dynamic = "force-dynamic";

export default async function AdminBannersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const banners = await prisma.advertisementBanner.findMany({
    orderBy: [{ slot: "asc" }, { updatedAt: "desc" }],
  });

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Banners</h1>
        <Link href="/admin" className="text-sm text-accent hover:underline">
          ← Admin
        </Link>
      </div>
      <p className="text-sm text-ink-600 mt-1">
        Three slots: top (below hero), middle (between games &amp; leaderboards), bottom (above
        footer). Recommended size 1200×200 (desktop), 600×200 (mobile). PNG/JPG/WebP, max 2MB.
      </p>
      <AdminBannerManager initial={banners.map(serialize)} />
    </div>
  );
}

function serialize(b: any) {
  return {
    ...b,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}
