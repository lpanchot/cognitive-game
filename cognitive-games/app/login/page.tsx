"use client";

import { useState } from "react";

type Step = "email" | "code";

export default function LoginPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username: username || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send code.");
      setInfo("Check your email for a 6-digit code. In dev with no email provider, the code is in the server console.");
      setStep("code");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, username: username || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not verify code.");
      window.location.href = "/account";
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="text-ink-600 mt-2 text-sm">
        We use email one-time codes — no password to remember. New here? Pick a username and we'll
        create your account.
      </p>

      {step === "email" ? (
        <form onSubmit={requestCode} className="cg-card p-5 mt-5 space-y-4">
          <Field
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={setEmail}
          />
          <Field
            label="Username (for new accounts)"
            value={username}
            onChange={setUsername}
            hint="3–24 chars, letters/digits/underscores. Optional if you already have an account."
            autoComplete="username"
          />
          {error && <p className="text-danger text-sm">{error}</p>}
          <button type="submit" disabled={loading || !email} className="cg-btn-primary w-full">
            {loading ? "Sending…" : "Send code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="cg-card p-5 mt-5 space-y-4">
          {info && <p className="text-sm text-ink-600">{info}</p>}
          <Field
            label="6-digit code"
            value={code}
            onChange={setCode}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
          />
          {error && <p className="text-danger text-sm">{error}</p>}
          <button type="submit" disabled={loading || code.length !== 6} className="cg-btn-primary w-full">
            {loading ? "Verifying…" : "Verify & sign in"}
          </button>
          <button
            type="button"
            onClick={() => setStep("email")}
            className="cg-btn-ghost w-full"
          >
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  hint,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  hint?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-ink-800">{label}</span>
      <input
        {...rest}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      />
      {hint && <span className="block mt-1 text-xs text-ink-500">{hint}</span>}
    </label>
  );
}
