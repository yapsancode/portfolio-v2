"use client";

import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import mountSmash from "@/lib/games/smash/engine";
import styles from "./smash.module.css";

/** The page around the game. The engine draws everything else on the canvas, the smash.exe window included. */
export default function SmashGame() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLAnchorElement>(null);
  const mute = useRef<HTMLButtonElement>(null);
  const live = useRef<HTMLDivElement>(null);
  preload("/images/greek-male-sculpture.png", { as: "image" });

  useEffect(() => mountSmash({
    canvas: canvas.current!, back: back.current!, mute: mute.current!, live: live.current!,
  }), []);

  return <main className={styles.desktop}>
    <h1 className={styles.hidden}>Smash the Desktop</h1>
    <div className={styles.screen}>
      <canvas ref={canvas} className={styles.canvas} tabIndex={0} role="img"
        aria-label="Smash the Desktop. Break everything in 30 seconds. Click, tap, or use the arrow keys and Space." />
      <a ref={back} href="/games" className={`${styles.button} ${styles.back}`}>
        <svg viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges" aria-hidden="true">
          <path d="M7 3h1v10H7zM6 4h1v8H6zM5 5h1v6H5zM4 6h1v4H4zM3 7h1v2H3zM8 7h5v2H8z" />
        </svg>
        <span>Back to Games</span>
      </a>
      <button ref={mute} type="button" className={`${styles.button} ${styles.mute}`} aria-label="Mute" aria-pressed="false">
        <svg viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges" aria-hidden="true">
          <path d="M2 6h3v4H2zM5 5h1v6H5zM6 4h1v8H6zM7 3h1v10H7z" />
          <path className={styles.on} d="M10 6h1v4h-1zM12 4h1v8h-1z" />
          <path className={styles.off} fill="#c02020" d="M10 6h1v1h-1zM11 7h1v2h-1zM12 6h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1z" />
        </svg>
      </button>
      <div ref={live} className={styles.hidden} aria-live="polite" />
    </div>
  </main>;
}
