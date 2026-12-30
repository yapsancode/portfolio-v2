/**
 * What Oyen does when the visitor moves an icon or opens something. Tough outside, soft at home:
 * he climbs into the icon and waits to be driven around. He looks out from behind the window to see what was opened.
 * And when that window moves away or closes, he lies there with his eyes shut and is sure that nobody can see him.
 *
 * One errand at a time, and the newest always wins. The pointer doesn't distract him, and it never tires him.
 */
import type { OyenPose } from "@/lib/oyen/sprites";
import { apart, behind, clamp, flatBox, hideout, hit, lookout, showing, under, type Box, type Edge, type Lookout, type Spot } from "./places";
import type { Mood } from "./roam";

/** An icon he can sit in: where his paws are, the height of the side he hangs his arm over, and whether it is being dragged.
    `beside`: he is not in it but leans against its left (-1) or right (1) side, with his arm on it. */
export type Seat = Spot & { id: string; edge: number; held: boolean; beside: -1 | 0 | 1 };
/** The window he is curious about, or null once it is gone, what else would hide him, and whether a button is pressed. */
export type Shade = { id: string; box: Box | null; others: Box[]; held: boolean };

/** What he needs from the rest of himself. */
type Body = {
  cat: Spot & { z: number; vx: number; vy: number; mood: Mood; t: number; flip: boolean; spot: Spot; hop: { from: Spot; air: number } };
  readonly now: number;
  readonly scale: number;
  readonly width: number;
  readonly ground: number;
  readonly home: Spot;
  readonly pointer: Spot;
  go(mood: Mood): void;
  /** Whatever he was doing is over. He looks at this place, with his ears up. */
  wake(at: Spot): void;
  /** Runs towards his spot. True when he is there. */
  run(dt: number, speed: number): boolean;
  heart(): void;
  puff(n: number): void;
  /** Off home. For so many seconds the pointer is not worth chasing. */
  leave(quiet: number): void;
};
/** `speed` and `dx` are smoothed, because nobody drags in a straight line. */
type Ride = { seat: Seat; at: number; speed: number; dx: number; windy: boolean; calm: number; parked: number; tap: number; loved: number; out: boolean };
type Peek = {
  shade: Shade; box: Box; at: Lookout; deep: number;
  /** He has seen most of it already, and the pointer made him duck. */
  again: boolean; ducked: boolean; away: number;
  /** For how long the window has not moved, how long ago he was caught (or null), how often, and whether he crawls back under it. */
  still: number; caught: number | null; times: number; crawls: boolean;
};

// Seconds, and drawn pixels.
const NOTICE = 0.25, SPEED = 330, LEAP = 46, AIR = 0.28, HIGH = 15;
/** How long he waits in a parked icon, and behind a window. */
const WAIT = 8, PATIENCE = 20;
/** How far he is behind the edge of a window: out of sight, only his ears, and up to his eyes. */
const GONE = 36, EARS = 22, EYES = 15;
const CRAWL = 34, NEAR = 75;
const drift = (from: number, to: number, by: number) => (Math.abs(to - from) <= by ? to : from + Math.sign(to - from) * by);

