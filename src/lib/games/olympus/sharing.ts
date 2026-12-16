import { elapsedTime, type Flight } from "./arcade";
import type { Challenge, SurvivalResult } from "./leaderboard";

type Card = {
  id: string;
  name: string;
  score: number;
  rank: number | null;
  sharedAt: string;
};

export type SharedScore = Card & (
  | { mode?: undefined; level: number; outcome: "won" | "lost" }
  | (Pick<Challenge, "mode" | "day"> & SurvivalResult & { archived?: true })
);

export function sharePath(id: string) { return `/games/olympus/score/${id}`; }
export function shareImagePath(id: string) { return `${sharePath(id)}/image`; }
export function shareDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}

export function challengePath(score: SharedScore, today = new Date().toISOString().slice(0, 10)) {
  if (!score.mode || score.archived || (score.mode === "daily" && score.day !== today)) return null;
  return `/games/olympus?challenge=${encodeURIComponent(score.id)}`;
}

function survivalSummary(score: SurvivalResult) {
  const statues = `${score.statues.toLocaleString("en")} ${score.statues === 1 ? "statue" : "statues"} defeated`;
  return `${score.score.toLocaleString("en")} points · ${elapsedTime(score.durationMs)} survived · ${statues}`;
}

export function scoreSummary(score: SharedScore) {
  if (score.mode) return survivalSummary(score);
  return `${score.score.toLocaleString("en")} marble collected. Level ${score.level} ${score.outcome === "won" ? "cleared" : "reached"}.`;
}

export function challengeText(score: SharedScore) {
  if (score.mode) {
    const mode = score.mode === "daily" && score.day ? `Daily Challenge (${shareDate(score.day)} UTC)` : "Endless";
    const prompt = challengePath(score) ? "\nThink you can beat it?" : "";
    return `${score.name} in Olympus ${mode}\n${scoreSummary(score)}${prompt}`;
  }
  return `${score.name} collected ${score.score.toLocaleString("en")} marble on level ${score.level} in Olympus Classic.`;
}

// Guest links are editable local targets. They never identify a player, create a
// public card, reach the score service, or change the rules of the recipient's game.
export function guestInvitation(result: SurvivalResult, flight: Flight, today = new Date().toISOString().slice(0, 10)) {
  const playable = result.score > 0 && (!flight.day || flight.day === today);
  const mode = flight.mode === "daily" ? `daily-${flight.day}` : "endless";
  const label = flight.mode === "daily" ? `${flight.rule.name} (${shareDate(flight.day)} UTC)` : "Endless";
  return {
    path: playable ? `/games/olympus?challenge=guest-${mode}-${result.score}` : "/games/olympus",
    text: `Olympus ${label} · Unranked guest flight\n${survivalSummary(result)}\n${playable ? "Can you beat me?" : "Try a flight!"}`,
  };
}

export function parseGuestChallenge(id: string, today = new Date().toISOString().slice(0, 10)): Challenge {
  const match = /^guest-(?:endless|daily-(\d{4}-\d{2}-\d{2}))-([1-9]\d{0,15})$/.exec(id);
  const score = Number(match?.[2]);
  if (!match || !Number.isSafeInteger(score) || score % 10 !== 0 || (match[1] && match[1] !== today)) {
    throw new Error("This guest challenge has ended or the link is incomplete.");
  }
  return { name: "Guest", guest: true, score, mode: match[1] ? "daily" : "endless", day: match[1] ?? null };
}
