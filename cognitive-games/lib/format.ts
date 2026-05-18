export function usd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatTimeLeft(target: Date, from: Date = new Date()): string {
  let ms = target.getTime() - from.getTime();
  if (ms <= 0) return "0d 0h";
  const days = Math.floor(ms / (24 * 60 * 60 * 1000));
  ms -= days * 24 * 60 * 60 * 1000;
  const hours = Math.floor(ms / (60 * 60 * 1000));
  ms -= hours * 60 * 60 * 1000;
  const mins = Math.floor(ms / (60 * 1000));
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatDateShort(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
