"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { site, windowDefaults } from "@/config/site";
import type { DesktopIconId, WindowId } from "@/config/site";
import { TASKBAR_HEIGHT } from "@/components/desktop/Taskbar";
import { drawLaunch, drawWorld, type StatueArt } from "./draw";
import { prepareStatueArt } from "./statue-art";
import { useMusic } from "@/components/desktop/music";
import { isSoundMuted, playSound, setSoundVolume, suspendSound, toggleSound, unlockSound } from "./sound";
import { elapsedTime, type Flight } from "@/lib/games/olympus/arcade";
import { loadProfile, recordRun, skinFor, type RunStats } from "@/lib/games/olympus/profile";
import { EndScreen, UpgradeDraft, trapMenuFocus, type Destination, type Ending } from "./FlightPanels";
import { catalogue } from "./survival";
import { createDialogue, type DialogueEvent } from "./dialogue";
import TouchJoystick from "./TouchJoystick";
import FullscreenHelp from "./FullscreenHelp";
import PaperPlaneSvg from "./PaperPlaneSvg";
import { isPhoneTouchDevice, type StickVector } from "./touch-controls";
import { enterGameFullscreen } from "./fullscreen";
import { LESSON_DONE, nextLessonStep } from "./flight-school";
import { levelInfo, type Progress } from "@/lib/games/olympus/levels";
import { attemptBlocker, beginSurvivalAttempt, finishSurvivalAttempt, type RankedAttempt } from "@/lib/games/olympus/client";
import {
  choosePerk,
  createStatue,
  createWorld,
  resize,
  setTargets,
  step,
  TUNING,
  type GameEvent,
  type Input,
  type Perk,
  type PerkId,
  type Phase,
  type Rect,
  type TargetRect,
  type World,
} from "./olympus";

const copy = site.olympus;
const COLS = 16;
const ROWS = 18;
const DT = 1 / 60;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** Game time skipped on a kill, so it lands with a small "thud". */
const KILL_PAUSE_MS = 45;

export type OlympusGameProps = {
  /** Touch rules for this fight, decided once when it starts. */
  touchDevice: boolean;
  /** Open windows, so the game knows which one is on top. */
  windows: { id: WindowId; zIndex: number; minimized: boolean }[];
  onIconDestroyed: (id: DesktopIconId) => void;
  onWindowCrashed: (id: WindowId) => void;
  onStatueAwake: () => void;
  onRestore: () => void;
  progress: Progress;
  flight: Flight;
  onEnd: (destination: Destination) => void;
};

type Hud = {
  score: number; lives: number; anger: number; statue: number; phase: Phase;
  seconds: number; marble: number; defeated: number; power: number; shields: number;
  combo: number; multiplier: number; eclipse: boolean;
};
type FlightControls = {
  pause: (value: boolean) => void;
  finish: () => void;
  choose: (id: PerkId) => void;
  retry: () => void;
};

function readHud(world: World): Hud {
  const run = world.survival!;
  return {
    score: world.score, lives: world.lives, anger: Math.round(world.anger),
    statue: world.statue.hp / world.statue.maxHp, phase: world.phase,
    seconds: Math.floor(world.time), marble: run.marble, defeated: run.defeated, power: world.level,
    shields: run.shields, combo: run.combo, multiplier: run.multiplier, eclipse: run.eclipse,
  };
}
type Crash = { key: number; name: string; x: number; y: number };
type Control = "left" | "right" | "thrust" | "fire";

const KEYS: Record<string, Control> = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
  ArrowUp: "thrust",
  w: "thrust",
  W: "thrust",
  " ": "fire",
};

const NO_INPUT: Input = { left: false, right: false, thrust: false, fire: false };

function lessonTip(step: number, touch: boolean): string {
  const tip = copy.flightSchool.steps[step];
  return typeof tip === "string" ? tip : tip[touch ? 1 : 0];
}

/* ------------------------------------------------------------------ */
/* Reading the desktop                                                 */
/* ------------------------------------------------------------------ */

function worldSize(touch: boolean) {
  return { w: window.innerWidth, h: Math.max(100, window.innerHeight - (touch ? 0 : TASKBAR_HEIGHT)) };
}

