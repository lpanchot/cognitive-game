import Link from "next/link";

export default function CancelPage() {
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <div className="cg-card p-6">
        <div className="text-ink-500 text-sm uppercase tracking-wide">Payment canceled</div>
        <h1 className="mt-2 text-2xl font-semibold">No charge made.</h1>
        <p className="text-ink-600 mt-3 text-sm">
          You can still play for free, or try again whenever you'd like.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/" className="cg-btn-primary">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
