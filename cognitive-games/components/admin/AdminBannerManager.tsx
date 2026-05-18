"use client";

import { useState } from "react";

type Banner = {
  id: string;
  slot: "top" | "middle" | "bottom";
  imageUrl: string;
  mobileImageUrl: string | null;
  destinationUrl: string | null;
  altText: string | null;
  isActive: boolean;
  uploadedByAdminEmail: string;
  createdAt: string;
  updatedAt: string;
};

const SLOTS: Banner["slot"][] = ["top", "middle", "bottom"];

export function AdminBannerManager({ initial }: { initial: Banner[] }) {
  const [banners, setBanners] = useState<Banner[]>(initial);

  function upsertLocal(b: Banner) {
    setBanners((cur) => {
      // If activating, deactivate other banners in same slot locally.
      let next = cur.map((x) => (x.id === b.id ? b : x));
      if (!next.find((x) => x.id === b.id)) next = [b, ...cur];
      if (b.isActive) {
        next = next.map((x) =>
          x.slot === b.slot && x.id !== b.id ? { ...x, isActive: false } : x,
        );
      }
      return next;
    });
  }

  return (
    <div className="mt-6 space-y-10">
      {SLOTS.map((slot) => (
        <div key={slot}>
          <h2 className="text-lg font-semibold capitalize">{slot} slot</h2>
          <p className="text-sm text-ink-500 mt-1">
            Only one banner can be active per slot at a time.
          </p>
          <BannerUploader slot={slot} onCreated={upsertLocal} />
          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            {banners
              .filter((b) => b.slot === slot)
              .map((b) => (
                <BannerCard
                  key={b.id}
                  banner={b}
                  onChanged={upsertLocal}
                  onDeleted={(id) => setBanners((cur) => cur.filter((x) => x.id !== id))}
                />
              ))}
            {banners.filter((b) => b.slot === slot).length === 0 && (
              <p className="text-sm text-ink-500">No banners uploaded for this slot yet.</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function BannerUploader({
  slot,
  onCreated,
}: {
  slot: Banner["slot"];
  onCreated: (b: Banner) => void;
}) {
  const [image, setImage] = useState<File | null>(null);
  const [mobileImage, setMobileImage] = useState<File | null>(null);
  const [destinationUrl, setDestinationUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pickImage(f: File | null) {
    setImage(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function upload() {
    if (!image) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("slot", slot);
      form.set("image", image);
      if (mobileImage) form.set("mobileImage", mobileImage);
      if (destinationUrl) form.set("destinationUrl", destinationUrl);
      if (altText) form.set("altText", altText);
      form.set("isActive", String(isActive));
      const res = await fetch("/api/admin/banners", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      onCreated(data.banner);
      setImage(null);
      setMobileImage(null);
      setDestinationUrl("");
      setAltText("");
      setPreview(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cg-card p-4 mt-3 space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="font-medium">Desktop image (1200×200)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => pickImage(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm"
          />
        </label>
        <label className="text-sm">
          <span className="font-medium">Mobile image (optional, 600×200)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setMobileImage(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm"
          />
        </label>
      </div>
      <label className="text-sm block">
        <span className="font-medium">Destination URL (optional)</span>
        <input
          type="url"
          value={destinationUrl}
          onChange={(e) => setDestinationUrl(e.target.value)}
          placeholder="https://example.com"
          className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2"
        />
      </label>
      <label className="text-sm block">
        <span className="font-medium">Alt text (optional)</span>
        <input
          type="text"
          value={altText}
          onChange={(e) => setAltText(e.target.value)}
          maxLength={200}
          className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
        />
        <span>Activate immediately (replaces current active banner in this slot)</span>
      </label>
      {preview && (
        <div>
          <div className="text-xs uppercase tracking-wide text-ink-500 mb-1">Preview</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="" className="w-full h-auto rounded-lg border border-ink-200" />
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      <button onClick={upload} disabled={!image || loading} className="cg-btn-primary">
        {loading ? "Uploading…" : "Upload"}
      </button>
    </div>
  );
}

function BannerCard({
  banner,
  onChanged,
  onDeleted,
}: {
  banner: Banner;
  onChanged: (b: Banner) => void;
  onDeleted: (id: string) => void;
}) {
  const [loading, setLoading] = useState(false);

  async function patch(body: Partial<Banner>) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/banners/${banner.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) onChanged(data.banner);
    } finally {
      setLoading(false);
    }
  }

  async function del() {
    if (!confirm("Delete this banner permanently?")) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/banners/${banner.id}`, { method: "DELETE" });
      if (res.ok) onDeleted(banner.id);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cg-card p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={banner.imageUrl}
        alt={banner.altText || ""}
        className="w-full h-auto rounded-lg border border-ink-100"
      />
      <div className="mt-2 text-xs text-ink-500">
        Uploaded by {banner.uploadedByAdminEmail} ·{" "}
        {new Date(banner.createdAt).toLocaleDateString()}
      </div>
      {banner.destinationUrl && (
        <div className="text-xs mt-1 truncate">
          →{" "}
          <a className="text-accent hover:underline" href={banner.destinationUrl} target="_blank" rel="noreferrer">
            {banner.destinationUrl}
          </a>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => patch({ isActive: !banner.isActive })}
          disabled={loading}
          className={banner.isActive ? "cg-btn-secondary text-xs" : "cg-btn-primary text-xs"}
        >
          {banner.isActive ? "Deactivate" : "Activate"}
        </button>
        <button onClick={del} disabled={loading} className="cg-btn-danger text-xs">
          Delete
        </button>
      </div>
    </div>
  );
}
