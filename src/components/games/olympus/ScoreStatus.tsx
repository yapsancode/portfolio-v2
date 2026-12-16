"use client";

import { useEffect, useRef, useState } from "react";
import type { Progress } from "@/lib/games/olympus/levels";
import { loadScores, type ScoreSubmission } from "@/lib/games/olympus/client";
import type { SurvivalMode } from "@/lib/games/olympus/leaderboard";
import HighScores from "./HighScores";
import ShareScore from "./ShareScore";

export default function ScoreStatus({ submission, onSaved, mode = "endless", day }: {
  submission: ScoreSubmission;
  onSaved?: (progress: Progress) => void;
  mode?: SurvivalMode;
  day?: string;
}) {
  const [status, setStatus] = useState<"saving" | "saved" | "error">("saving");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [showScores, setShowScores] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [standing, setStanding] = useState("");
  const [archived, setArchived] = useState(false);
  const shareButton = useRef<HTMLButtonElement>(null);
  const scoresButton = useRef<HTMLButtonElement>(null);
  const board = mode === "daily" ? "daily" : "all";

  useEffect(() => {
    let active = true;
    submission.record().then(
      (progress) => {
        if (!active) return;
        setStatus("saved");
        onSaved?.(progress);
        // A second read sees the committed result. Losing this read must never retry a save.
        loadScores(board).then(data => {
          if (!active) return;
          if (board === "daily" && day && data.day !== day) {
            setArchived(true);
            setStanding("Your daily challenge has ended. The board now shows today’s flight.");
            return;
          }
          const own = data.entries.find(entry => entry.isYou);
          if (own) setStanding(`${board === "daily" ? "Daily" : "All-time"} rank #${own.rank.toLocaleString("en")} · Best ${own.score.toLocaleString("en")} pts`);
        }).catch(() => { /* The leaderboard can still be opened on demand. */ });
      },
      (reason) => { if (active) { setStatus("error"); setError(`Couldn’t confirm your score. ${reason.message}`); } },
    );
    return () => { active = false; };
  }, [submission, attempt, onSaved, board, day]);

  return (
    <div className="olympus-score-entry" onKeyDown={event => {
      if (showScores && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setShowScores(false);
        scoresButton.current?.focus();
      }
    }}>
      <p role="status">{status === "saving" ? "Publishing your score…" : status === "saved"
        ? `Score saved. ${standing}`
        : error}</p>
      {status === "error" && <button type="button" className="olympus-score-link" onClick={() => {
        setStatus("saving"); setAttempt((value) => value + 1);
      }}>Retry saving</button>}
      <div className="olympus-score-tools">
        {status === "saved" && <button ref={shareButton} type="button" className="olympus-button olympus-button-primary" aria-expanded={showShare} onClick={() => { setShowShare(!showShare); setShowScores(false); }}>{archived ? "Share flight" : "Challenge a friend"}</button>}
        <button ref={scoresButton} type="button" className="olympus-score-link" aria-expanded={showScores} onClick={() => { setShowScores(!showScores); setShowShare(false); }}>
          {showScores ? "Hide leaderboard" : "View leaderboard"}
        </button>
      </div>
      {showShare && <ShareScore submission={submission} onClose={() => { setShowShare(false); shareButton.current?.focus(); }} />}
      {showScores && <HighScores key={status} initialBoard={board} />}
    </div>
  );
}