/** Screen boxes of the joystick and FIRE button (none while they are hidden). */
function readControls(): Rect[] {
  return Array.from(document.querySelectorAll(".olympus-joystick, .olympus-touch-fire"), (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
}

function statueBox(touch: boolean): Rect {
  const el = document.querySelector<HTMLElement>("[data-statue]");
  const r = el?.getBoundingClientRect();
  if (r && r.width > 0) return { x: r.left, y: r.top, w: r.width, h: r.height };
  const { w, h } = worldSize(touch);
  return { x: w * 0.35, y: h * 0.45, w: w * 0.3, h: h * 0.55 };
}

/** Pin the wallpaper source so rotating a phone cannot change a running fight's crop. */
async function loadStatueImage(): Promise<HTMLImageElement | null> {
  const dom = document.querySelector<HTMLImageElement>("[data-statue] img");
  const original = new URL(site.wallpaperImage.src, document.baseURI).href;
  const sources = new Set([dom?.currentSrc || original, original]);
  for (const src of sources) {
    const image = await new Promise<HTMLImageElement | null>(resolve => {
      const candidate = new Image();
      candidate.onload = () => resolve(candidate);
      candidate.onerror = () => resolve(null);
      candidate.src = src;
    });
    if (image) return image;
  }
  return null;
}

function statueArt(image: HTMLImageElement, box: Rect): StatueArt {
  // Match the wallpaper's object-cover, bottom-centred positioning.
  const scale = Math.max(box.w / image.naturalWidth, box.h / image.naturalHeight);
  const sw = box.w / scale;
  const sh = box.h / scale;
  return prepareStatueArt(image, (image.naturalWidth - sw) / 2, image.naturalHeight - sh, sw, sh);
}

/** How much of each tile of the picture is statue (not empty background), 0 → 1. */
function tileCover(art: StatueArt): number[] {
  const solid: number[] = [];
  const k = 6;
  const canvas = document.createElement("canvas");
  canvas.width = COLS * k;
  canvas.height = ROWS * k;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    // No sampling context: approximate the collision mask.
    for (let row = 0; row < ROWS; row++)
      for (let col = 0; col < COLS; col++)
        solid.push(row > 2 && Math.abs((col + 0.5) / COLS - 0.5) < 0.12 + row / ROWS / 3 ? 1 : 0);
    return solid;
  }
  // Match the canvas body's fade so invisible bottom cells cannot absorb shots.
  if (art.faded) ctx.drawImage(art.faded, 0, 0, canvas.width, canvas.height);
  else ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      let alpha = 0;
      for (let y = 0; y < k; y++)
        for (let x = 0; x < k; x++) alpha += data[((row * k + y) * canvas.width + col * k + x) * 4 + 3];
      solid.push(alpha / (k * k) / 255);
    }
  }
  return solid;
}

function readTargets(windows: OlympusGameProps["windows"]): TargetRect[] {
  const targets: TargetRect[] = [];
  const open = windows.filter((w) => !w.minimized).sort((a, b) => b.zIndex - a.zIndex);
  for (const win of open) {
    const r = document.querySelector(`[data-window-id="${win.id}"]`)?.getBoundingClientRect();
    if (!r || r.width === 0) continue;
    targets.push({ kind: "window", id: win.id, x: r.left, y: r.top, w: r.width, h: r.height });
  }
  document.querySelectorAll<HTMLElement>("[data-icon-id]").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || getComputedStyle(el).visibility === "hidden") return;
    targets.push({ kind: "icon", id: el.dataset.iconId ?? "", x: r.left, y: r.top, w: r.width, h: r.height });
  });
  return targets;
}

/** Only phones need landscape. Uses the screen, not the window: an iPad in Split View is a tall window. */
function needsLandscape(touch: boolean) {
  return touch && Math.min(screen.width, screen.height) <= 600 && window.matchMedia("(orientation: portrait)").matches;
}

function fileName(id: WindowId) {
  return windowDefaults[id].title.split("\\").pop() ?? id;
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function ErrorGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="32" height="32" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="1" width="8" height="14" fill="#c00000" />
      <rect x="2" y="3" width="12" height="10" fill="#c00000" />
      <rect x="1" y="4" width="14" height="8" fill="#c00000" />
      <path d="M5 4h2v1h1v1h0V5h1V4h2v2h-1v1h-1v2h1v1h1v2H9v-1H8v-1H7v1H6v1H4v-2h1V9h1V7H5V6H4V4z" fill="#fff" />
    </svg>
  );
}

