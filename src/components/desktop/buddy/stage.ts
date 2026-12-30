/**
 * Puts Buddy and Oyen on the page: measures the desktop, draws both, and passes on what the pointer does.
 * Oyen's canvas moves with him. It lies between two of Buddy's, so the hand can rest on his head.
 * It also lies behind the icons and the windows, so they hide him. Only his arm over the side of an icon is in front.
 */
import { desktopIcons } from "@/config/site";
import { ELBOW_UP, drawOyen, oyenFrame, oyenHead } from "@/lib/oyen/sprites";
import type { PixelIconName } from "../PixelIcon";
import type { Seat, Shade } from "../oyen/errands";
import { hit, type Box } from "../oyen/places";
import type { Bit } from "../oyen/roam";
import { TASKBAR_HEIGHT } from "../Taskbar";
import { BOX, createPair, type Desk } from "./pair";
import { BUDDY, MARBLE, drawBuddy, drawHand, paintBuddy, type HandView, type Pixels } from "./sprites";

/** CSS pixels for each drawn pixel, before rounding to whole screen pixels. */
const PIXEL = 2;
/** Everything here is for reading or pressing, so Oyen only watches while the pointer is on it. */
const BUSY = ".win-window, .react-draggable, .taskbar, .boot-screen, [data-buddy-chat]"; // a window has its handles outside its edge
// Room around Oyen for the hand, hearts, dust and the "!", in drawn pixels.
const SIDE = 60, ABOVE = 62, BELOW = 6;
/** Around his arm. */
const ARM = { side: 14, above: 13, below: 1 };
type Place = [middle: number, chin: number, edge: number];
/** Where he fits behind each picture, in its own 16 x 16 pixels: his middle, how high his chin is, and the side his arm hangs over. */
const SEATS: Partial<Record<PixelIconName, Place>> = { folder: [8.5, 3, 6], briefcase: [8, 2.5, 5], envelope: [8, 2, 4], terminal: [8, 0, 2] };
/** Next to it, with his arm on it: how far his middle is from its middle, his chin and his arm. Closer to Isyraf, who gets the arm round his shoulder. */
const LEANING = { away: 11, close: 9, chin: 7, edge: 7.5 };
/** His chin is that high above his paws, and the hand on his head that high above his chin. */
const CHIN = 11, HIGH = 25;

const GLYPHS = {
  heart: [".kk.kk.", "kkkkkkk", "kkkkkkk", ".kkkkk.", "..kkk..", "...k..."],
  z: ["kkkk", "..k.", ".k..", "kkkk"],
  bang: ["kk", "kk", "kk", "kk", "..", "kk"],
};
function glyph(g: CanvasRenderingContext2D, name: keyof typeof GLYPHS, x: number, y: number, size: number, colour: string) {
  const cells: [number, number][] = [];
  GLYPHS[name].forEach((row, j) => [...row].forEach((c, i) => { if (c === "k") cells.push([x + i * size, y + j * size]); }));
  g.fillStyle = "#000";
  for (const [a, b] of cells) g.fillRect(a - size, b - size, size * 3, size * 3);
  g.fillStyle = colour;
  for (const [a, b] of cells) g.fillRect(a, b, size, size);
}

const hands = new Map<string, Pixels>();
/** The hand by itself. It is on the move with Oyen, so each view is only drawn once. */
function looseHand(view: HandView, mirror: boolean) {
  const key = `${view} ${mirror}`, px = hands.get(key) ?? drawHand(view, mirror);
  hands.set(key, px);
  return px;
}
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { l: r.left, t: r.top, r: r.right, b: r.bottom };
};
const boxesOf = (selector: string) => [...document.querySelectorAll(selector)].map(boxOf).filter((b) => b.r > b.l);

