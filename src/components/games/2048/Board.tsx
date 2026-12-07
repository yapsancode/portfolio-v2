import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from "react";
import { useRef } from "react";
import type { Direction, MoveResult, Snapshot } from "@/lib/games/2048/generated/engine";
import styles from "./puzzle.module.css";

export type Heading = keyof typeof Direction;
const keys: Record<string, Heading | undefined> = {
  ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down",
  a: "Left", d: "Right", w: "Up", s: "Down",
};
const empty = Array<number>(16).fill(0);

export default function Board({ boardRef, snapshot, turn, onMove }: {
  boardRef: RefObject<HTMLDivElement | null>;
  snapshot?: Snapshot;
  turn?: MoveResult;
  onMove: (heading: Heading) => void;
}) {
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);

  function keyDown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isDefaultPrevented()) return;
    const heading = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (heading) {
      e.preventDefault();
      onMove(heading);
    }
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) { gesture.current = null; return; }
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function finish(e: PointerEvent) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || start.id !== e.pointerId) return;
    const x = e.clientX - start.x, y = e.clientY - start.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < 18) return;
    onMove(Math.abs(x) > Math.abs(y) ? (x < 0 ? "Left" : "Right") : (y < 0 ? "Up" : "Down"));
  }

  return (
    <div ref={boardRef} className={styles.board} role="group" aria-label="2048 board"
      aria-describedby="puzzle-controls" tabIndex={0} onKeyDown={keyDown}
      onPointerDown={start} onPointerUp={finish} onPointerCancel={() => { gesture.current = null; }}
      onLostPointerCapture={() => { gesture.current = null; }}>
      {(snapshot?.board ?? empty).map((value, i) => {
        const from = turn?.slides.find(slide => slide.to === i)?.from;
        const merged = turn?.merges.some(merge => merge.to === i);
        const animation = turn?.spawn?.at === i ? styles.spawn : merged ? styles.merge : from !== undefined ? styles.slide : "";
        const motion: CSSProperties & Record<`--${string}`, number> = { "--digits": String(value).length };
        if (from !== undefined) {
          motion["--dx"] = from % 4 - i % 4;
          motion["--dy"] = (from >> 2) - (i >> 2);
        }
        return (
          <div key={i} className={styles.cell}>
            <span className="sr-only">Row {(i >> 2) + 1}, column {i % 4 + 1}, {value || "empty"}. </span>
            {value > 0 && <span key={`${snapshot?.seed}-${snapshot?.moves}`} aria-hidden="true"
              className={`${styles.tile} ${animation}`} data-value={value}
              style={motion}>{value}</span>}
          </div>
        );
      })}
    </div>
  );
}
