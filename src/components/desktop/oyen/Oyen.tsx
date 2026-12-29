"use client";

import { useEffect, useRef } from "react";
import { drawOyen, oyenFrame } from "@/lib/oyen/sprites";
import { TASKBAR_HEIGHT } from "../Taskbar";
import { createOyen, type Bit, type Box, type Hand, type World } from "./roam";
import styles from "./Oyen.module.css";

type Props = {
  /** Buddy has landed and can reach him. */
  buddy: boolean;
  /** Where Buddy's hand goes while Oyen sits beside him. */
  onHand: (hand: Hand | null) => void;
};

/** Everything here is for reading or pressing, so he only watches while the pointer is on it. */
const BUSY = ".win-window, .taskbar, .start-menu, .boot-screen, .shutdown-screen, [data-buddy-balloon]";
// Room around him for hearts, dust and the "!", in drawn pixels.
const SIDE = 60, ABOVE = 62, BELOW = 6;

const GLYPHS = {
  heart: [".kk.kk.", "kkkkkkk", "kkkkkkk", ".kkkkk.", "..kkk..", "...k..."],
  z: ["kkkk", "..k.", ".k..", "kkkk"],
  bang: ["kk", "kk", "kk", "kk", "..", "kk"],
};

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { l: r.left, t: r.top, r: r.right, b: r.bottom };
};

function measure(ready: boolean, calm: boolean): World {
  const width = window.innerWidth;
  // On iPhones the taskbar sits above the home bar, so ask it where it is.
  const taskbar = document.querySelector(".taskbar");
  const ground = taskbar ? boxOf(taskbar).t : window.innerHeight - TASKBAR_HEIGHT;
  // Buddy's own sizes, from Buddy.module.css. He may not have arrived yet.
  const small = window.matchMedia("(max-width: 640px), (max-height: 550px)").matches;
  const pixel = small ? 2 : 3, right = small ? 26 : width * 0.04;
  const actor = document.querySelector("[data-buddy]");
  const place = actor && ready ? boxOf(actor) : null;
  // While he talks on a tall phone, Buddy stands up on the statue's shoulder.
  const standing = !!place && Math.abs(place.b - ground) < 4;
  const left = standing ? place.l : width - right - 32 * pixel;
  // Two thirds of Buddy's size, on whole screen pixels so he stays sharp.
  const ratio = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.round(((pixel * 2) / 3) * ratio)) / ratio;
  return {
    width, ground, scale, calm,
    home: { x: Math.round(left - 1.5 * pixel), y: ground },
    buddy: standing,
    buddyBox: standing ? { l: left + 6 * pixel, t: place.t, r: place.r, b: place.b } : null,
    windows: [...document.querySelectorAll(".win-window, [data-buddy-balloon]")].map(boxOf).filter((b) => b.r > b.l),
    icons: [...document.querySelectorAll("[data-icon-id]")].map(boxOf),
  };
}

function glyph(g: CanvasRenderingContext2D, name: keyof typeof GLYPHS, x: number, y: number, size: number, colour: string) {
  const cells: [number, number][] = [];
  GLYPHS[name].forEach((row, j) => [...row].forEach((c, i) => { if (c === "k") cells.push([x + i * size, y + j * size]); }));
  g.fillStyle = "#000";
  for (const [a, b] of cells) g.fillRect(a - size, b - size, size * 3, size * 3);
  g.fillStyle = colour;
  for (const [a, b] of cells) g.fillRect(a, b, size, size);
}