/** `onHand` hears when the hand leaves with Oyen, and when it is back. */
export function createStage(root: HTMLElement, onHand: (out: boolean) => void) {
  const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-part="${name}"]`)!;
  const button = part("actor"), word = part("word"), meow = part("meow"), dot = part("dot");
  const [back, middle, front, paw] = ["back", "oyen", "front", "paw"].map((name) => part<HTMLCanvasElement>(name).getContext("2d")!);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let phone = false, ratio = 1, unit = 0, desk = measure();
  const pair = createPair(desk);
  let figure = drawBuddy(pair.view().pose), drawn = { pose: "", chips: "", oyen: "", arm: "" }, handAway = false;
  let frame = 0, last = 0, measured = 0, playing = false;
  let press: { id: number; x: number; y: number } | null = null, pressed = false;
  // The icon the visitor has pressed, the one Oyen is after, the one he sits in, and the window he is curious about.
  let grabbed: HTMLElement | null = null, wanted: HTMLElement | null = null, taxi: HTMLElement | null = null, watched = "";
  let leaning: Seat["beside"] = 0; // he is next to that icon, not in it

  function measure(): Desk {
    ratio = window.devicePixelRatio || 1;
    const scale = Math.max(1, Math.round(PIXEL * ratio)) / ratio, snap = (n: number) => Math.round(n * ratio) / ratio;
    root.style.setProperty("--u", `${scale}px`);
    // On iPhones the taskbar sits above the home bar, so ask it where it is.
    const taskbar = document.querySelector(".taskbar");
    return {
      width: window.innerWidth, ground: snap(taskbar ? boxOf(taskbar).t : window.innerHeight - TASKBAR_HEIGHT), scale,
      x: snap(boxOf(button).r - BOX.r * scale),
      windows: boxesOf(".win-window"), icons: boxesOf("[data-icon-id]"), chat: boxesOf("[data-buddy-chat]")[0] ?? null,
      calm: calm.matches, phone,
    };
  }
  function look() {
    desk = measure();
    pair.resize(desk);
    const size = Math.round(desk.scale * ratio), sharp = size !== unit;
    unit = size;
    for (const [g, wide, high] of [[back, BUDDY.width, BUDDY.height], [middle, SIDE * 2, ABOVE + BELOW], [front, BUDDY.width, BUDDY.height], [paw, ARM.side * 2, ARM.above + ARM.below]] as const) {
      const { canvas } = g;
      if (sharp) { canvas.width = wide * unit; canvas.height = high * unit; }
      // Browser zoom can change the ratio without changing the size in whole pixels.
      canvas.style.width = `${canvas.width / ratio}px`; canvas.style.height = `${canvas.height / ratio}px`;
    }
    if (sharp) drawn = { pose: "", chips: "", oyen: "", arm: "" };
    for (const g of [back, front]) move(g, desk.x * ratio - footX(), desk.ground * ratio - (BUDDY.footY + 1) * unit);
  }
  /* ---- what the visitor does with icons and windows. All of it moves, so this is measured in every frame ---- */
  function seatOf(icon: HTMLElement): Seat {
    const id = icon.dataset.iconId!, { l, t, r } = boxOf(icon.querySelector(".icon-img")!), cell = (r - l) / 16;
    const seat = SEATS[desktopIcons.find((i) => i.id === id)!.icon], s = desk.scale;
    if (!pair.rides || !("dragging" in icon.dataset)) { // he can choose
      const x = l + (seat?.[0] ?? 0) * cell, y = t + (seat?.[1] ?? 0) * cell, head: Box = { l: x - 12 * s, t: y - HIGH * s, r: x + 12 * s, b: y };
      // In the icon, his head must not cover the name of the one above.
      const fits = seat && head.t >= 0 && ![...document.querySelectorAll("[data-icon-id]")].some((other) => other !== icon && hit(head, boxOf(other)));
      leaning = fits ? 0 : r + 29 * s > desk.width ? -1 : 1;
    }
    const [middle, chin, edge] = seat && !leaning ? seat : [8 + (seat ? LEANING.away : LEANING.close) * leaning, LEANING.chin, LEANING.edge];
    return { id, x: l + middle * cell, y: t + chin * cell + CHIN * s, edge: t + edge * cell, held: "dragging" in icon.dataset, beside: leaning };
  }
  function shadeOf(id: string): Shade {
    const shade: Shade = { id, box: null, others: [{ l: desk.x + BOX.l * desk.scale, t: desk.ground + BOX.t * desk.scale, r: desk.x + BOX.r * desk.scale, b: desk.ground }], held: pressed };
    for (const el of document.querySelectorAll(".win-window, [data-buddy-chat]")) {
      const box = boxOf(el);
      if (box.r <= box.l) continue; // minimised
      if (el.getAttribute("data-window") === id) shade.box = box; else shade.others.push(box);
    }
    return shade;
  }
  function follow() {
    if (grabbed && "dragging" in grabbed.dataset) wanted = grabbed;
    if (wanted) { pair.carry(seatOf(wanted)); if (pair.errand !== "ride") wanted = null; }
    if (watched) { pair.shade(shadeOf(watched)); if (pair.errand !== "peek") watched = ""; }
  }
  function sitIn(icon: HTMLElement | null) {
    if (icon === taxi) return;
    taxi?.removeAttribute("data-taxi");
    icon?.setAttribute("data-taxi", "");
    taxi = icon;
  }

  const footX = () => BUDDY.footX * unit + Math.round(unit / 2);
  function move(g: CanvasRenderingContext2D, x: number, y: number) { g.canvas.style.transform = `translate3d(${Math.round(x) / ratio}px, ${Math.round(y) / ratio}px, 0)`; }
  const clear = (g: CanvasRenderingContext2D) => g.clearRect(0, 0, g.canvas.width, g.canvas.height);

  /* ---- drawing ---- */
  type Shown = ReturnType<typeof pair.view>;
  function paintBody({ pose, chips }: Shown) {
    const key = JSON.stringify(pose), falling = JSON.stringify(chips), y = (BUDDY.footY + 1) * unit;
    if (key !== drawn.pose) {
      figure = drawBuddy(pose);
      clear(back);
      paintBuddy(back, figure.back, footX(), y, unit);
    }
    if (key === drawn.pose && falling === drawn.chips) return;
    drawn.pose = key; drawn.chips = falling;
    clear(front);
    paintBuddy(front, figure.front, footX(), y, unit);
    for (const chip of chips) {
      const a = footX() + chip.x * unit, b = y + (chip.y - 2) * unit;
      front.fillStyle = MARBLE.l; front.fillRect(a, b, 2 * unit, 2 * unit);
      front.fillStyle = MARBLE.d; front.fillRect(a + unit, b + unit, unit, unit);
    }
  }
  function paintOyen({ oyen: o, hand }: Shown) {
    const X = (css: number) => Math.round(css * ratio), g = middle, x = X(o.x), y = X(o.y), z = X(o.z);
    move(g, x - SIDE * unit, y - ABOVE * unit);
    const key = JSON.stringify([o.name, o.f, o.dir, o.gx, o.gy, o.flip, z, o.startled !== null, hand]);
    if (!o.bits.length && key === drawn.oyen) return;
    drawn.oyen = o.bits.length ? "" : key;
    clear(g);
    const at = (b: Bit): [number, number] => [X(b.x) - x + SIDE * unit, X(b.y) - y + ABOVE * unit];
    g.fillStyle = "#cfd2e0";
    for (const b of o.bits) if (b.kind === "dust") {
      const size = b.t < b.life / 2 ? unit * 2 : unit;
      g.globalAlpha = Math.min(1, 1 - b.t / b.life);
      g.fillRect(...at(b), size, size);
    }
    g.globalAlpha = 1;
    if (hand?.behind) paintHand(o, hand, z);
    drawOyen(g, oyenFrame(o.name, o.f, o.dir, o.gx, o.gy), SIDE * unit - (unit % 2) / 2, ABOVE * unit - z, unit, o.flip);
    if (o.startled !== null) glyph(g, "bang", (SIDE - 1) * unit, (ABOVE - 39) * unit, unit, "#ffe14d");
    for (const b of o.bits) if (b.kind !== "dust") {
      const [a, c] = at(b);
      g.globalAlpha = Math.min(1, (1 - b.t / b.life) * 3);
      glyph(g, b.kind, a - 3 * unit, c, unit, b.kind === "heart" ? "#ff5a6e" : "#fff");
    }
    g.globalAlpha = 1;
    if (hand && !hand.behind) paintHand(o, hand, z); // last, so the hearts don't cover it
  }
  function paintHand(o: Shown["oyen"], hand: NonNullable<Shown["hand"]>, z: number) {
    const [headX, headY] = oyenHead(o.name, o.f, o.dir, o.gx, o.gy);
    paintBuddy(middle, looseHand(hand.view, hand.mirror), (SIDE + (o.flip ? -headX : headX) + hand.dx) * unit, (ABOVE + headY + hand.dy) * unit - z, unit, o.flip);
  }
  function paintArm({ oyen: { arm, flip, lifted } }: Shown) {
    if (arm) move(paw, Math.round(arm.x * ratio) - ARM.side * unit, Math.round(arm.y * ratio) + (ELBOW_UP + 1 - ARM.above) * unit);
    const key = arm ? `${arm.f} ${flip}` : "";
    for (const { canvas } of [middle, paw]) if (canvas.hasAttribute("data-lifted") !== lifted) canvas.toggleAttribute("data-lifted", lifted);
    if (key === drawn.arm) return;
    drawn.arm = key;
    clear(paw);
    if (arm) drawOyen(paw, oyenFrame("elbow", arm.f), ARM.side * unit - (unit % 2) / 2, ARM.above * unit, unit, flip);
  }
  function paint() {
    const v = pair.view(), { oyen } = v;
    paintBody(v);
    paintOyen(v);
    paintArm(v);
    sitIn(pair.rides ? wanted : null);
    if (word.hidden === v.speaks) word.hidden = !v.speaks;
    if (meow.textContent !== oyen.say) meow.textContent = oyen.say;
    if (oyen.say) {
      // Beside Buddy, his words go to the left so they don't cover Buddy's face.
      const w = meow.offsetWidth, left = v.beside ? oyen.x - w + 8 * desk.scale : oyen.x - w / 2;
      meow.style.transform = `translate(${Math.round(Math.max(6, Math.min(left, desk.width - w - 6)))}px, ${Math.round(Math.max(6, oyen.y - 32 * desk.scale - meow.offsetHeight))}px)`;
    }
    if (middle.canvas.hasAttribute("data-beside") !== v.beside) middle.canvas.toggleAttribute("data-beside", v.beside);
    if (!v.hunting && !dot.hidden) dot.hidden = true;
    const away = !!v.hand && !(v.cat && v.beside); // or his arm is reaching for it already
    if (away !== handAway) onHand(handAway = away);
  }

  /* ---- time ---- */
  function loop(time: number) {
    const seconds = Math.min(0.05, (time - last) / 1000), steps = Math.max(1, Math.round(seconds * 60));
    last = time;
    // Windows and icons can move, so look around a few times a second.
    if (time - measured > 250) { measured = time; look(); }
    follow();
    for (let n = 0; n < steps; n++) pair.step(seconds / steps);
    paint();
    frame = requestAnimationFrame(loop);
  }

  /* ---- the pointer ---- */
  const events = new AbortController(), listen = { signal: events.signal, passive: true };
  const targetOf = (e: Event) => (e.target instanceof Element ? e.target : null);
  window.addEventListener("resize", () => { measured = 0; }, listen); // look around at once, or they trail behind the taskbar
  window.addEventListener("pointermove", (e) => {
    if (!e.buttons) pressed = false;
    if (e.pointerType === "touch") {
      if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press = null;
      return;
    }
    const target = targetOf(e);
    if (!target || target.closest(BUSY) || e.buttons) return pair.ignore(e.clientX, e.clientY);
    const control = target.closest("a, button");
    // The statue is one big hidden button. He may sit in front of it.
    pair.point(e.clientX, e.clientY, control?.matches("[data-icon-id], [data-buddy]") ? boxOf(control) : null);
  }, listen);
  document.documentElement.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") pair.ignore(); // lifting a finger is not leaving
  }, listen);
  // On a phone, he comes to wherever the wallpaper is tapped.
  window.addEventListener("pointerdown", (e) => {
    const target = targetOf(e);
    pressed = true;
    grabbed = target?.closest<HTMLElement>("[data-icon-id]") ?? null;
    press = e.pointerType === "touch" && e.isPrimary && target && !target.closest(BUSY) && !target.closest("[data-icon-id], [data-buddy]")
      ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  }, listen);
  window.addEventListener("pointercancel", () => { pressed = false; }, listen);
  window.addEventListener("pointerup", (e) => {
    pressed = false;
    if (press?.id !== e.pointerId) return;
    press = null;
    look();
    if (!pair.call(e.clientX, e.clientY)) return;
    dot.style.transform = `translate(${e.clientX}px, ${Math.min(e.clientY, desk.ground)}px)`;
    dot.hidden = false;
  }, listen);
  window.addEventListener("click", (e) => {
    const target = targetOf(e);
    if (!e.detail || !target || target.closest(BUSY) || target.closest("[data-icon-id]")) return; // a key press has no place
    // Buddy wins over the cat, except where only his arm reaches over him.
    if (target.closest("[data-buddy]") && e.clientX > desk.x + (BOX.l + 3) * desk.scale) return;
    if (pair.stroke(e.clientX, e.clientY)) e.stopPropagation(); // don't also knock on the statue behind him
  }, { ...listen, capture: true });

  return {
    pair,
    setPhone(on: boolean) { phone = on; look(); },
    /** The visitor has opened something in this window. */
    opened(id: string) {
      if (!playing) return;
      watched = id;
      pair.opened(shadeOf(id));
    },
    play() {
      if (playing) return;
      playing = true;
      pair.uncover();
      look();
      frame = requestAnimationFrame((time) => { last = time; loop(time); });
    },
    /** A window covers the whole desktop. Buddy sees that it does, and then everything waits. */
    pause() {
      cancelAnimationFrame(frame);
      playing = false;
      look();
      pair.forget();
      pair.step(0);
      paint();
    },
    stop() { cancelAnimationFrame(frame); events.abort(); sitIn(null); },
  };
}
export type Stage = ReturnType<typeof createStage>;
