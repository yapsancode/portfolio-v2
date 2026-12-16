"use client";

import { useState, type FormEvent } from "react";
import { leaderboardRequest } from "@/lib/games/olympus/client";
import { parseName } from "@/lib/games/olympus/leaderboard";
import { parseProgress, type Progress } from "@/lib/games/olympus/levels";

export type Pilot = { name: string; progress: Progress };

export default function PlayerNamePrompt({ owner, offline, onChoose, onBack }: {
  owner: Pilot | null | undefined;
  offline: boolean;
  onChoose: (pilot: Pilot | null) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reserve = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || owner !== null) return;
    try {
      const chosen = parseName(name);
      setBusy(true);
      setError("");
      const data = await leaderboardRequest<{ name: string }>("player", "POST", { name: chosen });
      // Confirm the ownership cookie before treating a flight as ranked.
      const saved = await leaderboardRequest<Pilot>("player");
      if (saved.name !== data.name) throw new Error("Allow cookies to keep your player name, then try again.");
      onChoose({ name: data.name, progress: parseProgress(saved.progress) });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reserve your name. Try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="olympus-title olympus-name-prompt" onKeyDown={(event) => {
      if (event.key === "Escape") { event.stopPropagation(); if (!busy) onBack(); }
    }}>
      <h1 className="olympus-guide-heading">Choose a pilot</h1>
      <p>Guest flights stay off the leaderboard. Each pilot keeps a separate collection on this device.</p>
      <button type="button" className={`olympus-button${owner ? "" : " olympus-button-primary"}`} autoFocus
        disabled={busy} onClick={() => onChoose(null)}>
        Use guest profile
      </button>
      {owner ? (
        <>
          <button type="button" className="olympus-button olympus-button-primary" onClick={() => onChoose(owner)}>
            Switch to {owner.name}
          </button>
          <p className="olympus-scores-note">Your name and score appear on the public leaderboard.</p>
        </>
      ) : offline ? (
        <p role="status">Ranked play is offline. Guest play is available.</p>
      ) : owner === undefined ? (
        <p role="status">Checking for a ranked pilot…</p>
      ) : (
        <form className="olympus-name-form" onSubmit={reserve}>
          <label htmlFor="olympus-player-name">Or claim a leaderboard name</label>
          <input id="olympus-player-name" value={name} onChange={(event) => setName(event.target.value)}
            minLength={3} maxLength={16} pattern="[A-Za-z0-9][A-Za-z0-9_]{2,15}" required
            autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={busy}
            aria-describedby="olympus-name-help olympus-name-error" />
          <p id="olympus-name-help" className="olympus-scores-note">
            Use 3–16 letters, numbers or underscores. Your name and score will be public.
            This browser remembers your name. Clearing cookies loses access to it.
          </p>
          <button type="submit" className="olympus-button" disabled={busy}>
            {busy ? "Connecting…" : "Reserve name"}
          </button>
          <p id="olympus-name-error" role="status">{error}</p>
        </form>
      )}
      <button type="button" className="olympus-score-link" onClick={onBack} disabled={busy}>Back</button>
    </div>
  );
}