export function createErrands(body: Body) {
  const { cat, go } = body;
  let ride: Ride | null = null, peek: Peek | null = null;
  let leans = false; // against the icon, not in it

  function start(at: Spot) { ride = peek = null; body.wake(at); }
  function leave(quiet: number) { ride = peek = null; body.leave(quiet); }
  const halt = () => { cat.vx = cat.vy = 0; };
  function leap(to: Spot) {
    halt();
    cat.hop = { from: { x: cat.x, y: cat.y }, air: AIR }; cat.spot = to;
    if (Math.abs(to.x - cat.x) > 4) cat.flip = to.x < cat.x;
    go("pounce");
  }
  /** True when he lands. The place may move meanwhile. */
  function fly(to: Spot) {
    const p = Math.min(1, cat.t / AIR), { from } = cat.hop;
    cat.x = from.x + (to.x - from.x) * p; cat.y = from.y + (to.y - from.y) * p;
    cat.z = Math.sin(p * Math.PI) * HIGH * body.scale;
    return p === 1;
  }
  /** Out of the icon, on the side where home is. */
  function beside(): Spot {
    const s = body.scale, side = body.home.x < cat.x ? -1 : 1;
    return { x: Math.max(12 * s, Math.min(body.width - 12 * s, cat.x + side * 28 * s)), y: Math.min(body.ground, cat.y + 8 * s) };
  }

  /* ---- the ride ---- */
  function riding(dt: number, r: Ride) {
    const { seat } = r, s = body.scale;
    if (cat.mood === "notice") { if (cat.t > NOTICE) go("run"); return; }
    if (cat.mood === "run") {
      cat.spot = seat;
      if (apart(cat, seat) < LEAP * s) leap(seat); else body.run(dt, SPEED);
      return;
    }
    if (cat.mood === "pounce") {
      if (!fly(r.out ? cat.spot : seat)) return;
      if (r.out) return leave(0);
      leans = !!seat.beside;
      cat.flip = seat.beside ? seat.beside > 0 : seat.x > body.width / 2; // he looks to where there is more to see
      Object.assign(r, { parked: 0, tap: body.now + 1, speed: 0, dx: 0, windy: false });
      go("ride");
    }
    // He comes up from behind the icon. At the top of the screen there is less room for his ears.
    const low = seat.beside ? 0 : cat.t < 0.1 ? 13 : cat.t < 0.16 ? 8 : cat.t < 0.22 ? 3 : 0;
    cat.x = seat.x; cat.y = Math.max(seat.y + low * s, 29 * s);
    r.parked = seat.held ? 0 : r.parked + dt;
    if (r.loved > 0) { // a stroke. He is not that tough
      const before = Math.floor(r.loved / 0.32);
      r.loved -= dt; r.parked = 0;
      if (Math.floor(r.loved / 0.32) !== before) body.heart();
    }
    if (r.parked > WAIT) { r.out = true; leap(beside()); }
    else if (!r.windy && body.now > r.tap + 0.5) r.tap = body.now + 3; // and again: he is waiting
  }
  /** The icon has moved, or not. */
  function drive(r: Ride, seat: Seat) {
    const dt = body.now - r.at, s = body.scale, moves = cat.mood === "ride" && seat.beside !== r.seat.beside;
    if (dt > 0) {
      const dx = (seat.x - r.seat.x) / s / dt, dy = (seat.y - r.seat.y) / s / dt, by = Math.min(1, dt * 14);
      r.speed += (Math.hypot(dx, dy) - r.speed) * by; r.dx += (dx - r.dx) * by;
      r.at = body.now;
      if (cat.mood === "ride" && !seat.beside && Math.abs(r.dx) > 40 && r.speed > 60) cat.flip = r.dx < 0;
      if (r.speed > 130 && r.dx * seat.beside <= 0) { r.windy = true; r.calm = 0; } // not with the wind from behind
      else if (r.windy && r.speed < 45 && (r.calm += dt) > 0.12) { r.windy = false; r.tap = body.now + 0.15; } // here is fine
    }
    r.seat = seat;
    if (moves) leap(seat); // it was dropped where he doesn't fit, or fits again
  }

  /* ---- behind the window ---- */
  const room = ({ others }: Shade, box: Box) => lookout(box, others, body.width, body.scale);
  const differs = (a: Box, b: Box) => Math.max(Math.abs(a.l - b.l), Math.abs(a.t - b.t), Math.abs(a.r - b.r), Math.abs(a.b - b.b)) > 3;
  function settle(p: Peek, box: Box, at: Lookout, mood: "peek" | "hide") {
    Object.assign(p, { box, at, deep: GONE, away: 0, caught: null, crawls: false });
    Object.assign(cat, behind(at, GONE, body.scale)); cat.flip = at.edge !== "left"; // his tail stays behind the window
    halt();
    go(mood);
  }
  function peeking(dt: number, p: Peek) {
    const { box, others } = p.shade, s = body.scale;
    if (cat.mood === "ride") { if (cat.t > NOTICE) leap(beside()); return; } // he was in an icon
    if (cat.mood === "pounce") { if (fly(cat.spot)) go("run"); return; }
    if (cat.mood === "flat") return lying(dt, p);
    if (cat.mood === "notice" || cat.mood === "run") {
      const at = box && room(p.shade, box);
      if (!at) return leave(1); // it is gone already, or there is no room
      if (cat.mood === "notice") { if (cat.t > NOTICE) go("run"); return; }
      const { x, y } = behind(at, GONE, s);
      cat.spot = { x: clamp(x, 10 * s, body.width - 10 * s), y: Math.min(y, body.ground) }; // a low window reaches below the taskbar
      if (body.run(dt, SPEED)) settle(p, box, at, "peek");
      return;
    }
    if (!box || differs(box, p.box)) return drop(p);
    const { x, y } = behind(p.at, EYES, s), { pointer } = body, head: Box = { l: x - 11 * s, t: y - 28 * s, r: x + 11 * s, b: y - EYES * s };
    const pointed = hit({ l: pointer.x, t: pointer.y, r: pointer.x + 1, b: pointer.y + 1 }, head, 12 * s);
    if (cat.mood === "peek") {
      if (pointed && cat.t > 0.2) { p.ducked = true; p.away = 0; return go("hide"); }
      p.deep = drift(p.deep, cat.t > (p.again ? 0.15 : 0.75) ? EYES : EARS, 60 * dt);
      if (cat.t > (p.again ? 2 : 4)) { p.ducked = false; go("hide"); }
    } else {
      p.deep = drift(p.deep, EARS, 220 * dt);
      p.away = pointed ? 0 : p.away + dt;
      if (p.ducked && p.away > 1.2) { p.again = true; go("peek"); }
      else if (cat.t > PATIENCE || showing(head, others) < 0.5) return leave(1);
    }
    Object.assign(cat, behind(p.at, p.deep, s));
  }
  /** The window moves or is gone, so he throws himself flat. Behind a moving window nobody sees where. */
  function drop(p: Peek) {
    const { box, others } = p.shade, was = p.box, s = body.scale;
    if (box) {
      const dx = box.l + box.r - was.l - was.r, dy = box.t + box.b - was.t - was.b;
      const edge: Edge = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "right" : "left") : dy > 0 ? "top" : "bottom";
      Object.assign(cat, hideout(box, edge, cat, others, s)); cat.flip = edge === "left";
      p.box = box;
    } else {
      Object.assign(cat, under(was, cat, s)); cat.flip = false;
    }
    Object.assign(p, { still: 0, caught: null, crawls: false });
    go("flat");
    if (!box) lying(0, p);
  }
  function lying(dt: number, p: Peek) {
    const { box, others, held } = p.shade, s = body.scale, seen = showing(flatBox(cat, cat.flip, s), box ? [box, ...others] : others);
    p.still = box && differs(box, p.box) ? 0 : p.still + dt;
    if (box) p.box = box;
    if (p.caught === null) {
      if (seen > 0.35) { p.caught = 0; p.times++; }
      else if (!box) return leave(1); // nobody can see him here
      else if (!held && p.still > 0.5) { // that was close. Back to his place
        const at = room(p.shade, box);
        if (at) settle(p, box, at, "hide"); else leave(1);
      }
      return;
    }
    p.caught += dt;
    if (box && seen < 0.05) { p.caught = null; p.crawls = false; p.still = 0; return; }
    if (box && held) { p.caught = Math.min(p.caught, 0.6); return; } // as long as it goes on, he keeps his eyes shut
    const back = box && under(box, cat, s), far = back ? apart(back, cat) : Infinity;
    if (!p.crawls && back && p.caught > 1.5 && p.caught < 2 && p.times < 3 && far < NEAR * s) {
      p.crawls = true;
      if (Math.abs(back.x - cat.x) > 2) cat.flip = back.x > cat.x; // head first
    }
    if (p.crawls && back) {
      const step = Math.min(1, (CRAWL * s * dt) / (far || 1));
      cat.x += (back.x - cat.x) * step; cat.y += (back.y - cat.y) * step;
    } else if (p.caught > 3.4) leave(4);
  }

  /** How he looks, or null if that is the same as always. */
  function view(): { name: OyenPose; f: number; gx: number; gy: number } | null {
    const pose = (name: OyenPose, f = 0, gx = 0, gy = 0) => ({ name, f, gx: cat.flip ? -gx : gx, gy }), { t } = cat;
    if (cat.mood === "ride") {
      const sits = leans ? "lean" : "ride";
      if (!ride) return pose(sits, 7);
      if (!leans && t < 0.16) return pose(sits, 10);
      if (ride.loved > 0) return pose(sits, 8 + (Math.floor(ride.loved * 5) % 2));
      if (ride.windy) return pose(sits, 5 + (Math.floor(t * 9) % 2));
      return pose(sits, t % 3.1 > 2.95 ? 4 : t % 5 < 2.4 ? Math.floor(t * 4) % 4 : 0);
    }
    if (cat.mood === "flat" && peek) {
      const { caught, crawls, times, shade } = peek;
      if (crawls && shade.box && !shade.held) return pose("flat", 3 + (Math.floor(t * 5) % 2));
      if (caught === null || caught < 0.5) return pose("flat", times && caught === null ? 1 : 0);
      if (caught > 2.9) return pose("notice"); // well then
      return pose("flat", caught > 2.2 ? 2 : 1);
    }
    if ((cat.mood === "peek" || cat.mood === "hide") && peek) {
      const { at: { edge }, again } = peek, look = again ? 0 : t;
      if (look > 2 && look < 2.9) return pose("notice"); // at you
      return edge === "top" ? pose("notice", 0, (Math.floor(t / 0.45) % 3) - 1, 1) : pose("notice", 0, edge === "right" ? -1 : 1, Math.floor(t / 0.6) % 2);
    }
    return null;
  }

  return {
    get kind() { return ride ? "ride" as const : peek ? "peek" as const : null; },
    /** An icon is dragged, or he is in it and it may have moved. */
    carry(seat: Seat) {
      if (ride?.seat.id === seat.id && !(ride.out && seat.held)) return drive(ride, seat);
      if (!seat.held) return;
      start(seat);
      ride = { seat, at: body.now, speed: 0, dx: 0, windy: false, calm: 0, parked: 0, tap: 0, loved: 0, out: false };
    },
    /** The visitor has opened something in this window. */
    opened(shade: Shade) {
      if (!shade.box) return;
      if (peek && peek.shade.id === shade.id && cat.mood !== "flat") {
        peek.shade = shade;
        if (cat.mood === "hide" && !peek.ducked) { peek.again = true; go("peek"); }
        return;
      }
      const inIcon = ride && cat.mood === "ride";
      start({ x: (shade.box.l + shade.box.r) / 2, y: shade.box.t });
      if (inIcon) go("ride");
      peek = { shade, box: shade.box, at: { edge: "top", x: 0, y: 0 }, deep: GONE, again: false, ducked: false, away: 0, still: 0, caught: null, times: 0, crawls: false };
    },
    /** Where that window is now. */
    shade(shade: Shade) { if (peek?.shade.id === shade.id) peek.shade = shade; },
    step(dt: number) { if (ride) riding(dt, ride); else if (peek) peeking(dt, peek); },
    /** The visitor strokes him. In an icon he stays where he is, and behind a window he ducks. Anywhere else the errand is over. */
    pet() {
      if (ride && cat.mood === "ride") { ride.loved = 1.7; return true; }
      if (peek && (cat.mood === "peek" || cat.mood === "hide")) { peek.ducked = true; peek.away = 0; if (cat.mood === "peek") go("hide"); return true; }
      ride = peek = null;
      return false;
    },
    /** Over, wherever he is. */
    stop() { ride = peek = null; },
    view,
    /** His arm over the side: which frame, and where. */
    get arm() {
      if (!ride || cat.mood !== "ride" || cat.t < 0.42) return null;
      const tap = body.now - ride.tap;
      return { f: ride.windy ? 2 : tap > 0 && tap < 0.48 && Math.floor(tap / 0.12) % 2 === 0 ? 1 : 0, x: cat.x - 3 * ride.seat.beside * body.scale, y: ride.seat.edge };
    },
    /** He is in an icon that is being dragged, so he is above the windows too. */
    get lifted() { return !!ride && !ride.out && ride.seat.held && (cat.mood === "ride" || cat.mood === "pounce"); },
    /** Behind a window: he looks round its left side, over the top, or round the right side. */
    get side() { const edge = peek && (cat.mood === "peek" || cat.mood === "hide") ? peek.at.edge : "top"; return edge === "left" ? -1 : edge === "right" ? 1 : 0; },
    /** Which icon he is in. */
    get rides() { return ride && cat.mood === "ride" ? ride.seat.id : null; },
  };
}
