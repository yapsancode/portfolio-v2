/** Bump when scoring or difficulty changes; old results stay in the database. */
export const GAME_VERSION = "olympus-5";
export const SESSION_SECONDS = 60 * 60;

/** Separate ruleset and score scale. Classic rankings stay on their original version. */
export const SURVIVAL_VERSION = "olympus-survival-1";
export type SurvivalMode = "endless" | "daily";
export type ScoreBoard = "all" | "week" | "season" | "daily" | "classic";
export type SurvivalTicket = { token: string; mode: SurvivalMode; day: string | null; season: string };
export type SurvivalResult = { score: number; durationMs: number; statues: number };
export type Challenge = Pick<SurvivalTicket, "mode" | "day"> & { name: string; score: number; guest?: true };

import type { Upgrades } from "./resources";

export type LevelTicket = { token: string; level: number; upgrades: Upgrades };
export type LevelResult = { score: number; durationMs: number; outcome: "won" | "lost" };
export type ScoreEntry = {
  id: string;
  name: string;
  score: number;
  createdAt: string;
  rank: number;
  isYou: boolean;
} & ({ level: number; outcome: "won" | "lost" } | SurvivalResult);

export class LeaderboardError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function parseName(value: unknown): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_]{2,15}$/.test(value.trim())) {
    throw new LeaderboardError("Use 3–16 letters, numbers or underscores. Start with a letter or number.");
  }
  return value.trim();
}

export function parseToken(value: unknown): string {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) {
    throw new LeaderboardError("This game session is invalid. Start a new game.");
  }
  return value;
}

export function parseBoard(value: string | null): ScoreBoard {
  // The unqualified endpoint still serves older deployed versions of the game.
  if (value === null || value === "classic") return "classic";
  if (value === "all" || value === "week" || value === "season" || value === "daily") return value;
  throw new LeaderboardError("Unknown leaderboard.");
}

export function parseSurvivalStart({ mode, day, epoch }: Record<string, unknown>) {
  if (typeof epoch !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(epoch)) {
    throw new LeaderboardError("Reload Olympus to recover your player name.");
  }
  if (mode === "endless" && day == null) return { mode, day: null, epoch } as const;
  if (mode === "daily" && typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return { mode, day, epoch } as const;
  }
  throw new LeaderboardError("Choose Endless or today’s Daily Challenge.");
}

// Plausibility only. Assume the maximum combo and all earned perks from the first shot.
export function maxSurvivalScore(durationMs: number, statues: number, mode: SurvivalMode = "daily") {
  // The starter draft offers neither a wing nor a faster blaster. For a daily start,
  // three shots every 200ms covers both Chaos (three) and Overclocked (one per 100ms).
  const volley = mode === "daily" ? 3 : Math.min(3, statues + 1);
  const interval = mode === "daily" ? (statues ? 100 : 200) : Math.max(100, 200 - statues * 20);
  const shots = (Math.ceil(durationMs / interval) + statues + 1) * volley;
  // A window pays 13 × 50 + 500 for 14 hits. This averages below a 100-point rock.
  // An icon takes only one hit. Allow every icon again after each guardian.
  const iconBonus = HAUL.icons * (HAUL.iconScore - HAUL.shotScore) * (statues + 1);
  return (shots * HAUL.shotScore + iconBonus) * 3 + statues * HAUL.crumbleScore;
}

export function parseSurvivalResult({ score, durationMs, statues }: Record<string, unknown>): SurvivalResult {
  if (
    typeof score !== "number" || !Number.isSafeInteger(score) || score <= 0 || score % 10 !== 0 ||
    typeof durationMs !== "number" || !Number.isSafeInteger(durationMs) || durationMs < 1_000 ||
    typeof statues !== "number" || !Number.isSafeInteger(statues) || statues < 0 || statues > 2_147_483_647 ||
    // Each statue needs eight seconds asleep and three waking, plus two between fights.
    (statues > 0 && durationMs < 11_000 + (statues - 1) * 13_000) || score < statues * HAUL.crumbleScore ||
    score > maxSurvivalScore(durationMs, statues)
  ) throw new LeaderboardError("This score doesn’t match a survival flight.");
  return { score, durationMs, statues };
}

export function parseResult(value: Record<string, unknown>): LevelResult {
  const { score, durationMs, outcome } = value;
  if (
    !Number.isSafeInteger(score) || typeof score !== "number" || score <= 0 || score > 100_000 || score % 10 !== 0 ||
    !Number.isSafeInteger(durationMs) || typeof durationMs !== "number" || durationMs < 1_000 || durationMs > SESSION_SECONDS * 1_000 ||
    (outcome !== "won" && outcome !== "lost")
  ) {
    throw new LeaderboardError("This marble haul could not be accepted.");
  }
  return { score, durationMs, outcome };
}

/**
 * Scoring limits of the real game, mirrored from TUNING in src/components/games/olympus/olympus.ts
 * (server code must not import the browser engine). scripts/olympus-resources.test.mjs checks they match.
 */
export const HAUL = {
  guardianHp: 38, powersHp: 48, hitScore: 100, crumbleScore: 5_000,
  windows: 9, windowHp: 14, windowHitScore: 50, windowCrashScore: 500, icons: 6, iconScore: 150,
  /** The most one repeatable shot earns (the smallest rock). */
  shotScore: 100,
  /** Fire interval with a fully upgraded blaster. */
  fastestShotMs: 120, bulletLifeMs: 800, awakenMs: 3_000, crumbleMs: 2_200,
};
const statueHp = (level: number) => level === 1 ? HAUL.guardianHp : HAUL.powersHp;

/** Every statue hit, the crumble, every window and icon once, and the best shot at the top fire rate. */
export function maxHaul(level: number, durationMs: number) {
  const desktop = HAUL.windows * ((HAUL.windowHp - 1) * HAUL.windowHitScore + HAUL.windowCrashScore) + HAUL.icons * HAUL.iconScore;
  const shots = Math.ceil(durationMs / HAUL.fastestShotMs) + 1;
  return Math.min(100_000, statueHp(level) * HAUL.hitScore + HAUL.crumbleScore + desktop + shots * HAUL.shotScore);
}

/** Wake-up, every hit at the top fire rate (shots may already be in flight), then the crumble. */
export function minWinMs(level: number) {
  return HAUL.awakenMs + (statueHp(level) - 1) * HAUL.fastestShotMs - HAUL.bulletLifeMs + HAUL.crumbleMs;
}

// Generous bounds that block obvious forgeries, not a claim that client gameplay is verified.
export function checkHaul(result: LevelResult, level: number) {
  const { score, durationMs, outcome } = result;
  if (score > maxHaul(level, durationMs) || (outcome === "won" &&
      (score < statueHp(level) * HAUL.hitScore + HAUL.crumbleScore || durationMs < minWinMs(level)))) {
    throw new LeaderboardError("This marble haul does not match the game.");
  }
}