function TouchPad({
  onPress,
  onMove,
}: {
  onPress: (control: Control, down: boolean) => void;
  onMove: (value: StickVector) => void;
}) {
  const firePointer = useRef<number | null>(null);
  const releaseFire = (pointerId: number) => {
    if (firePointer.current !== pointerId) return;
    firePointer.current = null;
    onPress("fire", false);
  };
  const button = (control: Control, label: string, name: string, extra = "") => (
    <button
      type="button"
      aria-label={name}
      className={`olympus-touch-btn bevel-out ${extra}`}
      onPointerDown={(e) => {
        if (firePointer.current !== null) return;
        e.preventDefault();
        firePointer.current = e.pointerId;
        try {
          // Keep receiving this finger's "up" even if it slides off the button.
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // No live pointer (synthetic event): the press still counts.
        }
        onPress(control, true);
      }}
      onPointerUp={(e) => releaseFire(e.pointerId)}
      onPointerCancel={(e) => releaseFire(e.pointerId)}
      onLostPointerCapture={(e) => releaseFire(e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
  return (
    <>
      <div className="olympus-touch">
        <TouchJoystick onMove={onMove} />
        {button("fire", "FIRE", "Fire", "olympus-touch-fire")}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The game                                                            */
/* ------------------------------------------------------------------ */

export default function OlympusGame(props: OlympusGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const inputRef = useRef<Input>({ ...NO_INPUT });
  const pausedRef = useRef(false);
  const controls = useRef<FlightControls | null>(null);
  const [rotateRequired, setRotateRequired] = useState(() => needsLandscape(props.touchDevice));
  const rotateRequiredRef = useRef(rotateRequired);
  const endedRef = useRef(false);
  const rankedAttemptRef = useRef<Promise<RankedAttempt> | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const touchDevice = props.touchDevice;
  // Touch devices start with on-screen controls; a touch tap shows them mid-fight.
  // Keys never hide them, so the touch rules cannot flip mid-fight (the ship would jump).
  const [touch, setTouch] = useState(touchDevice);
  const touchRef = useRef(touch);

  const [hud, setHud] = useState<Hud>({
    score: 0, lives: TUNING.lives, anger: 0, statue: 1, phase: "play", seconds: 0, marble: 0,
    defeated: 0, power: 1, shields: 0, combo: 0, multiplier: 1, eclipse: false,
  });
  const [draft, setDraft] = useState<{ starter: boolean; choices: Perk[] } | null>(null);
  const [upgrades, setUpgrades] = useState<string[]>([]);
  const [muted, setMuted] = useState(isSoundMuted);
  const [paused, setPaused] = useState(false);
  const [preparing, setPreparing] = useState(true);
  const [countdown, setCountdown] = useState(props.flight.tutorial ? 3 : 2);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [personalTarget] = useState(() => {
    const profile = loadProfile(props.progress);
    return props.flight.day ? profile.dailies[props.flight.day]?.best ?? 0 : profile.best;
  });
  const [crashes, setCrashes] = useState<Crash[]>([]);
  const [speech, setSpeech] = useState<{ text: string; x: number; y: number } | null>(null);
  const [lesson, setLesson] = useState(() => props.flight.tutorial ? 0 : LESSON_DONE);
  const lessonRef = useRef(lesson);
  const [announce, setAnnounce] = useState("");
  const { volume } = useMusic();

  // Game sounds follow the Music player's volume slider.
  useEffect(() => setSoundVolume(volume), [volume]);

  useEffect(() => {
    propsRef.current = props;
  });

  // The whole game loop lives in one effect: set up, run, clean up.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.focus();
    const touchDevice = propsRef.current.touchDevice;
    const { flight, progress } = propsRef.current;
    const launchSeconds = flight.tutorial ? 3 : 2;
    const skin = skinFor(loadProfile(progress));
    const requestTicket = () => beginSurvivalAttempt(flight.mode, progress.epoch, flight.day, flight.season.key);
    rankedAttemptRef.current ??= requestTicket();

    const reducedMotion = window.matchMedia(REDUCED_MOTION).matches;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, fn: () => void) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };

    let world: World | null = null;
    let launchTime = 0;
    let art: StatueArt | null = null;
    let startBlocked: string | null = null;
    let raf = 0;
    let disposed = false;
    let shakeUntil = 0;
    let shakeSize = 0;
    let dialogue = createDialogue(1);
    let speechShown: string | null = null;
    let freezeUntil = 0;
    const killPause = () => {
      if (!reducedMotion) freezeUntil = performance.now() + KILL_PAUSE_MS;
    };

    const fit = () => {
      const portrait = needsLandscape(touchDevice);
      rotateRequiredRef.current = portrait;
      setRotateRequired(portrait);
      if (portrait) {
        // Preserve the attempt and require an explicit resume after rotation.
        pausedRef.current = true;
        inputRef.current = { ...NO_INPUT };
        setPaused(true);
        suspendSound();
      }
      const { w, h } = worldSize(touchDevice);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (world) {
        resize(world, w, h, statueBox(touchDevice));
        if (launchTime < launchSeconds) {
          world.ship.x = w / 2;
          world.ship.y = h * TUNING.ship.launchY;
        }
        world.controls = readControls();
      }
    };
    fit();

    const shake = (size: number, ms: number) => {
      if (reducedMotion) return;
      shakeSize = size;
      shakeUntil = performance.now() + ms;
      // Big moments also buzz the phone; small hits would buzz five times a second.
      if (size >= 4) navigator.vibrate?.(Math.min(ms, 200));
    };

    const say = (event: DialogueEvent) => {
      const text = dialogue.line(event, world?.time ?? 0);
      if (!text) return;
      speechShown = text;
      const box = statueBox(touchDevice);
      setSpeech({ text, x: Math.max(132, Math.min(window.innerWidth - 132, box.x + box.w * 0.42)), y: Math.max(8, box.y + box.h * 0.06 - 48) });
    };

    let hintAnnounced = false;
    const announceHint = () => {
      if (hintAnnounced) return;
      hintAnnounced = true;
      const info = levelInfo(world?.level ?? 1);
      setAnnounce(`${info.name}. ${info.hint}`);
    };

    const learn = (type: string) => {
      const next = nextLessonStep(lessonRef.current, type);
      if (next === lessonRef.current) return;
      lessonRef.current = next;
      setLesson(next);
      if (next === LESSON_DONE) return;
      const tip = `${copy.flightSchool.title}. ${lessonTip(next, touchRef.current)}`;
      // The wake-up just announced the guardian hint: read the tip after it, not instead of it.
      setAnnounce((said) => (type === "statueAwake" ? `${said} ${tip}` : tip));
    };

    const finish = (retired: boolean) => {
      if (!world?.survival || endedRef.current) return;
      const run = world.survival;
      endedRef.current = true;
      inputRef.current = { ...NO_INPUT };
      const stats: RunStats = {
        score: world.score, durationMs: Math.round(world.time * 1000), statues: run.defeated,
        eclipses: run.eclipses, marble: run.marble, objects: run.destroyed, bestCombo: run.bestCombo,
        daily: flight.day, season: flight.season,
      };
      const records = recordRun(progress, stats);
      const submission = progress.epoch && stats.score > 0 && stats.durationMs >= 1000 && rankedAttemptRef.current
        ? finishSurvivalAttempt(rankedAttemptRef.current, {
            score: stats.score, durationMs: stats.durationMs, statues: stats.statues,
          }) : null;
      setEnding({ ...stats, ...records, retired, submission });
      setAnnounce(`${retired ? "Flight complete" : "Game over"}. ${stats.score} points. ${records.earned} marble earned.`);
    };

    const handle = (events: GameEvent[]) => {
      const p = propsRef.current;
      for (const e of events) {
        switch (e.type) {
          case "shot":
            playSound("shot");
            break;
          case "rockBroken":
            playSound("rock");
            if (e.size === 0) killPause();
            break;
          case "iconDestroyed":
            playSound("iconBreak");
            killPause();
            p.onIconDestroyed(e.id as DesktopIconId);
            break;
          case "windowHit": {
            playSound("hit");
            const el = document.querySelector(`[data-window-id="${e.id}"]`);
            if (el && !reducedMotion) {
              el.animate(
                [
                  { transform: "translate(0, 0)" },
                  { transform: "translate(-5px, 2px)" },
                  { transform: "translate(4px, -2px)" },
                  { transform: "translate(0, 0)" },
                ],
                { duration: 220 }
              );
              // Nearly dead: the title bar flickers.
              if (e.left <= 4)
                el.querySelector(".win-titlebar")?.animate(
                  [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }],
                  { duration: 260 }
                );
            }
            break;
          }
          case "windowCrashed": {
            playSound("windowCrash");
            killPause();
            const id = e.id as WindowId;
            const r = document.querySelector(`[data-window-id="${id}"]`)?.getBoundingClientRect();
            const key = performance.now();
            if (r) {
              const crash = { key, name: fileName(id), x: r.left + r.width / 2, y: r.top + r.height / 2 };
              setCrashes((list) => [...list, crash]);
              later(1800, () => setCrashes((list) => list.filter((c) => c.key !== key)));
            }
            p.onWindowCrashed(id);
            setAnnounce(`${fileName(id)} crashed.`);
            break;
          }
          case "statueAwake":
            // Swap the wallpaper for the canvas statue; then a beat of
            // silence (the rules freeze too) before it all breaks loose.
            p.onStatueAwake();
            playSound("rumble");
            shake(9, 2200);
            say("entrance");
            announceHint();
            break;
          case "statueHit":
            if (Math.random() < 0.12) say("hurt");
            playSound("statueHit");
            shake(2, 90);
            break;
          case "bossStage":
            shake(6, 500);
            say(e.stage === 3 ? "finale" : "attack");
            setAnnounce(e.stage === 2 ? "The statue throws faster." : "The statue's eye is charging a laser. Keep moving.");
            break;
          case "lastStand":
            shake(8, 600);
            say("finale");
            playSound("rumble");
            setAnnounce(`Last Stand: ${e.name}. ${e.hint}`);
            break;
          case "statueStunned":
            say("hurt");
            shake(4, 200);
            setAnnounce("The statue is stunned. Attack now.");
            break;
          case "powerWarn":
            say("attack");
            playSound("rumble");
            announceHint();
            break;
          case "throwWarn":
            playSound("throwWarn");
            break;
          case "laserCharge":
            playSound("laserCharge");
            break;
          case "laserFire":
            playSound("laserFire");
            shake(4, 450);
            break;
          case "statueCrumbled":
            playSound("crumble");
            killPause();
            shake(9, 900);
            say("defeat");
            setAnnounce("The statue crumbled.");
            break;
          case "shipLost":
            playSound("shipLost");
            shake(5, 300);
            if (world?.phase === "boss" && e.livesLeft > 0)
              say("taunt");
            setAnnounce(e.livesLeft > 0 ? `Hit. ${e.livesLeft} ${e.livesLeft === 1 ? "life" : "lives"} left.` : "Hit. No lives left.");
            break;
          case "shieldBurst":
            playSound("iconBreak");
            setAnnounce("Shield absorbed a hit.");
            break;
          case "draft":
            if (!world) break;
            inputRef.current = { ...NO_INPUT };
            setDraft(e);
            setHud(readHud(world));
            playSound("win");
            setAnnounce(e.starter ? "First upgrade ready." : "Statue shattered. Choose an upgrade.");
            break;
          case "lost":
            finish(false);
            break;
        }
        // After the switch's own announcements, so the new tip is the one read out.
        learn(e.type);
      }
    };

    let last = performance.now();
    let resumeUntil = 0;
    let resumeBeat = 0;
    let lastBeat = -1;
    let acc = 0;
    let nextSync = 0;
    let nextHud = 0;
    const frame = (now: number) => {
      // The end screen covers the canvas: one last frame, then stop drawing.
      if (!endedRef.current) raf = requestAnimationFrame(frame);
      if (!world) return;
      const elapsed = Math.max(0, (now - last) / 1000);
      last = now;
      if (launchTime < launchSeconds) {
        if (!pausedRef.current && !rotateRequiredRef.current) {
          if (lastBeat !== -1) launchTime = Math.min(launchSeconds, launchTime + elapsed);
          const beat = Math.ceil(launchSeconds - launchTime);
          if (beat !== lastBeat) {
            lastBeat = beat;
            setCountdown(beat);
            playSound(beat ? "countdown" : "launch");
            setAnnounce(beat ? `Launching in ${beat}.` : lessonRef.current < LESSON_DONE
              ? `Fly! ${copy.flightSchool.title}. ${lessonTip(0, touchRef.current)}` : "Fly!");
          }
        }
        drawLaunch(ctx, world, launchTime / launchSeconds, reducedMotion, skin);
        return;
      }
      if (pausedRef.current || rotateRequiredRef.current || world.survival?.draft || endedRef.current) return;
      if (resumeUntil) {
        const beat = Math.max(0, Math.ceil((resumeUntil - now) / 1000));
        if (beat !== resumeBeat) {
          resumeBeat = beat;
          setCountdown(beat);
          playSound(beat ? "countdown" : "launch");
          setAnnounce(beat ? `Resuming in ${beat}.` : "Fly!");
        }
        if (beat) {
          drawWorld(ctx, world, art, { x: 0, y: 0 }, skin);
          return;
        }
        resumeUntil = 0;
      }
      if (now >= nextSync) {
        nextSync = now + 250;
        setTargets(world, readTargets(propsRef.current.windows));
        world.controls = readControls();
      }
      if (now >= freezeUntil) acc += Math.min(0.1, elapsed);
      const input = inputRef.current;
      // A held arrow key steers even while the touch controls are shown.
      const keySteer = input.left || input.right || input.thrust;
      if (keySteer || (touchRef.current && (input.joystick?.x || input.joystick?.y))) learn("steer");
      while (acc >= DT && !endedRef.current && !world.survival?.draft) {
        acc -= DT;
        handle(step(world, {
          ...input,
          joystick: touchRef.current && !keySteer ? (input.joystick ?? { x: 0, y: 0 }) : undefined,
        }, DT));
      }
      if (speechShown && !dialogue.visible(world.time)) {
        speechShown = null;
        setSpeech(null);
      }
      const shaking = now < shakeUntil;
      const offset = shaking
        ? { x: (Math.random() - 0.5) * 2 * shakeSize, y: (Math.random() - 0.5) * 2 * shakeSize }
        : { x: 0, y: 0 };
      drawWorld(ctx, world, art, offset, skin);

      if (now >= nextHud) {
        nextHud = now + 100;
        const next = readHud(world);
        setHud(h => (Object.keys(next) as (keyof Hud)[]).some(k => next[k] !== h[k]) ? next : h);
      }
    };

    // The server's elapsed-time check must start before the game's clock.
    // A slow connection may take a few seconds; never count that as play time.
    const begin = () => void Promise.all([loadStatueImage(), rankedAttemptRef.current]).then(([image, attempt]) => {
      if (disposed) return;
      // Start a ranked flight only after receiving the matching ticket.
      startBlocked = attemptBlocker(progress.epoch, attempt)
        ?? (image ? null : "The statue image could not load. Retry to start your flight.");
      setStartError(startBlocked);
      if (startBlocked || !image) return;
      setPreparing(false);
      const box = statueBox(touchDevice);
      art = statueArt(image, box);
      const { w, h } = worldSize(touchDevice);
      world = createWorld({
        w,
        h,
        statue: createStatue(box, COLS, ROWS, tileCover(art)),
        random: Math.random,
        particleScale: reducedMotion ? 0.35 : 1,
        touch: touchRef.current,
        phoneMode: isPhoneTouchDevice(touchDevice),
        survival: { seed: flight.seed, modifier: flight.rule?.id, season: flight.season.id },
      });
      dialogue = createDialogue(world.level);
      setHud(readHud(world));
      setTargets(world, readTargets(propsRef.current.windows));
      last = performance.now();
      raf = requestAnimationFrame(frame);
    });
    // Retry asks the server for a fresh ticket; the failed one is never reused.
    const retry = () => {
      if (!startBlocked) return; // already retrying
      startBlocked = null;
      setStartError(null);
      rankedAttemptRef.current = requestTicket();
      begin();
    };
    begin();

    const pause = (value: boolean) => {
      if (endedRef.current || startBlocked || world?.survival?.draft) return;
      if (!value && rotateRequiredRef.current) return;
      pausedRef.current = value;
      inputRef.current = { ...NO_INPUT };
      setPaused(value);
      if (value) suspendSound();
      else {
        last = performance.now();
        if (launchTime >= launchSeconds) {
          resumeUntil = last + 2000;
          resumeBeat = 0;
          setCountdown(2);
        }
        unlockSound();
        canvas.focus();
      }
    };

    const choose = (id: PerkId) => {
      if (rotateRequiredRef.current || endedRef.current || !world?.survival) return;
      const starter = world.phase === "play";
      if (!choosePerk(world, id)) return;
      if (!starter) {
        propsRef.current.onRestore();
        setSpeech(null);
        speechShown = null;
        hintAnnounced = false;
        dialogue = createDialogue(world.level, Math.random, world.survival);
      }
      setDraft(null);
      const perks = world.survival.perks;
      setUpgrades((Object.keys(perks) as PerkId[]).filter(key => perks[key] > 0).map(key =>
        catalogue[key].name + (perks[key] > 1 ? " ×" + perks[key] : "")
      ));
      setHud(readHud(world));
      setAnnounce(`${catalogue[id].name} selected. ${world.survival.eclipse ? flight.season.name + "! " : ""}Next up, ${levelInfo(world.level).name}.`);
      acc = 0;
      nextSync = 0;
      last = performance.now();
      pausedRef.current = false;
      setPaused(false);
      inputRef.current = { ...NO_INPUT };
      unlockSound();
      playSound("launch");
      canvas.focus();
    };
    controls.current = { pause, choose, retry, finish: () => finish(true) };

    // Listens in the capture phase and stops game keys there, so a focused
    // desktop icon or button never also reacts to Space or Enter.
    const onKeyDown = (e: KeyboardEvent) => {
      // The start-error buttons need normal Tab, Enter and Space.
      if (endedRef.current || startBlocked || world?.survival?.draft) return;
      if (e.key === "Escape" || e.key === "p" || e.key === "P") {
        if (e.repeat) return;
        e.preventDefault();
        e.stopPropagation();
        pause(!pausedRef.current);
        return;
      }
      // Let focused menu buttons handle Space/Enter normally while paused.
      if (pausedRef.current || rotateRequiredRef.current) return;
      if (e.key === "Tab" || e.key === "Enter") {
        // Playing: focus stays on the canvas, nothing behind it can be pressed.
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const control = KEYS[e.key];
      if (!control) return;
      e.preventDefault();
      e.stopPropagation();
      unlockSound();
      // Let players hold fire or line up a turn during the countdown.
      inputRef.current = { ...inputRef.current, [control]: true };
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const control = KEYS[e.key];
      if (control) inputRef.current = { ...inputRef.current, [control]: false };
    };
    const onPointerDown = (e: PointerEvent) => {
      if (endedRef.current || pausedRef.current || world?.survival?.draft) return;
      unlockSound();
      // pointerType, not (pointer: coarse): touch laptops and monitors have a fine primary pointer.
      if (touchRef.current || e.pointerType !== "touch") return;
      inputRef.current = { ...NO_INPUT };
      touchRef.current = true;
      setTouch(true);
      if (world) world.touch = true;
    };
    const onBlur = () => pause(true);
    const onVisibility = () => {
      if (document.hidden) pause(true);
    };
    const onFullscreenChange = () => {
      fit();
      if (touchDevice && !document.fullscreenElement) pause(true);
    };
    const preventSelection = (e: Event) => {
      // The name box and the share copy box must stay selectable.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
    };
    // iOS pinch-zoom while playing would move the whole game.
    const preventGesture = (e: Event) => e.preventDefault();
    window.getSelection()?.removeAllRanges();

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("resize", fit);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("selectstart", preventSelection);
    document.addEventListener("gesturestart", preventGesture);

    return () => {
      disposed = true;
      controls.current = null;
      cancelAnimationFrame(raf);
      for (const t of timers) clearTimeout(t);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", fit);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("selectstart", preventSelection);
      document.removeEventListener("gesturestart", preventGesture);
    };
  }, []);

  const press = (control: Control, down: boolean) => {
    if (pausedRef.current || rotateRequiredRef.current || endedRef.current) return;
    inputRef.current = { ...inputRef.current, [control]: down };
  };

  const resume = () => {
    if (rotateRequiredRef.current) return;
    enterGameFullscreen();
    controls.current?.pause(false);
  };

  const steer = (joystick: StickVector) => {
    if (pausedRef.current || rotateRequiredRef.current || endedRef.current) return;
    inputRef.current = { ...inputRef.current, joystick };
  };

  const skipLesson = () => {
    lessonRef.current = LESSON_DONE;
    setLesson(LESSON_DONE);
    canvasRef.current?.focus();
  };

  const showPause = () => controls.current?.pause(true);
  const finish = () => controls.current?.finish();
  const { flight } = props;
  const info = levelInfo(hud.power);
  const title = hud.eclipse ? flight.season.name + " · " + info.name : info.name;
  const label = flight.rule?.name ?? "Endless";
  const target = flight.challenge?.score ?? personalTarget;

  const statueAwake = hud.phase !== "play";
  const meter = statueAwake ? hud.statue : hud.anger / 100;
  // Keyboard: above the taskbar. Touch: under Pause in the HUD column, clear of the icons, joystick and FIRE.
  const lessonBox = lesson < LESSON_DONE && countdown === 0 && !draft && !paused && !rotateRequired && !ending && !startError && (
    <div className={`olympus-hint tray-tip${touch ? " olympus-hint-corner" : ""}`} style={touch ? undefined : { bottom: TASKBAR_HEIGHT + 12 }}>
      <span aria-hidden="true">
        <b>{copy.flightSchool.title} {lesson + 1}/{LESSON_DONE}</b> · {lessonTip(lesson, touch)}
      </span>
      <button type="button" className="olympus-hint-skip" onClick={skipLesson} aria-label={`${copy.flightSchool.skip} ${copy.flightSchool.title}`}>
        {copy.flightSchool.skip}
      </button>
    </div>
  );

  return (
    <div className="olympus">
      <canvas
        ref={canvasRef}
        className="olympus-canvas"
        style={{ height: touchDevice ? "100%" : `calc(100% - ${TASKBAR_HEIGHT}px)` }}
        onPointerDown={(e) => { if (e.pointerType === "touch") e.preventDefault(); }}
        tabIndex={paused || draft || rotateRequired || ending ? -1 : 0}
        role="application"
        aria-label="Olympus. Left and right arrows turn, up arrow thrusts, Space fires, P or Escape opens the pause menu."
      />

      {preparing && !startError && <p className="olympus-loading" role="status">Preparing your flight…</p>}
      {!preparing && countdown > 0 && !paused && !rotateRequired && (
        <div className="olympus-countdown" aria-hidden="true">{countdown}</div>
      )}

      {startError && (
        <div className="olympus-paused" role="alertdialog" aria-modal="true" aria-label="Flight not started" onKeyDown={trapMenuFocus}>
          <div className="olympus-pause-menu">
            <h2>FLIGHT BLOCKED</h2>
            <p role="status">{startError}</p>
            <div className="olympus-actions">
              <button type="button" className="olympus-button olympus-button-primary" autoFocus onClick={() => controls.current?.retry()}>Retry</button>
              <button type="button" className="olympus-button" onClick={() => props.onEnd("menu")}>Main menu</button>
            </div>
          </div>
        </div>
      )}

      {statueAwake && <div className="olympus-dark" aria-hidden="true" />}

      {/* Keep the HUD compact so touch controls and the next warning stay visible. */}
      <div className="olympus-corner">
        <div className="olympus-hud bevel-out" aria-hidden="true">
          <div className="player-lcd">
            <div className="flex items-center justify-between gap-3">
              <span>SCORE {String(hud.score).padStart(6, "0")}</span>
              <span>{elapsedTime(hud.seconds * 1000)}</span>
              <span className="flex items-center gap-1 text-white">
                <svg viewBox="-25 -35 46 67" width="10" height="16"><PaperPlaneSvg /></svg>×{hud.lives}
                {hud.shields > 0 && <span className="text-cyan-200">◇{hud.shields}</span>}
              </span>
            </div>
            <div className="olympus-hud-meter mt-1 flex items-center gap-2">
              <span className="w-16 shrink-0">{statueAwake ? "STATUE" : "ANGER"}</span>
              <span className="olympus-meter">
                <span
                  className={statueAwake ? "olympus-meter-hp" : "olympus-meter-anger"}
                  style={{ width: `${Math.round(meter * 100)}%` }}
                />
              </span>
            </div>
          </div>
        </div>

        <div className="olympus-corner-row">
          <div className="olympus-power-label" aria-hidden="true">{title}</div>
          {!draft && !paused && !rotateRequired && !ending && !startError && (
            <button type="button" className="olympus-button olympus-pause-trigger" onClick={showPause} aria-label="Pause game">Ⅱ Pause</button>
          )}
        </div>
        <div className="olympus-run-status" aria-hidden="true">
          {hud.combo >= 2 && <span>{hud.combo} hits · ×{hud.multiplier}</span>}
          {hud.defeated > 0 && <span>{hud.defeated} down</span>}
          {target > 0 && <span className={hud.score > target ? "olympus-target-beaten" : undefined}>
            {hud.score > target ? (flight.challenge ? "Target beaten!" : "New best!")
              : `${flight.challenge ? "Target" : "Best"} ${target.toLocaleString("en")}`}
          </span>}
        </div>
        {touch && lessonBox}
      </div>

      {crashes.map((c) => (
        <div
          key={c.key}
          className="olympus-crash win-window bevel-out"
          style={{ left: c.x, top: c.y }}
          aria-hidden="true"
        >
          <div className="win-titlebar">
            <span className="title">{c.name}</span>
          </div>
          <div className="flex items-start gap-3 p-3 font-content text-xs leading-snug">
            <ErrorGlyph />
            <p>{copy.crash.replace("{name}", c.name.toUpperCase())}</p>
          </div>
        </div>
      ))}

      {speech && (
        <div className="olympus-speech tray-tip" style={{ "--speech-x": `${speech.x}px`, "--speech-y": `${speech.y}px` } as CSSProperties} aria-hidden="true">
          {speech.text}
        </div>
      )}

      {/* The status line reads each tip. */}
      {!touch && lessonBox}

      {rotateRequired && !ending && !startError && (
        <div className="olympus-rotate">
          <div role="status">
            <span className="olympus-rotate-icon" aria-hidden="true">↻</span>
            <h2>Rotate to play Olympus</h2>
            <p>Turn your phone or tablet sideways to landscape.</p>
            <p>Your game is paused while you rotate.</p>
          </div>
          {hud.seconds >= 1
            ? <button type="button" className="olympus-button" onClick={finish}>End flight &amp; save</button>
            : <button type="button" className="olympus-button" onClick={() => props.onEnd("menu")}>Main menu</button>}
        </div>
      )}

      {paused && !draft && !rotateRequired && !ending && !startError && (
        <div className="olympus-paused" role="dialog" aria-modal="true" aria-label="Game paused" onKeyDown={trapMenuFocus}>
          <div className="olympus-pause-menu">
            <p className="olympus-menu-hint">{label} · {elapsedTime(hud.seconds * 1000)} · {hud.score.toLocaleString("en")} pts</p>
            <h2>Paused</h2>
            <p className="olympus-mission-brief">{title}</p>
            <p className="olympus-menu-hint">{statueAwake ? info.hint : "Break rocks and desktop icons to wake the statue."}</p>
            {flight.rule && <p className="olympus-menu-hint">{flight.rule.description}</p>}
            {hud.eclipse && <p className="olympus-menu-hint">{flight.season.hint}</p>}
            <p className="olympus-pause-totals">{hud.defeated} defeated · {hud.marble.toLocaleString("en")} marble · {hud.lives} {hud.lives === 1 ? "life" : "lives"}</p>
            {upgrades.length > 0 && <p className="olympus-menu-hint">Picks · {upgrades.join(", ")}</p>}
            <div className="olympus-actions">
              <button type="button" className="olympus-button olympus-button-primary" autoFocus onClick={resume}>Resume</button>
              <button type="button" className="olympus-button" aria-pressed={muted} aria-label="Mute sound effects"
                onClick={() => setMuted(toggleSound())}>Sound {muted ? "off" : "on"}</button>
              {hud.seconds >= 1
                ? <button type="button" className="olympus-button" onClick={finish}>End flight &amp; save</button>
                : <button type="button" className="olympus-button" onClick={() => props.onEnd("menu")}>Main menu</button>}
            </div>
            <FullscreenHelp duringGame />
          </div>
        </div>
      )}

      {draft && !rotateRequired && !ending && (
        <UpgradeDraft choices={draft.choices} starter={draft.starter} number={hud.defeated} lives={hud.lives}
          seasonName={flight.season.name} seasonalBonus={hud.eclipse ? (flight.rule?.id === "rush" ? 200 : 100) : 0}
          onChoose={id => controls.current?.choose(id)} onFinish={finish} />
      )}
      {touch && !preparing && !paused && !draft && !rotateRequired && !ending && !startError && <TouchPad onPress={press} onMove={steer} />}

      {ending && <EndScreen result={ending} progress={props.progress} flight={flight} onEnd={props.onEnd} />}

      <p role="status" className="sr-only">
        {announce}
      </p>
    </div>
  );
}
