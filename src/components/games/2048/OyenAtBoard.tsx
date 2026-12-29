import { useEffect, useRef } from "react";
import type { GameStatus, MoveResult } from "@/lib/games/2048/generated/engine";
import { OYEN, oyenFrame, type OyenPose } from "@/lib/oyen/sprites";
import type { Heading } from "./Board";
import styles from "./puzzle.module.css";

type Mood = { pose: OyenPose; until: number };
const POSE_MS = 180;

/**
 * Oyen sits beside the game and follows it. He looks where the tiles went, is
 * pleased by a big merge and falls asleep when nothing happens. Decoration only.
 */
export default function OyenAtBoard({ turn, status, heading }: { turn?: MoveResult; status?: GameStatus; heading?: Heading }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const seen = useRef({ heading, mood: { pose: "sit", until: 0 } as Mood, moved: 0, over: false });

  useEffect(() => {
    const now = performance.now(), me = seen.current, biggest = Math.max(0, ...(turn?.merges ?? []).map((m) => m.value));
    me.heading = heading;
    me.moved = now;
    me.over = status === "gameOver";
    if (status === "won") me.mood = { pose: "love", until: now + 6000 };
    else if (me.over) me.mood = { pose: "huff", until: now + 1600 };
    else if (biggest >= 128) me.mood = { pose: "love", until: now + 1500 };
    else if (biggest >= 32) me.mood = { pose: "proud", until: now + 1100 };
    else if (turn) me.mood = { pose: "notice", until: now + 420 };
  }, [turn, status, heading]);

  useEffect(() => {
    const g = canvas.current!.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    // On phones he sits above the board, otherwise at its right side.
    const above = window.matchMedia("(max-width: 659px)");
    let drawn: HTMLCanvasElement | undefined, tick = 0;
    seen.current.moved = performance.now();

    function draw() {
      const now = performance.now(), me = seen.current, quiet = now - me.moved, still = calm.matches;
      const beat = still ? 0 : tick++;
      let pose: OyenPose = "sit";
      if (now < me.mood.until) pose = me.mood.pose;
      else if (me.over || quiet > 26_000) pose = "sleep";
      else if (!still && quiet > 24_500) pose = "yawn";
      else if (!still && quiet > 9_000 && quiet < 11_200) pose = "wash";
      else if (!still && beat % 19 === 0) pose = "blink";
      const side = me.heading === "Left" ? -1 : me.heading === "Right" ? 1 : 0, up = me.heading === "Up";
      const [x, y] = above.matches ? [side, up ? 0 : 1] : [side === 1 ? 0 : -1, up ? -1 : me.heading === "Down" ? 1 : 0];
      // His tail rests now and then. A sleeping cat breathes slowly.
      const f = pose === "sleep" ? beat >> 3 : pose === "yawn" ? 1 : pose === "sit" && beat % 40 > 14 ? 0 : beat;
      const frame = oyenFrame(pose, f, "S", x, y);
      if (frame === drawn) return;
      drawn = frame;
      g.clearRect(0, 0, OYEN.width, OYEN.height);
      g.drawImage(frame, 0, 0);
    }
    draw();
    const timer = window.setInterval(draw, POSE_MS);
    return () => window.clearInterval(timer);
  }, []);

  return <canvas ref={canvas} width={OYEN.width} height={OYEN.height} className={styles.oyen} aria-hidden="true" data-oyen />;
}
