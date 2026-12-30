/**
 * How Oyen behaves on the desktop. He notices the pointer, stalks it, chases it
 * and overshoots. When it rests, he trots back to Buddy for a head pat.
 * errands.ts has what he does with icons and windows.
 *
 * There are no browser APIs in here, so scripts/oyen.test.mjs can run him with
 * a fixed clock. buddy/pair.ts puts him and Buddy together on one desktop.
 */
import type { Heading, OyenMove, OyenPose } from "@/lib/oyen/sprites";
import { createErrands, type Seat, type Shade } from "./errands";
import { clamp, hit, type Box, type Spot } from "./places";

export type World = {
  width: number;
  /** The top of the taskbar. */
  ground: number;
  /** Screen pixels for each drawn pixel. His distances and speed follow it. */
  scale: number;
  /** His place next to Buddy. */
  home: Spot;
  /** Things in front of him. He never settles behind one. */
  windows: Box[];
  /** Things he should not stand on: Buddy, then icons if he can help it. */
  buddyBox: Box;
  icons: Box[];
  /** Reduced motion. He stays home and does not chase. */
  calm: boolean;
};

export type Mood = OyenMove | "idle" | "watch" | "notice" | "proud" | "bat" | "tired" | "wash" | "yawn" | "sleep" | "love" | "huff" | "petted" | "ride" | "peek" | "hide" | "flat";
export type Bit = { kind: "heart" | "z" | "dust"; x: number; y: number; vx: number; vy: number; t: number; life: number };
/** What Buddy's hand does while Oyen is beside him. */
export type Hand = "stroke" | "head" | "belly";
export type View = {
  x: number; y: number; z: number; flip: boolean; hand: Hand | null; startled: number | null; say: string; bits: Bit[];
  /** What he is up to, and for how many seconds already. */
  mood: Mood; t: number;
  name: OyenMove | OyenPose; f: number; dir: Heading; gx: number; gy: number;
  /** In an icon: his arm, and where it hangs over the side. */
  arm: { f: number; x: number; y: number } | null;
  /** He is in an icon that is being dragged. */
  lifted: boolean;
};

/** He is after the pointer, or on his way home. */
export const MOVES: string[] = ["notice", "crouch", "run", "pounce", "skid"];
const LOVE = ["Prrr. Lagi.", "Boss approves."];
const HUFF = "Apa tengok-tengok?";
/** One full stroke of Buddy's hand. STROKES in buddy/brain.ts has the arm for all three. */
const STROKE = 0.9;
const NAP = 24, NOTICE = 0.3, CROUCH = 0.4;
// These are in drawn pixels, so he moves the same at every size.
const SPEED = 245, ACCEL = 1000, GAP = 5, LEAP = 44, HIGH = 11, STRIDE = 8.7;

const DIRS: [Heading, boolean][] = [["E", false], ["SE", false], ["S", false], ["SE", true], ["E", true], ["NE", true], ["N", false], ["NE", false]];

