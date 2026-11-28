"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { guestProgress, leaderboardRequest } from "@/lib/games/olympus/client";
import { levelInfo, parseProgress, progressAt, type Progress } from "@/lib/games/olympus/levels";
import StartOver from "./StartOver";
import { parseName } from "@/lib/games/olympus/leaderboard";
import { missionInfo } from "@/lib/games/olympus/missions";
import MarbleBank from "./MarbleBank";

export default function PlayerNamePrompt({ onPlay, onBack }: {
  onPlay: (progress: Progress) => void;
  onBack: () => void;
}) {
  const [progress, setProgress] = useState<Progress>(progressAt);
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [reserved, setReserved] = useState(false);
  const [pending, setPending] = useState<"lookup" | "reservation" | null>("lookup");
  const busy = pending !== null;
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    leaderboardRequest<{ name: string | null; progress: Progress | null }>("player").then((data) => {
      if (!active) return;
      if (data.name) setProgress(parseProgress(data.progress));
      setName(data.name ?? ""); setReserved(Boolean(data.name)); setPending(null);
    }).catch((reason) => {
      if (!active) return;
      const guest = guestProgress(); setProgress(guest.progress); setNotice(guest.notice);
      setError(reason.message); setOffline(true); setPending(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!busy) (reserved ? playButton.current : heading.current)?.focus();
  }, [busy, reserved]);

  const reserve = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    try {
      const chosen = parseName(name);
      setPending("reservation"); setError("");
      const data = await leaderboardRequest<{ name: string }>("player", "POST", { name: chosen });
      // Confirm the browser retained the ownership cookie before starting play.
      const owner = await leaderboardRequest<{ name: string | null; progress: Progress }>("player");
      if (owner.name !== data.name) throw new Error("Allow cookies to keep your player name, then try again.");
      setProgress(parseProgress(owner.progress));
      setName(data.name); setReserved(true); setOffline(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reserve your name. Try again.");
    } finally { setPending(null); }
  };

  const guestButton = (
    <button type="button" className="olympus-button" disabled={pending === "reservation"}
      onClick={() => onPlay(guestProgress().progress)}>Play as guest</button>
  );
  const label = progress.completed ? `Replay level ${progress.resumeLevel}`
    : progress.highestCompletedLevel > 0 ? `Continue — Level ${progress.resumeLevel}` : "Play — Level 1";

  return (
    <div className="olympus-title olympus-name-prompt" onKeyDown={(event) => {
      if (event.key === "Escape") { event.stopPropagation(); if (!busy) onBack(); }
    }}>
      <h1 ref={heading} tabIndex={-1} className="olympus-guide-heading">{reserved ? "READY, PLAYER?" : "CHOOSE HOW TO PLAY"}</h1>
      <p className="olympus-scores-note">Guest scores stay off the leaderboard. Guest progress is saved in this browser.</p>
      {reserved ? (
        <>
          <p className="olympus-player-name">{name}</p>
          <p>{progress.completed ? "All available levels complete." : `Level ${progress.resumeLevel} · ${levelInfo(progress.resumeLevel).name}`}</p>
          <p className="olympus-mission-brief">{missionInfo(progress.resumeLevel).briefing}</p>
          <div className="olympus-actions">
            <button ref={playButton} type="button" className="olympus-button olympus-button-primary" onClick={() => onPlay(progress)}>{label}</button>
            {guestButton}
            <button type="button" className="olympus-button" onClick={onBack}>Back</button>
          </div>
          <p className="olympus-scores-note">{levelInfo(progress.resumeLevel).hint}</p>
          <p className="olympus-scores-note">Continue starts the level with {3 + progress.resources.upgrades.hull} lives. Your level and marble bank save to this player.</p>
          <MarbleBank progress={progress} onChange={setProgress} />
          {progress.highestCompletedLevel > 0 && <StartOver progress={progress} onReset={onPlay} />}
        </>
      ) : (
        <form className="olympus-name-form" onSubmit={reserve}>
          <p>Claim a unique name for the leaderboard.</p>
          <label htmlFor="olympus-player-name">Player name</label>
          <input id="olympus-player-name" value={name} onChange={(event) => setName(event.target.value)}
            minLength={3} maxLength={16} pattern="[A-Za-z0-9][A-Za-z0-9_]{2,15}" required
            autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={busy}
            aria-describedby="olympus-name-help olympus-name-error" />
          <p id="olympus-name-help" className="olympus-scores-note">3–16 letters, numbers or underscores. Names are unique regardless of capital letters.</p>
          <div className="olympus-actions">
            <button type="submit" className="olympus-button olympus-button-primary" disabled={busy}>{busy ? "Connecting..." : "Reserve name"}</button>
            {guestButton}
            <button type="button" className="olympus-button" onClick={onBack} disabled={busy}>Back</button>
          </div>
          <p id="olympus-name-error" role="status">{error}</p>
          {offline && <>
            <p className="olympus-mission-brief">{missionInfo(progress.resumeLevel).briefing}</p>
            <MarbleBank progress={progress} onChange={setProgress} />
            {progress.highestCompletedLevel > 0 && <StartOver progress={progress} onReset={onPlay} />}
          </>}
        </form>
      )}
      {notice && <p role="status" className="olympus-scores-note">{notice}</p>}
      <p className="olympus-scores-note">Your name and best haul are public. Your marble bank is private. This browser remembers your name; clearing cookies loses access to it and its level save. Other browsers and Home Screen installs may use separate cookies.</p>
    </div>
  );
}
