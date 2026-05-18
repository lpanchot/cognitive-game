// Game-related constants and helpers shared across server + client.

export const GAMES = {
  reaction_time: {
    id: "reaction_time" as const,
    slug: "reaction-time",
    name: "Reaction Time Challenge",
    shortDescription:
      "Click the red circle the instant it appears. Score is your reaction time in milliseconds — lower is better.",
    scoreUnit: "ms",
    formatScore: (s: number) => `${s} ms`,
  },
  shape_sorting: {
    id: "shape_sorting" as const,
    slug: "shape-sorting",
    name: "Shape Sorting Challenge",
    shortDescription:
      "Drag 20 shapes into their matching containers. Score is your completion time plus a 2-second penalty per mistake.",
    scoreUnit: "ms",
    formatScore: (s: number) => `${(s / 1000).toFixed(2)} s`,
  },
} as const;

export type GameType = keyof typeof GAMES;

export const ALL_GAME_TYPES: GameType[] = ["reaction_time", "shape_sorting"];

export function gameTypeFromSlug(slug: string): GameType | null {
  if (slug === "reaction-time") return "reaction_time";
  if (slug === "shape-sorting") return "shape_sorting";
  return null;
}

export function slugForGame(g: GameType): string {
  return GAMES[g].slug;
}

// "YYYY-MM" for the given Date (UTC).
export function competitionMonthFor(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function endOfCompetitionMonth(month: string): Date {
  const [y, m] = month.split("-").map(Number);
  // Last ms of the month, UTC.
  return new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
}

// ----- Pricing -----
export const PRICE_CENTS = 100;
export const POT_CONTRIBUTION_CENTS = 30;
export const PLATFORM_FEE_CENTS = 70;
export const ATTEMPTS_PER_PURCHASE = 5;

// ----- Anti-cheat thresholds -----
// PRD §14: reject reaction times below ~100ms (humanly impossible).
export const REACTION_TIME_MIN_MS = 100;
export const REACTION_TIME_MAX_MS = 5_000;
// Shape sorting: 20 shapes; <3s total is not humanly possible with drag interactions.
export const SHAPE_SORTING_MIN_MS = 3_000;
export const SHAPE_SORTING_MAX_MS = 5 * 60 * 1000;
export const SHAPE_SORTING_ROUNDS = 20;
export const SHAPE_SORTING_MISTAKE_PENALTY_MS = 2_000;

export function isReactionTimeScoreValid(score: number): true | string {
  if (!Number.isFinite(score) || score <= 0) return "Score must be a positive number.";
  if (score < REACTION_TIME_MIN_MS) return "Reaction time is below the human threshold.";
  if (score > REACTION_TIME_MAX_MS) return "Reaction time exceeds the maximum window.";
  return true;
}

export function isShapeSortingScoreValid(
  score: number,
  rawTime: number,
  mistakes: number,
): true | string {
  if (!Number.isFinite(score) || score <= 0) return "Score must be a positive number.";
  if (rawTime < SHAPE_SORTING_MIN_MS) return "Completion time is too fast to be human.";
  if (rawTime > SHAPE_SORTING_MAX_MS) return "Completion time exceeds the maximum window.";
  if (mistakes < 0 || mistakes > SHAPE_SORTING_ROUNDS) return "Invalid mistake count.";
  const expected = rawTime + mistakes * SHAPE_SORTING_MISTAKE_PENALTY_MS;
  if (Math.abs(expected - score) > 5) return "Score does not match raw time + penalties.";
  return true;
}
