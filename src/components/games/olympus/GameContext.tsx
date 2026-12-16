"use client";

import type { Progress } from "@/lib/games/olympus/levels";
import type { Flight } from "@/lib/games/olympus/arcade";
import { createContext, useContext } from "react";

/**
 * Lets the olympus.exe title screen start the game, which runs at the
 * desktop level (over every window), not inside its own window.
 */
export type GameControls = {
  /** Opens olympus.exe (from the Games folder). */
  open: () => void;
  close: () => void;
  start: (progress: Progress, flight: Flight) => void;
};

export const GameContext = createContext<GameControls | null>(null);

export function useGame(): GameControls {
  const game = useContext(GameContext);
  if (!game) throw new Error("useGame must be used inside the desktop");
  return game;
}
