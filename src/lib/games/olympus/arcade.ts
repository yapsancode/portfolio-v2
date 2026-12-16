import type { Challenge, SurvivalMode as Mode } from "./leaderboard";
import { seasonAt } from "./seasons";
export type { Challenge, SurvivalMode as Mode } from "./leaderboard";

/** All players get the same UTC rotation, including players who never sign in. */
export const DAILY_RULES = [
  { id: "glass", name: "Glass Cannon", description: "One life. Triple statue damage. No repairs or shields." },
  { id: "rush", name: "Marble Rush", description: "Take home twice the marble you earn." },
  { id: "shield", name: "Safety Net", description: "Start with two shields. Each absorbs one hit." },
  { id: "storm", name: "Storm Warning", description: "Meteor Rain comes first. Statues wake faster." },
  { id: "blitz", name: "Overclocked", description: "Start with rapid fire at maximum speed." },
  { id: "fragile", name: "No Spare Parts", description: "Three lives. No repairs or shields." },
  { id: "chaos", name: "Chaos Protocol", description: "Triple shot from launch. Rocks move 25% faster." },
] as const;

export type DailyRule = typeof DAILY_RULES[number];
export function nextDailyRule(current: DailyRule) {
  const index = DAILY_RULES.findIndex(rule => rule.id === current.id);
  return DAILY_RULES[(index + 1) % DAILY_RULES.length];
}

export type Flight = {
  seed: number;
  season: ReturnType<typeof seasonAt>;
  challenge?: Challenge;
  tutorial: boolean;
} & ({ mode: "daily"; day: string; rule: DailyRule } | { mode: "endless"; day?: undefined; rule?: undefined });

export function today(now = Date.now()) {
  const date = new Date(now);
  const day = date.toISOString().slice(0, 10);
  const dayNumber = Math.floor(now / 86_400_000);
  const rule = DAILY_RULES[(date.getUTCDay() + 6) % 7];
  const remaining = (dayNumber + 1) * 86_400_000 - now;
  // Change the encounter and perk draws even when the same weekday rotates back.
  const seed = Math.imul(dayNumber ^ 0x4f4c5953, 0x9e3779b1) >>> 0;
  return { day, rule, seed, remaining, season: seasonAt(now) };
}

export function startFlight(mode: Mode, tutorial: boolean, target?: Challenge, now = Date.now()): Flight {
  const daily = today(now);
  const challenge = target?.mode === mode && (mode === "endless" || target.day === daily.day) ? target : undefined;
  const common = { tutorial, challenge, season: daily.season };
  return mode === "daily"
    ? { mode, ...common, day: daily.day, rule: daily.rule, seed: daily.seed }
    : { mode, ...common, seed: crypto.getRandomValues(new Uint32Array(1))[0] };
}

export function elapsedTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}

export function resetTime(remaining: number) {
  const minutes = Math.ceil(remaining / 60_000);
  return Math.floor(minutes / 60) + "h " + String(minutes % 60).padStart(2, "0") + "m";
}
