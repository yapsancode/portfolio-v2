import type { Engine, Snapshot } from "./generated/engine";

const RUN = "portfolio.2048.run.v1";
const BEST = "portfolio.2048.best.v1";
export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function openRun(EngineClass: typeof Engine) {
  let saved: string | null = null;
  let notice = "";
  try {
    saved = localStorage.getItem(RUN);
  } catch {
    notice = "Storage unavailable. Progress lasts for this visit.";
  }
  if (saved !== null) {
    try {
      return { engine: EngineClass.restore(saved), notice };
    } catch {
      notice = "The saved game could not be restored. A new game has started.";
    }
  }
  return { engine: new EngineClass(randomSeed()), notice };
}

export function saveRun(snapshot: Snapshot, previousBest: number) {
  let best = Math.max(previousBest, snapshot.score);
  try {
    const stored = Number(localStorage.getItem(BEST));
    if (Number.isSafeInteger(stored)) best = Math.max(best, stored);
    localStorage.setItem(RUN, JSON.stringify(snapshot));
    if (stored !== best) localStorage.setItem(BEST, String(best));
    return { best, saved: true };
  } catch {
    return { best, saved: false };
  }
}
