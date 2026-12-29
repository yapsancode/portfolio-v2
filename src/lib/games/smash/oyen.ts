/**
 * Oyen's small part in Smash the Desktop. He lives on top of the taskbar, watches the hammer,
 * is always somewhere else when it lands, and thinks this is his doing.
 *
 * He only looks at the game. Nothing in the game asks where he is, so he can never be hit,
 * score a point or take a press, and whatever is behind him takes the blow.
 */
import { OYEN, OYEN_FRAMES, drawOyen, oyenFrame, type Heading, type OyenMove, type OyenPose } from "@/lib/oyen/sprites";

type Box = { l: number; t: number; r: number; b: number };
type Point = { x: number; y: number };
type Thing = Point & { kind: string; w: number; h: number; age: number };
type Shard = Point & { vx: number; vy: number };

/** What he can see. The engine hands him a fresh one every frame. */
export type Around = {
  state: "title" | "play" | "end" | "result";
  /** Seconds in this state. */
  t: number;
  /** Which ending, and when the statue's pointer has pressed its button. */
  tier: number; actsAt: number;
  W: number; D: number; floor: number;
  /** The two buttons at the top of the page. */
  header: Box[];
  things: Thing[]; shards: Shard[];
  /** How high the rubble is, for every 6 px of taskbar. */
  heap: number[];
  calm: boolean;
  /** `live` while it can hurt, `fresh` while it is still worth a look. */
  hammer: Point & { live: boolean; fresh: boolean };
  /** Left and right of the statue where he meets the taskbar, and his right shoulder. */
  base: [number, number]; shoulder: [number, number];
  window: Box | null;
  /** The last words of the worst ending, so he does not sleep on them. */
  words: Box | null;
};

type Act = "idle" | "notice" | "jolt" | "proud" | "bat" | "wash" | "yawn" | "sleep" | "watch" | "run" | "leap" | "skid";
type Hop = Point & { air: number; high: number };

