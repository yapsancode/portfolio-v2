"use client";

import { Fragment, useEffect, useState } from "react";
import { loadScores } from "@/lib/games/olympus/client";
import type { ScoreBoard } from "@/lib/games/olympus/leaderboard";
import { elapsedTime, today } from "@/lib/games/olympus/arcade";
import { seasonAt } from "@/lib/games/olympus/seasons";
import styles from "./HighScores.module.css";

const medals = ["Gold", "Silver", "Bronze"] as const;
const boards = [
  ["all", "All-time", "Endless · best flight per pilot"],
  ["season", "Season", "Endless · this calendar quarter in UTC"],
  ["week", "This week", "Endless · flights finished since Monday 00:00 UTC"],
  ["daily", "Daily", "Daily Challenge · resets at 00:00 UTC"],
  ["classic", "Classic", "Archive · original campaign totals"],
] as const;

export default function HighScores({ initialBoard = "all" }: { initialBoard?: ScoreBoard }) {
  const [board, setBoard] = useState(initialBoard);
  const [result, setResult] = useState<Awaited<ReturnType<typeof loadScores>>>();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const classic = board === "classic";
  const entries = result?.entries;
  const season = board === "season" && result?.asOf ? seasonAt(result.asOf) : null;

  function selectBoard(next: ScoreBoard) {
    setBoard(next);
    setResult(undefined);
    setError(null);
    setAttempt(value => value + 1);
  }

  useEffect(() => {
    let active = true;
    loadScores(board).then(
      (data) => { if (active) setResult(data); },
      (reason) => { if (active) setError(reason.message); },
    );
    return () => { active = false; };
  }, [attempt, board]);

  return (
    <section className={`olympus-scores ${styles.panel}`} aria-label="Global leaderboard">
      <h2>HALL OF OLYMPUS</h2>
      <div className={styles.tabs} role="group" aria-label="Leaderboard">
        {boards.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={board === value}
            onClick={() => { if (board !== value) selectBoard(value); }}>{label}</button>
        ))}
      </div>
      <p className={styles.note}>{season ? `${season.name} · Endless · ${season.months} UTC`
        : result?.day ? `${today(Date.parse(result.day)).rule.name} · resets at 00:00 UTC`
        : boards.find(([value]) => value === board)?.[2]}</p>
      {error ? (
        <div role="status" className={styles.message}>
          <p>{/offline|reach/.test(error) ? "Leaderboard offline. You can still fly as a guest." : error}</p>
          <button type="button" className="olympus-score-link" onClick={() => selectBoard(board)}>Try again</button>
        </div>
      ) : !entries ? (
        <p role="status" className={styles.message}>Connecting to Olympus…</p>
      ) : entries.length === 0 ? (
        <p role="status" className={styles.message}>{classic ? "No archived scores." : "No scores yet. Fly with a player name to claim the first spot."}</p>
      ) : (
        <div className={`olympus-scores-scroll ${styles.scroll}`} role="region" tabIndex={0} aria-label="Top 10 and your rank">
          <table>
            <thead><tr><th scope="col">#</th><th scope="col">PILOT</th>
              {!classic && <><th scope="col" className={styles.detail}>STATUES</th><th scope="col" className={styles.detail}>TIME</th></>}
              <th scope="col">{classic ? "MARBLE" : "SCORE"}</th>
            </tr></thead>
            <tbody>{entries.map((entry) => { const medal = medals[entry.rank - 1]; return (<Fragment key={entry.id}>
              {entry.rank > 10 && <tr className="olympus-score-gap" aria-hidden="true"><td colSpan={classic ? 3 : 5}>···</td></tr>}
              <tr className={[
                medal ? `olympus-score-${medal.toLowerCase()}` : "",
                entry.isYou ? "olympus-score-you" : "",
              ].filter(Boolean).join(" ")}>
                <td>
                  <span className="olympus-score-rank">
                    {medal && (
                      <svg className="olympus-score-medal" viewBox="0 0 16 20" role="img" aria-label={`${medal} medal`}>
                        <path d="M2 1h4l2 5 2-5h4l-4 8H6z" fill="currentColor" opacity=".65" />
                        <path d="M5 7h6v2h2v7h-2v2H5v-2H3V9h2z" fill="currentColor" />
                        <path d="M6 10h4v5H6z" fill="#000" opacity=".3" />
                      </svg>
                    )}
                    {String(entry.rank).padStart(2, "0")}
                  </span>
                </td>
                <td className="olympus-score-name" title={entry.name}>
                  <span className="olympus-score-player">
                    <span className="olympus-score-player-text">{entry.name}</span>
                    {entry.isYou && <span className="olympus-score-marker">YOU</span>}
                  </span>
                  {"statues" in entry && <span className={styles.shortDetail}>
                    {elapsedTime(entry.durationMs)} · {entry.statues} {entry.statues === 1 ? "statue" : "statues"}
                  </span>}
                </td>
                {"statues" in entry && <>
                  <td className={styles.detail}>{entry.statues.toLocaleString("en")}</td>
                  <td className={styles.detail}>{elapsedTime(entry.durationMs)}</td>
                </>}
                <td className={styles.score}>{entry.score.toLocaleString("en")}</td>
              </tr>
            </Fragment>); })}</tbody>
          </table>
        </div>
      )}
      {!classic && !!entries?.length && <p className={styles.note}>
        Top 10 · Ties go to more statues, then longer survival, then the earlier finish.
      </p>}
    </section>
  );
}