/** Buddy's cat. Decoration only: he is hidden from screen readers and never takes a click. */
export default function Oyen({ buddy, onHand }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ready = useRef(buddy);

  useEffect(() => { ready.current = buddy; }, [buddy]);

  useEffect(() => {
    const cvs = canvas.current!, say = bubble.current!, laser = dot.current!;
    const g = cvs.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let world = measure(ready.current, calm.matches);
    const cat = createOyen(world);
    let ratio = 0, px = 0, last = 0, measured = 0, frame = 0, hand: Hand | null = null, drawn = "";
    let press: { id: number; x: number; y: number } | null = null;

    function look() {
      world = measure(ready.current, calm.matches);
      cat.resize(world);
      ratio = window.devicePixelRatio || 1;
      const size = Math.round(world.scale * ratio);
      if (size !== px) {
        px = size;
        cvs.width = SIDE * 2 * px; cvs.height = (ABOVE + BELOW) * px;
        drawn = "";
      }
      // Browser zoom can change the ratio without changing the size in whole pixels.
      cvs.style.width = `${cvs.width / ratio}px`; cvs.style.height = `${cvs.height / ratio}px`;
    }

    function paint() {
      const v = cat.view(), snap = (n: number) => Math.round(n * ratio) / ratio;
      const x = snap(v.x), y = snap(v.y);
      cvs.style.transform = `translate3d(${x - (SIDE * px) / ratio}px, ${y - (ABOVE * px) / ratio}px, 0)`;
      const key = [v.name, v.f, v.dir, v.gx, v.gy, v.flip, Math.round(v.z), v.startled !== null].join();
      if (v.bits.length || key !== drawn) {
        drawn = v.bits.length ? "" : key;
        const put = (b: { x: number; y: number }) => [Math.round((b.x - v.x) * ratio) + SIDE * px, Math.round((b.y - v.y) * ratio) + ABOVE * px];
        g.clearRect(0, 0, cvs.width, cvs.height);
        g.fillStyle = "#cfd2e0";
        const fade = (b: Bit, speed: number) => { g.globalAlpha = Math.min(1, (1 - b.t / b.life) * speed); };
        for (const b of v.bits) if (b.kind === "dust") {
          const [a, c] = put(b), size = b.t < b.life / 2 ? px * 2 : px;
          fade(b, 1); g.fillRect(a, c, size, size);
        }
        g.globalAlpha = 1;
        drawOyen(g, oyenFrame(v.name, v.f, v.dir, v.gx, v.gy), SIDE * px, ABOVE * px - Math.round(v.z * ratio), px, v.flip);
        if (v.startled !== null) glyph(g, "bang", (SIDE - 1) * px, (ABOVE - 39) * px, px, "#ffe14d");
        for (const b of v.bits) if (b.kind !== "dust") {
          const [a, c] = put(b);
          fade(b, 3); glyph(g, b.kind, a - 3 * px, c, px, b.kind === "heart" ? "#ff5a6e" : "#fff");
        }
        g.globalAlpha = 1;
      }
      if (say.textContent !== v.say) say.textContent = v.say;
      if (v.say) {
        // Beside Buddy, his words go to the left so they don't cover Buddy's face.
        const w = say.offsetWidth, beside = !!world.buddyBox && Math.abs(x - world.home.x) < 12 * world.scale;
        const left = beside ? x - w + 8 * world.scale : x - w / 2;
        say.style.transform = `translate(${Math.round(Math.max(6, Math.min(left, world.width - w - 6)))}px, ${Math.round(Math.max(6, y - 32 * world.scale - 30))}px)`;
      }
      if (!cat.hunting) laser.hidden = true;
      if (v.hand !== hand) { hand = v.hand; onHand(hand); }
    }

    function loop(time: number) {
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      // Windows, icons and Buddy can all move, so look around a few times a second.
      if (time - measured > 250) { measured = time; look(); }
      cat.step(dt);
      paint();
      frame = requestAnimationFrame(loop);
    }

    const events = new AbortController(), listen = { signal: events.signal, passive: true };
    const at = (e: Event) => (e.target instanceof Element ? e.target : null);
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") {
        if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press = null;
        return;
      }
      const target = at(e);
      if (!target || target.closest(BUSY) || e.buttons) return cat.ignore(e.clientX, e.clientY);
      const control = target.closest("a, button");
      // The statue is one big hidden button. He may sit in front of it.
      cat.point(e.clientX, e.clientY, control?.matches("[data-icon-id], [data-buddy]") ? boxOf(control) : null);
    }, listen);
    document.documentElement.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "touch") cat.ignore(); // lifting a finger is not leaving
    }, listen);
    // On a phone, he comes to wherever the wallpaper is tapped.
    window.addEventListener("pointerdown", (e) => {
      press = e.pointerType === "touch" && e.isPrimary && !at(e)?.closest(BUSY) && !at(e)?.closest("[data-icon-id], [data-buddy]")
        ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    }, listen);
    window.addEventListener("pointerup", (e) => {
      if (press?.id !== e.pointerId) return;
      press = null;
      if (cat.touches(e.clientX, e.clientY) || calm.matches) return;
      look();
      cat.point(e.clientX, e.clientY, null, true);
      laser.style.transform = `translate(${e.clientX}px, ${Math.min(e.clientY, world.ground)}px)`;
      laser.hidden = false;
      // Give him a moment to notice before the dot can disappear.
      cat.step(0.001);
    }, listen);
    window.addEventListener("click", (e) => {
      const target = at(e);
      if (!target || target.closest(BUSY) || !cat.touches(e.clientX, e.clientY)) return;
      // Icons and Buddy win over the cat, except where only Buddy's arm reaches over him.
      const arm = target.closest("[data-buddy]") && world.buddyBox && e.clientX < world.buddyBox.l;
      if (target.closest("[data-icon-id], [data-buddy]") && !arm) return;
      e.stopPropagation(); // don't also knock on the statue behind him
      cat.pet();
    }, { ...listen, capture: true });

    look();
    frame = requestAnimationFrame((time) => { last = time; loop(time); });
    return () => {
      cancelAnimationFrame(frame);
      events.abort();
      if (hand) onHand(null);
    };
  }, [onHand]);

  return (
    <div aria-hidden="true" data-oyen>
      <canvas ref={canvas} className={styles.oyen} />
      <div ref={bubble} className={styles.bubble} lang="ms" />
      <div ref={dot} className={styles.dot} hidden />
    </div>
  );
}
