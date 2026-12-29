"use client";

import { useEffect, useId, useRef } from "react";
import { mountTehTarik } from "@/lib/games/teh-tarik/engine";
import styles from "./tehTarik.module.css";

function Glass() {
  return <>
    <path fill="#fff" d="M12 6h3v1h-3zM14 7h1v4h-1zM12 11h3v1h-3z" />
    <path fill="#fff" d="M3 4h1v10H3zM11 4h1v10h-1zM4 14h7v1H4z" />
    <path fill="#c8763a" d="M4 6h7v8H4z" /><path fill="#8a4a1c" d="M9 6h2v8H9z" /><path fill="#f0b070" d="M5 7h1v5H5z" />
    <path fill="#ffe9c8" d="M4 3h7v3H4zM5 2h3v1H5zM8 1h2v2H8z" /><path fill="#e0b27c" d="M4 6h2v1H4zM8 6h2v1H8z" />
  </>;
}

function Spilt() {
  return <>
    <path fill="#808080" d="M2 8h9v1H2zM2 13h9v1H2zM11 8h1v6h-1zM5 5h1v3H5zM9 5h1v3H9zM5 5h5v1H5z" />
    <path fill="#c8763a" d="M2 11h6v2H2zM0 14h12v1H0zM0 13h2v1H0z" />
  </>;
}

const SCENE = "A mamak stall at night. Two hands pull teh tarik between steel mugs while a marble statue "
  + "on a red plastic chair waits for his tea. Oyen, an orange cat, watches the mug.";

/** The markup never changes after the first render. The engine finds its parts by `data-part` and runs the rest. */
export default function TehTarikGame() {
  const root = useRef<HTMLElement>(null);
  const verdict = useId();
  useEffect(() => mountTehTarik(root.current!), []);

  return <main ref={root} className={styles.root}>
    <header className={styles.bar}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><Glass /></svg>
      <h1>tehtarik.exe</h1>
      {/* A full page load, like the other games, so the desktop starts fresh. */}
      <a data-part="back" className={`${styles.button} ${styles.back}`} href="/games">Back to Games</a>
      <button data-part="mute" className={`${styles.button} ${styles.mute}`} type="button" aria-label="Mute" aria-pressed="false">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 6h3v4H2zM5 5h1v6H5zM6 4h1v8H6zM7 3h1v10H7z" />
          <path className={styles.on} d="M10 6h1v4h-1zM12 4h1v8h-1z" />
          <path className={styles.off} fill="#c01818"
            d="M10 5h1v1h-1zM11 6h1v1h-1zM12 7h1v2h-1zM13 6h1v1h-1zM14 5h1v1h-1zM11 9h1v1h-1zM10 10h1v1h-1zM13 9h1v1h-1zM14 10h1v1h-1z" />
        </svg>
      </button>
    </header>
    <div className={styles.hud}>
      <span data-part="score" className={`${styles.field} ${styles.score}`} aria-label="Score">0</span>
      <span data-part="cups" className={styles.cups} role="img" aria-label="3 spills left">
        {[1, 2, 3].map((n) => <svg key={n} width="28" height="30" viewBox="2 0 14 15">
          <g className={styles.full}><Glass /></g>
          <g className={styles.spilt}><Spilt /></g>
        </svg>)}
      </span>
      <span data-part="time" className={`${styles.field} ${styles.time}`} role="img" aria-label="Time left"><i /></span>
    </div>
    <div data-part="stage" className={styles.stage}>
      <canvas data-part="sky" className={styles.sky} aria-hidden="true" />
      <canvas data-part="game" role="img" aria-label={SCENE} />
      <div data-part="bubble" className={styles.bubble} aria-live="polite" />
      <p data-part="hint" className={styles.hint}>Hold to pull. Let go before it spills.</p>
      <section data-part="end" className={styles.end} role="dialog" aria-labelledby={verdict} hidden>
        <div className={styles.bar}><h2>Siap, boss</h2></div>
        <div className={styles.body}>
          <p data-part="verdict" id={verdict} className={styles.verdict} />
          <dl>
            <dt>Score</dt><dd data-part="final" className={styles.big} />
            <dt>Best</dt><dd data-part="best" className={styles.best} />
            <dt>Longest pull</dt><dd data-part="longest" />
          </dl>
          <div data-part="feet" className={styles.feet} aria-hidden="true" />
          <button data-part="again" className={`${styles.button} ${styles.again}`} type="button">Again</button>
        </div>
      </section>
    </div>
    {/* One slipper for the engine to copy: pulls are measured in selipar. */}
    <div hidden>
      <svg data-part="slipper" width="11" height="21" viewBox="0 0 11 21">
        <path fill="#1b4fa8" d="M2 0h6v1H2zM1 1h9v1H1zM0 2h11v7H0zM1 9h9v3H1zM2 12h7v1H2zM1 13h9v6H1zM2 19h7v1H2zM3 20h5v1H3z" />
        <path fill="#f4f6fb" d="M2 2h7v6H2zM3 8h5v11H3z" />
        <path fill="#1b4fa8" d="M5 3h1v2H5zM4 4h1v2H4zM6 4h1v2H6zM3 6h1v2H3zM7 6h1v2H7zM2 8h1v2H2zM8 8h1v2H8z" />
      </svg>
    </div>
  </main>;
}
