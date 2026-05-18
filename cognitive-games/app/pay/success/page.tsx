import Link from "next/link";

export default function SuccessPage({ searchParams }: { searchParams: { session_id?: string } }) {
  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <div className="cg-card p-6">
        <div className="text-success text-sm uppercase tracking-wide">Payment received</div>
        <h1 className="mt-2 text-2xl font-semibold">You're in.</h1>
        <p className="text-ink-600 mt-3 text-sm">
          Your 5 attempts will appear on your account in a moment. (Stripe sends us a webhook to
          credit the attempts — usually instant.)
        </p>
        {searchParams.session_id && (
          <p className="text-xs text-ink-400 mt-2 break-all">Session: {searchParams.session_id}</p>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <Link href="/account" className="cg-btn-primary">
            See my attempts
          </Link>
          <Link href="/" className="cg-btn-ghost">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
