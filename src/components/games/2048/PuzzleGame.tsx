"use client";

import { useEffect, useRef, useState } from "react";
import type { Direction, Engine, GameStatus, MoveResult, Snapshot } from "@/lib/games/2048/generated/engine";
import { openRun, randomSeed, saveRun } from "@/lib/games/2048/storage";
import { PuzzleSound } from "@/lib/games/2048/sound";
import { presentTiles, type Tile } from "./tiles";
import Board, { type Heading } from "./Board";
import OyenAtBoard from "./OyenAtBoard";
import styles from "./puzzle.module.css";

type View = { snapshot: Snapshot; status: GameStatus; best: number; turn?: MoveResult; heading?: Heading; tiles: Tile[] };
type Session = { engine: Engine; directions: typeof Direction; best: number };
type Prompt = "restart" | "won" | "gameOver";

function GamePrompt({ kind, score, cancel, restart, resume, animate }: {
  animate: boolean;
  kind: Prompt; score: number; cancel: () => void; restart: () => void; resume: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const title = { restart: "Start a new game?", won: "You reached 2048!", gameOver: "Game over" }[kind];
  return <dialog ref={ref} className={`win-window bevel-out ${styles.dialog}`} aria-labelledby="prompt-title" data-arrival={animate ? kind : undefined}
    onCancel={e => { e.preventDefault(); if (kind === "restart") cancel(); }}>
    <div className="win-titlebar">2048.exe</div>
    <div className={styles.dialogBody}>
      <h2 id="prompt-title">{title}</h2>
      <p>{kind === "restart" ? "Your current board will be replaced. Your best score carries over."
        : kind === "won" ? "Keep playing to build an even larger tile."
        : `No moves left. Final score: ${score.toLocaleString()}.`}</p>
      <div className={styles.actions}>
        {kind === "restart" && <button className={styles.button} onClick={cancel}>Cancel</button>}
        {kind === "won" && <button className={styles.button} onClick={resume}>Keep playing</button>}
        <button className={styles.button} onClick={restart}>New Game</button>
        {kind !== "restart" && <a href="/games">Back to Games</a>}
      </div>
    </div>
  </dialog>;
}

export default function PuzzleGame() {
  const session = useRef<Session | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>();
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const sound = useRef<PuzzleSound | null>(null);
  const [muted, setMuted] = useState(false);

  function publish(current: Session, turn?: MoveResult, heading?: Heading) {
    const snapshot = current.engine.snapshot();
    const { best, saved } = saveRun(snapshot, current.best);
    current.best = best;
    if (!saved) setNotice("Storage unavailable. Progress lasts for this visit.");
    const status = current.engine.status;
    setView(previous => ({ snapshot, status, best, turn, heading, tiles: presentTiles(snapshot, turn, previous?.tiles) }));
  }
  useEffect(() => {
    let disposed = false;
    function onVisibilityChange() {
      if (document.hidden) sound.current?.close();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    async function load() {
      try {
        const bindings = await import("@/lib/games/2048/generated/engine");
        if (disposed) return;
        await bindings.default({ module_or_path: "/wasm/2048/v2/engine_bg.wasm" });
        if (disposed) return;
        const { engine, notice } = openRun(bindings.Engine);
        const current = { engine, directions: bindings.Direction, best: 0 };
        session.current = current;
        sound.current = new PuzzleSound();
        setMuted(sound.current.muted);
        setNotice(notice);
        publish(current);
        if (document.activeElement === document.body) board.current?.focus({ preventScroll: true });
      } catch {
        if (!disposed) setFailed(true);
      }
    }
    void load();
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      session.current?.engine.free();
      session.current = null;
      sound.current?.close();
      sound.current = null;
    };
  }, []);

  const prompt = confirm ? "restart" : view?.status === "playing" ? undefined : view?.status;
  function move(heading: Heading) {
    const current = session.current;
    if (!current || prompt || failed || current.engine.status !== "playing") return;
    sound.current?.unlock();
    try {
      const turn = current.engine.step(current.directions[heading]);
      if (turn.changed) {
        // Queue the attack before synchronous storage, which can stall on phones.
        try { sound.current?.play(turn, turn.status); } catch { /* Audio is optional. */ }
        publish(current, turn, heading);
      }
    } catch {
      setNotice("This move could not be completed. Try another direction or start a new game.");
    }
  }
  function focusBoard() { requestAnimationFrame(() => board.current?.focus({ preventScroll: true })); }
  function restart() {
    const current = session.current;
    if (!current) return;
    current.engine.restart(randomSeed());
    sound.current?.close();
    setNotice("");
    setConfirm(false);
    publish(current);
    focusBoard();
  }
  function resume() {
    const current = session.current;
    if (current?.engine.acknowledgeWin()) {
      publish(current);
      if (current.engine.status === "gameOver") {
        sound.current?.unlock();
        sound.current?.play({ merges: [] }, "gameOver");
      }
    }
    focusBoard();
  }
  const snapshot = view?.snapshot;
  return <main className={styles.desktop}>
    <section className={`win-window bevel-out ${styles.window}`} aria-labelledby="game-title">
      <div className={`win-titlebar ${styles.titlebar}`}>
        <span className={styles.icon} aria-hidden="true" /> 2048.exe
      </div>
      <div className={styles.workspace}>
        <div className={styles.header}>
          <h1 id="game-title">2048</h1>
          <div className={styles.oyenSlot}>
            <OyenAtBoard turn={view?.turn} status={view?.status} heading={view?.heading} />
          </div>
          <dl className={styles.scores}>
            <div><dt>Score</dt><dd>{(snapshot?.score ?? 0).toLocaleString()}
              {!!view?.turn?.scoreDelta && <span key={snapshot?.moves} className={styles.delta} aria-hidden="true">+{view.turn.scoreDelta}</span>}
            </dd></div>
            <div><dt>Best</dt><dd>{(view?.best ?? 0).toLocaleString()}</dd></div>
          </dl>
        </div>
        <div className={styles.toolbar}>
          <p>Merge equal tiles to reach <strong>2048.</strong></p>
          <button type="button" disabled={!view} className={styles.button} onClick={() => setConfirm(true)}>New Game</button>
        </div>
        <Board boardRef={board} snapshot={snapshot} tiles={view?.tiles ?? []} onMove={move} unlock={() => sound.current?.unlock()} />
        <p id="puzzle-controls" className={styles.controls}>
          <span className={styles.keyboardHint}><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> or <kbd>WASD</kbd> to move</span>
          <span className={styles.touchHint}>Swipe the board to move</span>
        </p>
        {(notice || !view) && <p role="status" className={styles.notice}>{failed
          ? <>Could not load the game. <a href="/games/2048">Retry</a></> : notice || "Opening game…"}</p>}
      </div>
      <footer className={styles.footer}>
        <a href="/games"><span aria-hidden="true">← </span>Back to Games</a>
        <button type="button" className={styles.sound} disabled={!view} aria-label="Mute sound" aria-pressed={muted}
          onClick={() => { if (sound.current) setMuted(sound.current.toggle()); focusBoard(); }}>
          Sound {muted ? "off" : "on"}
        </button>
        <span>{(snapshot?.moves ?? 0).toLocaleString()} moves</span>
      </footer>
    </section>
    {prompt && <GamePrompt key={prompt} kind={prompt} animate={!!view?.turn && prompt !== "restart"} score={snapshot?.score ?? 0}
      cancel={() => { setConfirm(false); focusBoard(); }} resume={resume}
      restart={prompt === "won" ? () => setConfirm(true) : restart} />}
  </main>;
}