export function createOyen(start: World, random: () => number = Math.random) {
  let world = start, now = 0, quiet = 0, bits: Bit[] = [];
  const rand = (a: number, b: number) => a + random() * (b - a);
  const toy = { x: 0, y: 0, on: false, dot: false, moved: -9, hover: null as Box | null };
  const gaze = { x: 0, y: 0, at: -9 };
  const cat = {
    ...start.home, z: 0, vx: 0, vy: 0, mood: "idle" as Mood, t: 0,
    dir: "S" as Heading, flip: false, heading: 2 as number | null, phase: 0, held: 0, blink: 2,
    // How long nothing has happened, what he has done about it, and when Buddy pats him next.
    rest: 0, washed: false, nextPat: 0.8, energy: 1, worn: false,
    atHome: true, goingHome: false, batted: false, slide: false, movedOff: -9,
    spot: start.home, aim: null as (Spot & { steady: boolean }) | null,
    // The last pointer position he has dealt with. A move made while he was busy still counts.
    seen: { x: -999, y: -999 },
    hop: { from: start.home, air: 0.3 },
    hot: -9, bang: -9, pets: 0, petAt: -9, nextHeart: 0, nextZ: 0, say: "",
  };

  const body = (x: number, y: number): Box => {
    const s = world.scale;
    return { l: x - 11 * s, r: x + 11 * s, t: y - 28 * s, b: y };
  };
  const inPlace = () => cat.x === world.home.x && cat.y === world.home.y;
  const covered = (x: number, y: number) => world.windows.some((w) => hit(body(x, y), w));
  const taken = (x: number, y: number) => covered(x, y) || hit(body(x, y), world.buddyBox);
  /** Space between his body and the pointer arrow. 0 means he covers it. */
  function gapTo(x: number, y: number) {
    const b = body(x, y), [l, t, w, h] = toy.dot ? [toy.x - 6, toy.y - 6, 12, 12] : [toy.x, toy.y, 12, 19];
    return Math.hypot(Math.max(b.l - l - w, l - b.r, 0), Math.max(b.t - t - h, t - b.b, 0));
  }

  /** So close that he has no reason to get up. */
  const near = () => gapTo(cat.x, cat.y) <= (GAP + 13) * world.scale;
  /** He sits on the thing under the pointer. */
  const inTheWay = () => toy.on && !toy.dot && !cat.atHome && !!toy.hover && hit(body(cat.x, cat.y), toy.hover, -4);

  /** The best free place beside the pointer: close, on the screen and off anything useful. */
  function findSpot(): Spot | null {
    const s = world.scale, gap = (GAP + (now - toy.moved < 0.1 ? 9 : 0)) * s, hw = 11 * s, hh = 14 * s;
    const ax = toy.x - cat.x, ay = toy.y - (cat.y - hh), al = Math.hypot(ax, ay) || 1;
    let best: Spot | null = null, low = Infinity;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, vx = Math.cos(a), vy = Math.sin(a);
      const reach = Math.min((hw + gap + 8) / Math.max(0.01, Math.abs(vx)), (hh + gap + 8) / Math.max(0.01, Math.abs(vy)));
      // He likes to run past beside the pointer, so his skid never lands on it.
      const beside = now - toy.moved > 0.1 ? -43 * s * Math.abs((vx * ay - vy * ax) / al) : 0;
      for (const m of [1, 1.35, 1.9]) {
        const x = clamp(toy.x + vx * reach * m, hw + 6, world.width - hw - 6);
        const y = clamp(toy.y + vy * reach * m + hh, 2 * hh + 6, world.ground);
        const g = gapTo(x, y);
        if (g < Math.min(8, gap) || taken(x, y)) continue;
        const b = body(x, y);
        let cost = Math.hypot(x - cat.x, y - cat.y) + Math.abs(g - gap) * 1.6 + beside + (m - 1) * 60;
        if (toy.hover && hit(b, toy.hover)) cost += 900;
        for (const icon of world.icons) if (hit(b, icon)) cost += 140;
        if (cost < low) { low = cost; best = { x, y }; }
      }
    }
    return best;
  }

  /** Home, or the nearest free place along the taskbar while a window covers it. */
  function refuge(): Spot {
    if (!covered(world.home.x, world.home.y)) return world.home;
    if (!taken(cat.x, cat.y)) return { x: cat.x, y: cat.y };
    const edge = 14 * world.scale, step = 20 * world.scale;
    let best = world.home, low = Infinity;
    for (let x = edge; x <= world.width - edge; x += step) {
      const d = Math.abs(x - cat.x);
      if (d < low && !taken(x, world.ground)) { low = d; best = { x, y: world.ground }; }
    }
    return best;
  }

  function face(dx: number, dy: number, turn = false) {
    const a = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    if (!turn && cat.heading !== null && Math.abs(((a - cat.heading * 45 + 540) % 360) - 180) < 32) return;
    cat.heading = Math.round(a / 45) % 8;
    [cat.dir, cat.flip] = DIRS[cat.heading];
  }
  const lookAt = () => { const dx = toy.x - cat.x; if (Math.abs(dx) > 20) { cat.flip = dx < 0; cat.heading = null; } };

  function go(mood: Mood) {
    cat.mood = mood; cat.t = 0; cat.held = 0; cat.z = 0;
    if (mood === "idle" || mood === "proud" || mood === "tired" || mood === "petted") cat.vx = cat.vy = 0;
  }
  const settle = () => { cat.seen = { x: toy.x, y: toy.y }; };

  /** Is there something worth chasing? */
  const tempted = () => now >= quiet && !world.calm && toy.on && (!cat.worn || toy.dot) && !near()
    && Math.hypot(toy.x - cat.seen.x, toy.y - cat.seen.y) >= (cat.mood === "sleep" ? 60 : 16);
  /** Every quiet moment asks him that. */
  function react() {
    if (!tempted()) return false;
    const spot = findSpot();
    if (!spot || Math.hypot(spot.x - cat.x, spot.y - cat.y) < 8 * world.scale) { settle(); return false; }
    cat.bang = now; cat.atHome = false; cat.batted = false; cat.rest = 0; cat.washed = false; cat.say = "";
    if (now - cat.hot < 1.4) chase(); // still in the mood
    else { lookAt(); go("notice"); }
    return true;
  }
  function runTo(spot: Spot, home = false) {
    cat.spot = spot; cat.goingHome = home;
    face(spot.x - cat.x, spot.y - cat.y, true); go("run");
  }
  function aim() {
    const spot = findSpot();
    cat.aim = { x: toy.x, y: toy.y, steady: now - toy.moved > 0.16 };
    if (spot) cat.spot = spot;
    return !!spot;
  }
  function chase() { if (aim()) runTo(cat.spot); else { settle(); go("watch"); } }
  function goHome() {
    const spot = refuge();
    cat.atHome = false;
    if (Math.hypot(spot.x - cat.x, spot.y - cat.y) > 5) return runTo(spot, true);
    cat.spot = spot;
    arriveHome();
  }
  function arriveHome() {
    cat.x = cat.spot.x; cat.y = cat.spot.y; cat.goingHome = false;
    cat.atHome = inPlace();
    cat.rest = 0; cat.washed = false; cat.nextPat = 0.5; cat.flip = false;
    if (toy.on) settle();
    go("idle");
  }
  function arrive() {
    if (cat.aim) cat.seen = { x: cat.aim.x, y: cat.aim.y };
    // Every catch costs him. After a few in a row he flops down and wants his head pat first.
    // A tap on a phone is a call, so it never tires him.
    if (!toy.dot && (cat.energy -= 0.2) < 0.35) return wearOut();
    go("proud"); cat.hot = now; cat.rest = 0;
    if (!react()) lookAt();
  }
  function wearOut() { cat.worn = true; settle(); go("tired"); }
  function leap(air: number) {
    const dx = cat.spot.x - cat.x, dy = cat.spot.y - cat.y, l = Math.hypot(dx, dy) || 1;
    if (l > 6) face(dx, dy, true);
    go("pounce");
    cat.hop = { from: { x: cat.x, y: cat.y }, air };
    cat.vx = (dx / l) * 110 * world.scale; cat.vy = (dy / l) * 77 * world.scale;
  }
  function puff(n: number, life = 0.45) {
    const s = world.scale;
    if (!world.calm) while (n--) bits.push({ kind: "dust", x: cat.x + rand(-8, 8) * s, y: cat.y - rand(0, 2) * s, vx: rand(-13, 13) * s - cat.vx * 0.1, vy: rand(-11, -2) * s, t: 0, life: rand(life / 2, life) });
  }
  /** Right and left in turn: over his head at home, and beside it when he is out, because Buddy's hand may lie on it. */
  function heart() {
    if (world.calm) return;
    const s = world.scale, side = (bits.at(-1)?.x ?? 0) > cat.x ? -1 : 1, [x, y] = cat.atHome ? [rand(1, 9), 25] : [rand(10, 14), 21];
    bits.push({ kind: "heart", x: cat.x + side * x * s, y: cat.y - y * s, vx: side * rand(0, 3) * s, vy: -11 * s, t: 0, life: 1.2 });
  }

  function run(dt: number) {
    const s = world.scale, steady = now - toy.moved > 0.16;
    if (!cat.goingHome) {
      if (!toy.on) return goHome(); // the pointer went into a window
      const a = cat.aim;
      if ((!a || Math.abs(toy.x - a.x) > 6 || Math.abs(toy.y - a.y) > 6 || a.steady !== steady) && !aim()) return goHome();
      if (!toy.dot && (cat.energy -= dt / 6) <= 0) return wearOut(); // too far. Never mind.
    } else if (react()) return;
    const dx = cat.spot.x - cat.x, dy = cat.spot.y - cat.y, d = Math.hypot(dx, dy);
    if (!cat.goingHome && steady && d < LEAP * s && d > 4) { cat.slide = d > 13 * s; return leap(0.3); }
    if (d < 5) {
      if (cat.goingHome) return arriveHome();
      return steady ? arrive() : hold(dt);
    }
    const next = ahead(dt, SPEED * (cat.goingHome ? 0.45 : 1));
    if (!steady && !cat.goingHome) { // never run over a moving pointer
      const g = gapTo(next.x, next.y);
      if (g < 12 && g < gapTo(cat.x, cat.y)) return hold(dt);
    }
    stride(next, dt);
  }
  /** Speeds up towards his spot. Gives back where that takes him. */
  function ahead(dt: number, speed: number): Spot {
    const s = world.scale, dx = cat.spot.x - cat.x, dy = cat.spot.y - cat.y, d = Math.hypot(dx, dy) || 1;
    const top = speed * s * Math.min(1, d / 26 + 0.25);
    const wx = (dx / d) * top - cat.vx, wy = (dy / d) * top - cat.vy, wl = Math.hypot(wx, wy) || 1, push = Math.min(wl, ACCEL * s * dt);
    cat.vx += (wx / wl) * push; cat.vy += (wy / wl) * push;
    return Math.hypot(cat.vx, cat.vy) * dt > d ? cat.spot : { x: cat.x + cat.vx * dt, y: cat.y + cat.vy * dt };
  }
  function stride({ x, y }: Spot, dt: number) {
    const s = world.scale, v = Math.hypot(cat.vx, cat.vy);
    cat.held = 0;
    cat.x = clamp(x, 10 * s, world.width - 10 * s); cat.y = clamp(y, 26 * s, world.ground);
    if (v > 20) face(cat.vx, cat.vy);
    cat.phase += (v * dt) / (STRIDE * s);
    if (v > 100 * s && random() < dt * 14) puff(1, 0.3);
  }
  /** The pointer is right there but still moving: stay low and wiggle. */
  function hold(dt: number) {
    cat.held += dt; cat.vx *= 0.7; cat.vy *= 0.7;
    if (cat.held > 0.12) face(toy.x - cat.x, toy.y - (cat.y - 14 * world.scale));
  }

  function rest(dt: number) {
    if (react()) return;
    if (covered(cat.x, cat.y) && !cat.atHome) return goHome(); // a window opened on top of him
    if (inTheWay() && now - toy.moved > 0.12 && now - cat.movedOff > 1) {
      cat.movedOff = now; settle(); // so he doesn't turn round half-way
      return goHome();
    }
    if (cat.mood === "watch") { if (cat.t > 1) go("idle"); return; }
    if (cat.mood === "proud") {
      if (!cat.batted && cat.t > 0.35 && toy.on && gapTo(cat.x, cat.y) < (GAP + 15) * world.scale) { cat.batted = true; return go("bat"); }
      if (cat.t > 1.1) { cat.batted = false; go("idle"); }
      return;
    }
    if (now - toy.moved > 0.4 || !toy.on) cat.rest += dt;
    if (!cat.atHome && cat.rest > 1.5) {
      const spot = refuge();
      // He may have only got up and never left, so being home already still counts as going home.
      if (spot === world.home || Math.hypot(spot.x - cat.x, spot.y - cat.y) > 5) return goHome();
    }
    if (cat.atHome && cat.rest > cat.nextPat) return go("petted");
    if (world.calm) return;
    if (!cat.washed && cat.rest > NAP * 0.35) { cat.washed = true; return go("wash"); }
    if (cat.rest > NAP) go("yawn");
  }

  const errands = createErrands({
    cat, go, heart, puff,
    get now() { return now; }, get scale() { return world.scale; }, get width() { return world.width; }, get ground() { return world.ground; },
    get home() { return world.home; }, get pointer() { return gaze; },
    wake(at) {
      Object.assign(cat, { y: cat.y - cat.z, atHome: false, goingHome: false, batted: false, washed: false, aim: null, rest: 0, say: "", hot: -9, bang: -9, vx: 0, vy: 0, heading: null }); // he may be in the air
      if (Math.abs(at.x - cat.x) > 20) cat.flip = at.x < cat.x;
      go("notice");
    },
    run(dt, speed) {
      if (Math.hypot(cat.spot.x - cat.x, cat.spot.y - cat.y) > 5) { stride(ahead(dt, speed), dt); return false; }
      cat.x = cat.spot.x; cat.y = cat.spot.y;
      return true;
    },
    leave(seconds) { quiet = now + seconds; settle(); cat.rest = 0; goHome(); },
  });

  function update(dt: number) {
    const s = world.scale;
    cat.t += dt;
    cat.blink -= dt; if (cat.blink < -0.13) cat.blink = rand(1.4, 4.5);
    if (cat.mood !== "run" || cat.goingHome) cat.energy = Math.min(1, Math.max(0, cat.energy) + dt / 22);
    // Rested, and back in his place unless there is no way home.
    if (cat.energy > 0.95 && (cat.atHome || cat.rest > 3)) cat.worn = false;
    if (errands.kind) return errands.step(dt);
    switch (cat.mood) {
      case "idle": case "watch": case "proud": return rest(dt);
      case "tired": if (cat.t > 1.6) { go("idle"); cat.rest = 1.2; } return;
      case "petted":
        if (react()) return;
        if (!cat.atHome) return go("idle");
        // With reduced motion the hand simply stays on his head.
        if (!world.calm && cat.t > STROKE * 3) { go("idle"); cat.nextPat = cat.rest + rand(12, 16); }
        return;
      case "bat": if (!react() && cat.t > 0.95) { go("proud"); cat.t = 0.4; } return;
      case "wash": if (!react() && cat.t > 2.2) go("idle"); return;
      case "yawn": if (!react() && cat.t > 1.5) { go("sleep"); cat.nextZ = 0.6; } return;
      case "sleep":
        if (react()) return;
        if (covered(cat.x, cat.y) && !cat.atHome) return goHome();
        if (cat.t > cat.nextZ) { cat.nextZ = cat.t + 1.6; bits.push({ kind: "z", x: cat.x - 2 * s, y: cat.y - 15 * s, vx: 2.3 * s, vy: -5.3 * s, t: 0, life: 2.2 }); }
        return;
      case "notice": if (cat.t > NOTICE) { face(toy.x - cat.x, toy.y - (cat.y - 14 * s), true); go("crouch"); } return;
      case "crouch":
        if (!toy.on) return go("idle");
        face(toy.x - cat.x, toy.y - (cat.y - 14 * s), true);
        if (cat.t > CROUCH) chase();
        return;
      case "run": return run(dt);
      case "pounce": {
        const p = Math.min(1, cat.t / cat.hop.air), { from } = cat.hop;
        cat.x = from.x + (cat.spot.x - from.x) * p; cat.y = from.y + (cat.spot.y - from.y) * p;
        cat.z = Math.sin(p * Math.PI) * HIGH * s;
        if (p < 1) return;
        cat.z = 0;
        if (!cat.slide) return arrive();
        puff(5); go("skid");
        return;
      }
      case "skid": { // no brakes
        const f = Math.max(0, 1 - cat.t / 0.42);
        const x = clamp(cat.x + cat.vx * f * dt, 12 * s, world.width - 12 * s), y = clamp(cat.y + cat.vy * f * dt, 29 * s, world.ground);
        if (taken(x, y)) cat.t = 1; else { cat.x = x; cat.y = y; }
        if (random() < dt * 40) puff(1);
        if (cat.t < 0.5) return;
        if (toy.on && gapTo(cat.x, cat.y) < 6 && aim()) { cat.slide = false; return leap(0.24); }
        return arrive();
      }
      case "love": case "huff":
        if (cat.mood === "love" && cat.t > cat.nextHeart) { cat.nextHeart += 0.32; heart(); }
        if (cat.t > (cat.mood === "love" ? 1.7 : 1.4)) { cat.say = ""; go("idle"); }
    }
  }

  return {
    /** The pointer moved over the open desktop. `hover` is the button or link under it. */
    point(x: number, y: number, hover: Box | null = null, dot = false) {
      if (dot) { // a tap is a call
        cat.seen = { x: -999, y: -999 }; quiet = 0;
        if (errands.kind) { errands.stop(); go("idle"); }
      }
      Object.assign(toy, { x: clamp(x, 0, world.width), y: clamp(y, 0, world.ground), on: true, dot, hover, moved: dot ? now - 1 : now });
      Object.assign(gaze, { x, y, at: now });
    },
    /** It went into a window, or left the page. He only watches. */
    ignore(x?: number, y?: number) {
      toy.on = false; toy.hover = null;
      Object.assign(gaze, x !== undefined && y !== undefined ? { x, y, at: now } : { x: -999, y: -999, at: -9 });
    },
    carry(seat: Seat) { if (!world.calm) errands.carry(seat); },
    opened(shade: Shade) { if (!world.calm) errands.opened(shade); },
    shade: errands.shade,
    /** The chat opens, so he has nothing to do out there. */
    comeHome() { if (errands.kind) { errands.stop(); goHome(); } },
    /** True while he is still on his way to a tapped spot. */
    get hunting() { return toy.on && toy.dot && !errands.kind && MOVES.includes(cat.mood); },
    touches(x: number, y: number) {
      const s = world.scale, lying = cat.mood === "sleep" || cat.mood === "flat";
      return Math.abs(x - cat.x) < (lying ? 18 : 12) * s && y > cat.y - cat.z - (lying ? 16 : 29) * s && y < cat.y + 2 * s;
    },
    pet() {
      if (errands.pet()) return;
      cat.pets = now - cat.petAt < 2.6 ? cat.pets + 1 : 1; cat.petAt = now; cat.rest = 0; cat.bang = -9; cat.goingHome = false;
      cat.atHome = inPlace(); // he may have pricked up his ears already, but he stays
      cat.nextPat = Math.max(cat.nextPat, 0.5); // Buddy's arm has to come back from the rock first
      const cross = cat.pets >= 4;
      cat.say = cross ? HUFF : LOVE[(cat.pets - 1) % LOVE.length];
      cat.nextHeart = 0.05; cat.vx = cat.vy = 0;
      if (cross) cat.petAt = -9;
      go(cross ? "huff" : "love");
    },
    resize(next: World) {
      const moved = next.home.x !== world.home.x || next.home.y !== world.home.y;
      if (moved) cat.aim = null; // the place he runs to may be off the screen now
      world = next;
      if (cat.atHome && moved && cat.mood !== "run") { cat.x = next.home.x; cat.y = next.home.y; }
      cat.x = clamp(cat.x, 10 * next.scale, Math.max(10 * next.scale, next.width - 10 * next.scale)); cat.y = Math.min(cat.y, next.ground);
      if (cat.goingHome) cat.spot = refuge();
      if (next.calm && errands.kind) { errands.stop(); goHome(); }
    },
    step(dt: number) {
      now += dt;
      update(dt);
      for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; }
      bits = bits.filter((b) => b.t < b.life);
    },
    view(): View {
      const s = world.scale, lx = gaze.x - cat.x, ly = gaze.y - (cat.y - 18 * s), awake = now - gaze.at < 5;
      let gx = awake && Math.abs(lx) > 12 * s ? Math.sign(lx) : 0;
      const gy = awake ? (ly < -17 * s ? -1 : ly > 15 * s ? 1 : 0) : 0;
      if (cat.flip) gx = -gx;
      const tail = Math.floor(cat.t * 5) % 4;
      const lazyTail = world.calm || Math.sin(now * 1.3) < 0.2 ? 0 : tail;
      const errand = errands.view();
      const [name, f, x, y]: [OyenMove | OyenPose, number, number, number] = errand ? [errand.name, errand.f, errand.gx, errand.gy] : (() => {
        switch (cat.mood) {
          case "idle": return [cat.blink < 0 ? "blink" : "sit", lazyTail, gx, gy];
          case "watch": case "notice": return ["notice", 0, gx, gy];
          case "proud": return ["proud", tail, gx || 1, 0];
          case "tired": return cat.t < 0.9 ? ["yawn", cat.t < 0.2 ? 0 : 1, 0, 0] : ["blink", 0, 0, 0];
          case "bat": return ["bat", Math.floor(cat.t * 9) % 2, 1, gy];
          case "wash": { const k = Math.floor(cat.t * 6); return ["wash", k % 13 < 7 ? k % 2 : 4 + (k % 2), 0, 0]; }
          case "yawn": return ["yawn", cat.t < 0.3 ? 0 : cat.t < 1.15 ? 1 : 2, 0, 0];
          case "sleep": return ["sleep", Math.floor(cat.t * 0.9) % 2, 0, 0];
          case "petted": return ["petted", world.calm ? 0 : Math.floor((cat.t / STROKE) * 2) % 2, 0, 0];
          case "love": return ["love", Math.floor(cat.t * 6) % 2, 0, 0];
          case "huff": return ["huff", Math.floor(cat.t * 7) % 2, 0, 0];
          case "crouch": return ["crouch", Math.floor(cat.t * 16) % 2, 0, 0];
          case "run": return cat.held > 0.12 ? ["crouch", Math.floor(now * 16) % 2, 0, 0] : ["run", Math.floor(cat.phase) % 6, 0, 0];
          case "pounce": return ["pounce", cat.t < cat.hop.air * 0.62 ? 0 : 1, 0, 0];
          case "skid": return ["skid", Math.floor(cat.t * 16) % 2, 0, 0];
          default: return ["sit", 0, gx, gy]; // errands.ts draws the rest
        }
      })();
      const startled = now - cat.bang < 0.75 && ["notice", "crouch", "run"].includes(cat.mood) ? now - cat.bang : null;
      const hand = !cat.atHome || cat.mood === "love" || cat.mood === "huff" ? null
        : cat.mood === "petted" ? "stroke" : cat.mood === "sleep" ? "belly" : "head";
      return { x: cat.x, y: cat.y, z: cat.z, flip: cat.flip, hand, startled, say: cat.say, bits, mood: cat.mood, t: cat.t, name, f, dir: cat.dir, gx: x, gy: y, arm: errands.arm, lifted: errands.lifted };
    },
    /** One of Buddy's scenes puts him down here. He has already sat still for `sat` seconds, and nothing is worth chasing for the next `hush`. */
    place({ x, y }: Spot, sat: number, hush: number) {
      errands.stop();
      Object.assign(cat, { x, y, goingHome: false, flip: false, heading: 2, rest: sat, nextPat: sat + 0.2, washed: false, say: "", hot: -9 }); // and has calmed down, so he notices the pointer before he runs
      cat.atHome = inPlace();
      quiet = now + hush; bits = [];
      go("idle"); rest(0); // he goes on at once
    },
    /** `restless`: he wants to get up, also out of one of Buddy's scenes. A tap calls him anyway. */
    get state() {
      const { kind: errand, rides, side } = errands;
      return { mood: cat.mood, x: cat.x, y: cat.y, atHome: cat.atHome, goingHome: cat.goingHome, restless: !errand && (inTheWay() || (!toy.dot && tempted())), energy: cat.energy, gap: gapTo(cat.x, cat.y), errand, rides, side };
    },
  };
}
