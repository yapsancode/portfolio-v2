import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from "react";
import { useRef } from "react";
import type { Direction, Snapshot } from "@/lib/games/2048/generated/engine";
import type { Tile } from "./tiles";
import styles from "./puzzle.module.css";

export type Heading = keyof typeof Direction;
const keys: Record<string, Heading | undefined> = {
  ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down",
  a: "Left", d: "Right", w: "Up", s: "Down",
};
const empty = Array<number>(16).fill(0);

export default function Board({ boardRef, snapshot, tiles, onMove, unlock }: {
  boardRef: RefObject<HTMLDivElement | null>;
  snapshot?: Snapshot;
  tiles: Tile[];
  unlock: () => void;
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
    if (!e.isPrimary || e.button !== 0) return;
    unlock();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function swipe(e: PointerEvent) {
    const start = gesture.current;
    if (!start || start.id !== e.pointerId) return;
    const x = e.clientX - start.x, y = e.clientY - start.y;
    const major = Math.max(Math.abs(x), Math.abs(y));
    if (major < 14 || (major < 28 && major < 1.2 * Math.min(Math.abs(x), Math.abs(y)))) return;
    gesture.current = null;
    onMove(Math.abs(x) > Math.abs(y) ? (x < 0 ? "Left" : "Right") : (y < 0 ? "Up" : "Down"));
  }
  function cancel(e: PointerEvent) {
    if (gesture.current?.id === e.pointerId) gesture.current = null;
  }

  return (
    <div ref={boardRef} className={styles.board} role="group" aria-label="2048 board"
      aria-describedby="puzzle-controls" tabIndex={0} onKeyDown={keyDown}
      onPointerDown={start} onPointerMove={swipe}
      onPointerUp={e => { if (e.isPrimary) unlock(); swipe(e); cancel(e); }}
      onPointerCancel={cancel} onLostPointerCapture={cancel}>
      {(snapshot?.board ?? empty).map((value, i) => <div key={i} className={styles.cell}>
        <span className="sr-only">Row {(i >> 2) + 1}, column {i % 4 + 1}, {value || "empty"}. </span>
      </div>)}
      <div key={snapshot?.seed} aria-hidden="true" className={styles.tiles}>
        {tiles.map(({ id, at, value, effect }) => <div key={id} className={styles.position}
          style={{ "--x": at % 4, "--y": at >> 2, "--digits": String(value).length } as CSSProperties}>
          <span className={styles.tile} data-value={value} data-effect={effect}>{value}</span>
        </div>)}
      </div>
    </div>
  );
}
