"use client";

import { useState, useSyncExternalStore } from "react";
import type { Progress } from "@/lib/games/olympus/levels";
import { site } from "@/config/site";
import { loadBest, useGame } from "@/components/games/olympus/GameContext";
import { subscribeToTouchControls, usesTouchControls } from "@/components/games/olympus/touch-controls";
import FullscreenHelp from "@/components/games/olympus/FullscreenHelp";
import PilotNotes from "@/components/games/olympus/PilotNotes";
import HighScores from "@/components/games/olympus/HighScores";
import PlayerNamePrompt from "@/components/games/olympus/PlayerNamePrompt";
import FlightSchoolIntro from "@/components/games/olympus/FlightSchoolIntro";

const copy = site.olympus.title;
const guide = site.olympus.guide;

/** One key (or on-screen button), drawn as a grey Windows 98 keycap. */
function Key({ children }: { children: string }) {
  return <kbd className="olympus-key bevel-out">{children}</kbd>;
}

/**
 * The title screen of olympus.exe: an old DOS game running in a window.
 * Enter (or a tap) starts the game; the window's close button leaves.
 */
export default function OlympusWindow() {
  const { start, close } = useGame();
  const [best] = useState(() => loadBest());
  // Same test the game uses to show its on-screen buttons.
  const touch = useSyncExternalStore(subscribeToTouchControls, usesTouchControls, () => false);
  const [showGuide, setShowGuide] = useState(false);
  const [showScores, setShowScores] = useState(false);
  const [showName, setShowName] = useState(false);
  const [selectedProgress, setSelectedProgress] = useState<Progress | null>(null);
  const onStart = () => setShowName(true);

  if (selectedProgress) return (
    <FlightSchoolIntro touch={touch} onStart={(event) =>
      start(event.detail === 0 ? null : { x: event.clientX, y: event.clientY }, selectedProgress)
    } />
  );
  if (showName) return <PlayerNamePrompt onPlay={setSelectedProgress} onBack={() => setShowName(false)} />;
  if (showScores) return (
    <div className="olympus-title olympus-scores-screen" onKeyDown={(event) => {
      if (event.key === "Escape") { event.stopPropagation(); setShowScores(false); }
    }}>
      <HighScores />
      <button type="button" className="olympus-button" autoFocus onClick={() => setShowScores(false)}>Back to game</button>
    </div>
  );

  if (showGuide) return <PilotNotes onBack={() => setShowGuide(false)} onPlay={onStart} />;

  return (
    <div className="olympus-title">
      <p className="olympus-title-dim">{copy.presents}</p>
      <h1 className="olympus-logo">OLYMPUS</h1>
      <p>{copy.tagline}</p>

      <div className="olympus-actions">
        <button type="button" className="olympus-button olympus-button-primary" onClick={onStart} autoFocus>
          Play
        </button>
        <button type="button" className="olympus-button" onClick={close}>Back to desktop</button>
      </div>
      <button type="button" className="olympus-guide-link" onClick={() => setShowGuide(true)}>{guide.label}</button>
      <button type="button" className="olympus-score-link" onClick={() => setShowScores(true)}>Top collectors</button>
      <FullscreenHelp />

      {touch ? (
        <p className="olympus-title-keys">
          <span>
            <Key>Joystick</Key> steer · release to stop
          </span>
          <span>
            <Key>FIRE</Key> fire
          </span>
          <span>
            <Key>Ⅱ</Key> pause / exit
          </span>
        </p>
      ) : (
        <p className="olympus-title-keys">
          <span>
            <Key>←</Key> <Key>→</Key> turn
          </span>
          <span>
            <Key>↑</Key> thrust
          </span>
          <span>
            <Key>Space</Key> fire
          </span>
          <span>
            <Key>P</Key> pause
          </span>
          <span>
            <Key>Esc</Key> menu
          </span>
        </p>
      )}

      {best > 0 && (
        <p className="olympus-title-score">
          BEST HAUL {String(best).padStart(6, "0")}
        </p>
      )}
      <p className="olympus-title-dim">{copy.warning}</p>
      {touch && <p className="olympus-title-dim">Play in landscape — turn your phone or tablet sideways.</p>}
      <a className="olympus-shortcut" href="/games/olympus">Direct game shortcut · /games/olympus</a>
    </div>
  );
}
