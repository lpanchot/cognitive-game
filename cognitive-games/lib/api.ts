import { NextResponse } from "next/server";
import { HttpError } from "./auth";

export function jsonError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Unknown error";
  console.error("[api]", err);
  return NextResponse.json({ error: message }, { status: 500 });
}

export function ok(data: unknown = { ok: true }) {
  return NextResponse.json(data);
}