const RESTING = new Set<Act>(["idle", "notice", "jolt", "proud", "bat", "wash", "yawn", "sleep", "watch"]);
const Z = ["kkkk", "..k.", ".k..", "kkkk"];
const HAMMER = 26;                       // half the hammer's head, with a little air
const WIDE = 11, TALL = 28;              // his size when he sits: half his width, and his height
const REACH = 22;                        // his tail, and all of him asleep: this far from his paws, so the screen edge never cuts him
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function makeOyen() {
  let see: Around | null = null, was = "", now = 0;
  let S = 2, K = 2 / 3;                  // screen pixels to each drawn pixel, and his speed at that size
  let x = 0, y = 0, z = 0, vx = 0;       // his paws, his height above them, his speed along the taskbar
  let act: Act = "idle", t = 0, dir: Heading = "S", flip = false, stride = 0;
  let perched = false, goal = 0, hurry = false;
  let hops: Hop[] = [], from: Point = { x: 0, y: 0 };
  let blink = 2, calmFor = 0, washed = false, batAt = 1, hidden = 0, dodged = -9, fade = 1, nextZ = 0, strollAt = 6;
  let blows: (Point & { at: number })[] = [];
  let bits: (Point & { vx: number; vy: number; t: number; life: number; z: boolean })[] = [];
  let toWarm: [OyenMove | OyenPose, number, Heading, number, number][] | null = null;

  /* ---- where he is, and where he would rather be ---- */
  const boxAt = (px: number, py: number): Box => ({ l: px - WIDE * S, r: px + WIDE * S, t: py - TALL * S, b: py });
  const gapTo = (p: Point) => {
    const b = boxAt(x, y - z);
    return Math.hypot(Math.max(b.l - p.x, p.x - b.r, 0), Math.max(b.t - p.y, p.y - b.b, 0));
  };
  const edges = (s: Around): [number, number] => [REACH * S, s.W - REACH * S];
  /** The top of the rubble under his paws, so he sits on the mess and never floats over it. */
  function ground(s: Around, px: number) {
    let low = 99;
    for (let i = Math.floor((px - 7 * S) / 6); i <= (px + 7 * S) / 6; i++) low = Math.min(low, s.heap[i] ?? 0);
    return s.floor - low;
  }
  /** How much of a sitting cat at this spot is behind a window or an icon, from 0 to 1. */
  function behind(s: Around, px: number) {
    const b = boxAt(px, s.floor), area = (b.r - b.l) * (b.b - b.t);
    let sum = 0;
    for (const o of [...s.things.map((o) => ({ l: o.x - o.w / 2, r: o.x + o.w / 2, t: o.y - o.h / 2, b: o.y + o.h / 2 })), ...(s.window ? [s.window] : [])]) {
      const w = Math.min(b.r, o.r) - Math.max(b.l, o.l), h = Math.min(b.b, o.b) - Math.max(b.t, o.t);
      if (w > 0 && h > 0) sum += w * h / area;
    }
    return Math.min(1, sum);
  }
  /** The quietest place on the taskbar: far from the hammer and its last few blows, in the open, by the statue if he can. */
  function calmSpot(s: Around, stroll = false) {
    const [lo, hi] = edges(s), mid = s.floor - TALL * S / 2, reach = Math.min(300, s.W * .5);
    let best = x, low = Infinity;
    for (let i = 0; i <= 28; i++) {
      const px = lo + (hi - lo) * i / 28, walk = Math.abs(px - x);
      let cost = walk * (stroll ? .4 : .22) + behind(s, px) * 260 + rand(0, 30);
      if (s.hammer.live) {
        cost += Math.max(0, reach - Math.hypot(px - s.hammer.x, mid - s.hammer.y)) * 2.4;
        if (s.hammer.y > s.floor - 130 && (px - s.hammer.x) * (x - s.hammer.x) < 0) cost += 170;   // not under the hammer to get there
      }
      for (const b of blows) cost += Math.max(0, 190 - Math.hypot(px - b.x, mid - b.y)) * 1.6 * (1 - (now - b.at) / 3);
      if (px > s.base[0] && px < s.base[1]) cost -= 45;
      if (stroll && walk < 60) cost += 200;
      if (cost < low) { low = cost; best = px; }
    }
    return best;
  }
  /** Where he sits to look at the result: on top of its window, clear of the two buttons, or else on the sleeping statue. */
  function perch(s: Around): Point | null {
    const w = s.window;
    if (!w) return null;
    if (w.t < (TALL + 1) * S) {
      const [px, py] = s.shoulder, b = boxAt(px, py);
      return b.t > w.b + 4 || b.l > w.r + 4 ? { x: px, y: py } : null;
    }
    let best: Point | null = null, low = Infinity;
    for (let px = w.l + 15 * S; px <= w.r - 15 * S; px += 6) {
      const b = boxAt(px, w.t);
      if (s.header.some((h) => b.l < h.r + 14 * S && b.r > h.l - 14 * S && b.t < h.b + 4)) continue;
      let cost = Math.abs(px - (w.l + (w.r - w.l) * .8));
      for (const o of s.things) if (o.kind === "icon" && b.l < o.x + 26 && b.r > o.x - 26 && b.t < o.y - o.h / 2 + 52) cost += 500;   // between the icons
      if (cost < low) { low = cost; best = { x: px, y: w.t }; }
    }
    return best;
  }

  /* ---- moving ---- */
  function go(next: Act) {
    act = next; t = 0;
    if (RESTING.has(next)) { vx = 0; z = 0; dir = "S"; }
  }
  function puff(n: number) {
    if (see?.calm) return;
    while (n--) bits.push({ x: x + rand(-8, 8) * S, y: y - rand(0, 2) * S, vx: rand(-40, 40) - vx * .1, vy: rand(-40, -8), t: 0, life: rand(.25, .5), z: false });
  }
  function leap(list: Hop[]) {
    hops = list; from = { x, y: y - z }; z = 0;
    const dx = hops[0].x - x, dy = hops[0].y - y;
    flip = dx < 0; dir = dy < -Math.abs(dx) * 1.2 ? "NE" : "E"; vx = dx / hops[0].air;
    go("leap");
  }
  /** Off to a spot on the taskbar. In a hurry he jumps first and asks later. */
  function runTo(s: Around, to: number, fast: boolean) {
    goal = to; hurry = fast; calmFor = 0; washed = false; hidden = 0;
    if (s.calm) { x = to; y = ground(s, to); fade = 0; perched = false; return go(fast ? "proud" : "idle"); }   // no running about: he is just there
    const dx = to - x, far = Math.abs(dx);
    if (perched) { perched = false; return leap([{ x: to, y: ground(s, to), air: .5, high: 60 * K }]); }
    if (fast) {
      const hop = clamp(dx, -150 * K, 150 * K);
      puff(4);
      return leap([{ x: x + hop, y: ground(s, x + hop), air: .2 + far * .0003 * (far < 150 ? 1 : 0), high: 44 * K }]);
    }
    flip = dx < 0; dir = "E"; vx = 0; go("run");
  }
  const flee = (s: Around) => { dodged = now; runTo(s, calmSpot(s), true); };

  /** Called the moment the hammer comes down, before anything breaks. By then he has moved. */
  function strike(px: number, py: number) {
    const s = see;
    if (!s) return;
    const at = { x: px, y: py }, gap = gapTo(at);
    if (s.state === "play" || s.state === "title") blows.push({ ...at, at: now });
    if (gap > (act === "sleep" ? 60 : 90)) return;
    if (gap < HAMMER && !perched) {      // right on top of him: a step aside, then away
      const [lo, hi] = edges(s), step = WIDE * S + HAMMER, away = calmSpot({ ...s, hammer: { ...at, live: true, fresh: true } });
      const side = Math.abs(away - px) < step ? (px - lo > hi - px ? -1 : 1) : Math.sign(away - px);
      let to = px + side * step;
      if (to < lo || to > hi) to = px - side * step;
      puff(6); x = clamp(to, lo, hi); z = 0; y = ground(s, x);
      if (!s.calm) bits.push(...[0, 1, 2].map(() => ({ x: px + rand(-6, 6) * S, y: y - rand(0, 8) * S, vx: rand(-60, 60), vy: rand(-60, -20), t: 0, life: rand(.25, .45), z: false })));
    }
    if (s.state === "end") { if (gap < HAMMER) { dodged = now; go("watch"); } return; }
    if (s.state === "result" && !(perched && gap < HAMMER)) return;
    flee({ ...s, hammer: { ...at, live: true, fresh: true } });
  }

  /** A whole trail of windows is opening. Not even he sleeps through that. */
  function wake() {
    if (perched || (act !== "sleep" && act !== "yawn")) return;
    bits = bits.filter((b) => !b.z); go("jolt");
  }

  /* ---- the round changes around him ---- */
  function turnTo(s: Around) {
    const first = was === "";
    was = s.state;
    if (first) {                          // he strolls in from the right, as if it were his desktop
      const at = (part: number) => s.base[0] + (s.base[1] - s.base[0]) * part, to = behind(s, at(.8)) > 0 ? at(.2) : at(.8);
      x = s.calm ? to : s.W + 16 * S; y = s.floor;
      return s.calm ? go("idle") : runTo(s, to, false);
    }
    calmFor = 0; washed = false; hidden = 0;
    if (s.state === "play") {
      if (perched) return runTo(s, calmSpot(s), true);
      if (RESTING.has(act)) go("notice");
    } else if (s.state === "end") {       // to the nearer side of the statue, for a good view
      const [lo, hi] = edges(s), r = clamp(s.base[1] - 3 * S, lo, hi), l = clamp(s.base[0] + 3 * S, lo, hi);
      const to = Math.abs(x - r) <= Math.abs(x - l) ? r : l;
      if (Math.abs(to - x) < 12) go("watch"); else runTo(s, to, Math.abs(to - x) > 200);
    } else if (s.state === "result" && s.tier !== 3) {
      const top = perch(s);
      if (!top) {                         // no room at all: beside it, on the taskbar
        const to = s.window && s.window.b > s.floor - TALL * S * 2 ? clamp(s.window.l - 16 * S, ...edges(s)) : x;
        return Math.abs(to - x) > 12 ? runTo(s, to, false) : go("proud");
      }
      if (s.calm) { x = top.x; y = top.y; perched = true; fade = 0; return go("proud"); }
      const [sx, sy] = s.shoulder, step = top.x !== sx && sy < y - 80 && sy > top.y + 60;   // the statue makes a good cat tree
      perched = true;
      leap([...(step ? [{ x: sx, y: sy, air: .34, high: 46 * K }] : []), { ...top, air: .36, high: 50 * K }]);
    }
  }
  function landed() {
    if (perched) return go("proud");
    puff(4);
    if (Math.abs(goal - x) > 60 * K) return go("run");
    vx = (goal - x) / .15 + Math.sign(vx) * 110; go("skid");   // he always slides a little too far
  }

  /* ---- every frame ---- */
  function tick(dt: number, s: Around) {
    see = s; now += dt; t += dt; fade = Math.min(1, fade + dt * 5);
    S = Math.max(1, Math.round(2 * s.D)) / s.D; K = S / 3 * 1.15;
    if (s.state !== was) turnTo(s);
    warm();
    if ((blink -= dt) < -.13) blink = rand(1.4, 4.5);
    blows = blows.filter((b) => now - b.at < 3);
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (!b.z) b.vy += 130 * dt; }
    bits = bits.filter((b) => b.t < b.life);

    if (act === "leap") return fly();
    if (act === "run") return run(s, dt);
    if (act === "skid") {                 // street cats have no brakes
      const nx = clamp(x + vx * Math.max(0, 1 - t / .3) * dt, ...edges(s));
      if (Math.random() < dt * 30) puff(1);
      x = nx; y = ground(s, x);
      if (danger(s)) return flee(s);
      if (t > .34) go(s.state === "end" ? "watch" : "proud");
      return;
    }
    // sitting. The mess may still be growing, or gone.
    const top = perched ? perch(s) : null;
    if (top) ({ x, y } = top);
    else y += (ground(s, x) - y) * Math.min(1, dt * 12);
    if (s.state === "end") return ending(s);
    if (danger(s)) return flee(s);
    rest(s, dt);
  }
  /** The hammer is right here, and it can land. */
  function danger(s: Around) {
    if (!s.hammer.live || perched || now - dodged < .12) return false;
    return gapTo(s.hammer) < (act === "sleep" ? 20 : 40);
  }
  function fly() {
    const h = hops[0], p = Math.min(1, t / h.air);
    x = from.x + (h.x - from.x) * p; y = from.y + (h.y - from.y) * p; z = Math.sin(p * Math.PI) * h.high;
    if (p < 1) return;
    z = 0;
    if (hops.length > 1) return leap(hops.slice(1));
    landed();
  }
  function run(s: Around, dt: number) {
    if (danger(s) && now - dodged > .3) return flee(s);
    const dx = goal - x, d = Math.abs(dx), top = (hurry ? 760 : 215) * K * Math.min(1, d / 26 + .25);
    const want = Math.sign(dx) * top - vx, push = Math.min(Math.abs(want), 3400 * K * dt);
    vx += Math.sign(want) * push; stride += Math.abs(vx) * dt / (26 * K);
    flip = dx < 0;
    if (Math.abs(vx) * dt >= d) x = goal; else x += vx * dt;
    y += (ground(s, x) - y) * Math.min(1, dt * 20);
    if (hurry && Math.random() < dt * 16) puff(1);
    if (hurry && d < Math.abs(vx) * .13) return go("skid");
    if (d < 4) go(s.state === "end" ? "watch" : hurry ? "proud" : "idle");
  }

  /** Nothing is about to land on him, so he does what cats do. */
  function rest(s: Around, dt: number) {
    calmFor += gapTo(s.hammer) > 110 || !s.hammer.live ? dt : -calmFor * Math.min(1, dt);
    batAt -= dt;
    switch (act) {
      case "notice": if (t > .5) go("idle"); return;
      case "jolt": if (t > .45) { if (s.calm) go("idle"); else runTo(s, calmSpot(s, true), true); calmFor = 0; } return;
      case "proud": if (t > 1.2) go("idle"); return;
      case "bat": if (t > .75) { batAt = rand(3, 6); go("proud"); t = .5; } return;
      case "wash": if (t > 2.2) go("idle"); return;
      case "yawn": if (t > 1.3) { nextZ = .5; go("sleep"); } return;
      case "sleep": snore(s); return;
    }
    if (s.state === "play") {
      hidden = behind(s, x) > .5 ? hidden + dt : 0;
      if (hidden > .8) return runTo(s, calmSpot(s, true), false);   // a window opened on top of him. He strolls out.
      if (batAt < 0 && !s.calm && toy(s)) return go("bat");
    }
    if (calmFor > (s.state === "play" ? 6 : 10)) return go("yawn");
    if (!washed && calmFor > 3) { washed = true; return go("wash"); }
    if (s.state === "play" && !s.calm && now > strollAt && calmFor > 1) { strollAt = now + rand(8, 14); runTo(s, calmSpot(s, true), false); }
  }
  /** Something small going past, or a window that just opened: he has to touch it. It is only a pat. */
  function toy(s: Around) {
    const near = (px: number, py: number, w: number) => Math.abs(px - x) < 17 * S + w && Math.abs(px - x) > 5 * S && py > y - 26 * S && py < y - 5 * S;
    const piece = s.shards.find((p) => p.vy > 0 && near(p.x, p.y, 0));
    if (piece) { flip = piece.x < x; piece.vx = (flip ? -1 : 1) * rand(120, 260); piece.vy = -rand(180, 320); return true; }
    const fresh = s.things.find((o) => o.kind === "popup" && o.age < .4 && near(o.x, Math.min(o.y + o.h / 2, y - 6 * S), o.w / 2));
    if (fresh) flip = fresh.x < x;
    return !!fresh;
  }
  function snore(s: Around) {
    if (s.calm || t < nextZ) return;
    nextZ = t + 1.5;
    bits.push({ x: x + (flip ? 3 : -5) * S, y: y - 16 * S, vx: 6, vy: -13, t: 0, life: 2.2, z: true });
  }

  /* ---- the four endings, from the side ---- */
  function ending(s: Around) {
    const q = s.t - s.actsAt;
    if (s.tier === 3 && q > 0) {          // the lights are out. Bedtime.
      if (act !== "sleep") {
        const w = s.words, room = 22 * S;
        if (w && w.b > s.floor - TALL * S && x > w.l - room && x < w.r + room) x = w.r + room * 2 < s.W ? w.r + room : w.l - room;
        nextZ = .9; go("sleep");
      }
      return snore(s);
    }
    if (act !== "watch") go("watch");
  }
  function watching(s: Around): [OyenMove | OyenPose, number, number, number] {
    const q = s.t - s.actsAt, tail = Math.floor(now * 5) % 4;
    const gx = (x > s.W / 2 ? -1 : 1) * (flip ? -1 : 1), up: [OyenPose, number, number, number] = blink < 0 ? ["blink", tail, gx, -1] : ["sit", tail, gx, -1];
    if (s.t < .5) return ["notice", 0, gx, -1];
    if (q < 0) return s.tier === 3 && q < -.35 && q > -1.5 ? ["yawn", q < -1.3 ? 0 : q < -.6 ? 1 : 2, 0, 0] : up;
    if (s.tier === 0) return q < .5 ? up : q < .95 ? ["notice", 0, gx, q < .68 ? 0 : 1] : ["proud", tail, gx, 0];   // down you go
    if (s.tier === 1) return q < .72 ? up : q < 1 ? ["notice", 0, gx, -1] : q < 1.75 ? ["bat", Math.floor(q * 9) % 2, gx, -1] : ["proud", tail, gx, 0];   // bye bye
    return q < .76 ? ["wash", Math.floor(q * 9) % 2, 0, 0] : q < 1.3 ? ["notice", 0, gx, -1] : ["proud", tail, gx, 0];   // no manners? He knew.
  }

  /* ---- the picture ---- */
  function look(s: Around): [OyenMove | OyenPose, number, Heading, number, number] {
    const px = s.hammer.x - x, py = s.hammer.y - (y - 18 * S);
    let gx = s.hammer.fresh ? (px > 34 ? 1 : px < -34 ? -1 : 0) : 0;
    const gy = s.hammer.fresh ? (py < -50 ? -1 : py > 44 ? 1 : 0) : 0;
    if (flip) gx = -gx;
    const beat = s.calm ? 0 : Math.floor(now * 5) % 4, tail = Math.sin(now * 1.3) < .2 ? 0 : beat;   // his tail takes breaks too
    switch (act) {
      case "watch": { const [name, f, a, b] = watching(s); return [name, s.calm && name !== "yawn" ? 0 : f, "S", a, b]; }
      case "jolt": case "notice": return ["notice", 0, "S", gx, gy];
      case "proud": return ["proud", beat, "S", gx || 1, 0];
      case "bat": return ["bat", Math.floor(t * 9) % 2, "S", 1, gy];
      case "wash": { const k = Math.floor(t * 6); return ["wash", s.calm ? 0 : k % 13 < 7 ? k % 2 : 4 + k % 2, "S", 0, 0]; }
      case "yawn": return ["yawn", t < .3 ? 0 : t < 1 ? 1 : 2, "S", 0, 0];
      case "sleep": return ["sleep", s.calm ? 0 : Math.floor(t * .9) % 2, "S", 0, 0];
      case "run": return ["run", Math.floor(stride) % OYEN_FRAMES.run, dir, 0, 0];
      case "leap": return ["pounce", t < hops[0].air * .62 ? 0 : 1, dir, 0, 0];
      case "skid": return ["skid", Math.floor(t * 16) % 2, dir, 0, 0];
      default: return [blink < 0 ? "blink" : "sit", tail, "S", gx, gy];
    }
  }
  /** Draws one picture ahead of time each frame, so his first dash does not cost a frame. */
  function warm() {
    if (!toWarm) {
      toWarm = [];
      const add = (name: OyenMove | OyenPose, d: Heading, gx = 0, gy = 0) => { for (let f = 0; f < OYEN_FRAMES[name]; f++) toWarm!.push([name, f, d, gx, gy]); };
      for (const gy of [-1, 0, 1]) for (const gx of [-1, 0, 1]) { add("sit", "S", gx, gy); add("blink", "S", gx, gy); add("notice", "S", gx, gy); }
      for (const gy of [-1, 0, 1]) add("bat", "S", 1, gy);
      for (const gx of [-1, 1]) add("proud", "S", gx);
      add("wash", "S"); add("yawn", "S"); add("sleep", "S"); add("pounce", "NE");
      add("skid", "E"); add("pounce", "E"); add("run", "E");
    }
    const next = toWarm.pop();            // the moves first
    if (next) oyenFrame(...next);
  }
  function draw(g: CanvasRenderingContext2D) {
    const s = see;
    if (!s) return;
    const snap = (v: number) => Math.round(v * s.D) / s.D, half = OYEN.footX * S;
    g.save();
    for (const b of bits) if (!b.z) {
      const size = b.t < b.life / 2 ? S * 2 : S;
      g.globalAlpha = 1 - b.t / b.life; g.fillStyle = "#cfd2e0"; g.fillRect(snap(b.x), snap(b.y), size, size);
    }
    g.globalAlpha = fade;
    drawOyen(g, oyenFrame(...look(s)), snap(x - half) + half, snap(y - z), S, flip);
    for (const b of bits) if (b.z) {
      g.globalAlpha = Math.min(1, (1 - b.t / b.life) * 3); g.fillStyle = "#fff";
      Z.forEach((row, j) => [...row].forEach((c, i) => { if (c === "k") g.fillRect(snap(b.x) + i * S, snap(b.y) + j * S, S, S); }));
    }
    g.restore();
  }
  /** For tests: where he is right now. */
  const peek = () => ({ x, y, z, act, perched, flip, S, box: boxAt(x, y - z) });

  return { tick, strike, wake, draw, peek };
}
