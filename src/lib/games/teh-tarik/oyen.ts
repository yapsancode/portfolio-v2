/**
 * Oyen at the mamak stall. He came for the tea and stays for the pigeon.
 * He only ever watches: the engine tells him what happened and he reacts.
 * One drawn pixel is one canvas pixel. (x, y) is the ground between his paws.
 */
import { drawOyen, oyenFrame, type Heading, type OyenMove, type OyenPose } from "@/lib/oyen/sprites";

export type Spot = { x: number; y: number };
export type Ending = "human" | "bag" | "pigeon" | "bath";
/** What he can see from where he sits. `lift` is how high the mug is, 0 to 1. */
export type Sight = {
  mug: Spot; lift: number; landing: boolean;
  statue: Spot; pigeon: (Spot & { flying: boolean }) | null;
};
type Act = "watch" | "gawk" | "proud" | "yawn" | "wash" | "stalk" | "bat" | "love" | "hop" | "leap" | "skid" | "away" | "back";
type Bit = Spot & { kind: "heart" | "dust"; vx: number; vy: number; t: number; life: number };

const LAST: Partial<Record<Act, number>> = { gawk: 0.7, proud: 1.5, yawn: 1.5, wash: 2.2, bat: 0.95, love: 1.7, skid: 0.3 };
const HIGH = 0.72;      // from here up the mug has his full attention
const DRY = 1.05;       // seconds until the last drop of a spill is down
const TROT = 96, STRIDE = 8.7;
/** What he does while the result is up, over and over: an act and its seconds. */
const LOOPS: Record<Ending, [Act, number][]> = {
  human: [["gawk", 0.75], ["love", 1.7], ["watch", 4]],
  bag: [["gawk", 0.5], ["bat", 0.95], ["watch", 1.9]],
  pigeon: [["gawk", 0.9], ["stalk", 1.7], ["watch", 1.6]],
  bath: [["gawk", 0.8], ["proud", 2.6], ["wash", 2.2], ["watch", 1.6]],
};
const HEART = [".kk.kk.", "kkkkkkk", "kkkkkkk", ".kkkkk.", "..kkk..", "...k..."];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const side = (d: number, near: number) => (d > near ? 1 : d < -near ? -1 : 0);

export function createOyen(calm: { matches: boolean }) {
  let spot: Spot = { x: 0, y: 0 }, x = 0, y = 0, z = 0;
  let act: Act = "watch", t = 0, secs = 0, next: Act = "watch";
  let clock = 0, blink = rand(1, 3), phase = 0, spilt = 0, yawned = -9;
  let from: Spot = { x: 0, y: 0 }, to: Spot = { x: 0, y: 0 }, air = 0.3, high = 0;
  let ending: Ending | null = null, turn = 0;
  let sight: Sight | null = null, bits: Bit[] = [];

  const go = (a: Act, s = LAST[a] ?? Infinity) => { act = a; t = 0; secs = s; };
  const moving = () => act === "hop" || act === "leap" || act === "skid" || act === "away" || act === "back";
  const settled = () => Math.abs(x - spot.x) < 1 && Math.abs(y - spot.y) < 1;

  function jump(a: "hop" | "leap", goal: Spot, seconds: number, height: number) {
    from = { x, y }; to = goal; air = seconds; high = height;
    go(a);
  }
  function dust(n: number) {
    if (calm.matches) return;
    while (n--) bits.push({ kind: "dust", x: x + rand(-8, 8), y: y - rand(0, 2), vx: rand(-14, 14), vy: rand(-12, -3), t: 0, life: rand(0.2, 0.45) });
  }
  /** The next thing to do once an act is over. */
  function carryOn() {
    if (next !== "watch") { const a = next; next = "watch"; return go(a); }
    if (!ending) return go("watch");
    const [a, s] = LOOPS[ending][turn++ % LOOPS[ending].length];
    go(a, s);
  }

  /** What he is looking at right now. */
  function target(s: Sight): Spot & { stare?: boolean } {
    if (ending === "pigeon") return s.pigeon ?? s.statue;
    if (ending) return s.statue;
    if (s.pigeon?.flying) return { ...s.pigeon, stare: true };
    if (s.pigeon && clock % 9 > 5) return { ...s.pigeon, stare: true };
    return s.mug;
  }
  function gaze(s: Sight) {
    const at = target(s), gx = side(at.x - x, 12);
    if (at !== s.mug) return { gx, gy: at.y < y - 34 ? -1 : 0, stare: !!at.stare };
    return { gx, gy: s.landing ? 1 : s.lift > 0.22 ? -1 : 0, stare: s.lift > HIGH };
  }

  return {
    /** Where he should be. He hops over, unless `now` puts him there at once. */
    sitAt(place: Spot, now = false) {
      spot = place;
      if (now || calm.matches) { ({ x, y } = place); z = 0; if (moving()) { next = "watch"; carryOn(); } }
    },
    kaw() { if (!moving()) { next = "watch"; go("proud"); } },
    short() { if (!moving() && clock - yawned > 2.8) { yawned = clock; next = "watch"; go("yawn"); } },
    /** Out of the way before the first drop lands. `exit` is where he waits. */
    spill(exit: Spot) {
      spilt = 0; next = "wash";
      if (calm.matches) return go("gawk", DRY); // no leaping: he looks on, then washes a paw
      if (act === "away") return;
      jump("leap", exit, 0.32, 13);
    },
    end(kind: Ending | null) {
      ending = kind; turn = 0;
      if (moving() || next === "wash" || act === "wash") return; // the paw comes first
      if (kind) carryOn(); else go("watch");
    },

    step(dt: number, seen: Sight) {
      sight = seen; t += dt; clock += dt; spilt += dt;
      blink -= dt; if (blink < -0.13) blink = rand(1.4, 4.5);
      for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; }
      bits = bits.filter((b) => b.t < b.life);

      if (act === "hop" || act === "leap") {
        const p = Math.min(1, t / air);
        x = from.x + (to.x - from.x) * p; y = from.y + (to.y - from.y) * p; z = Math.sin(p * Math.PI) * high;
        if (p < 1) return;
        z = 0;
        if (act === "hop") { dust(2); return carryOn(); }
        dust(5);
        return go("skid");
      }
      if (act === "skid") { if (t > secs) go("away"); return; }
      if (act === "away") { if (spilt > DRY) go("back"); return; }
      if (act === "back") { // strolling home, as if he had somewhere to be
        const d = spot.x - x, step = TROT * dt;
        phase += step / STRIDE;
        if (Math.abs(d) > step) { x += Math.sign(d) * step; return; }
        x = spot.x;
        return settled() ? carryOn() : hop();
      }
      if (!settled()) return hop();
      if (act === "love" && !calm.matches && Math.floor(t / 0.55) !== Math.floor((t - dt) / 0.55))
        bits.push({ kind: "heart", x: x + rand(-8, 8), y: y - 27, vx: rand(-3, 3), vy: -12, t: 0, life: 1 });
      if (t > secs) carryOn();
    },

    /** Tea never touches him. */
    covers: (px: number, py: number) => Math.abs(px - x) < 12 && py > y - z - 29 && py < y - z + 1,

    draw(g: CanvasRenderingContext2D) {
      if (!sight) return;
      const { gx, gy, stare } = gaze(sight), still = calm.matches;
      const tail = still || (act !== "proud" && Math.sin(clock * 1.3) < 0.2) ? 0 : Math.floor(clock * 5) % 4; // it rests now and then
      const frame = (rate: number) => (still ? 0 : Math.floor(t * rate));
      let name: OyenPose | OyenMove = "sit", f = tail, dir: Heading = "S", flip = false, lx = gx, ly = gy;
      switch (act) {
        case "watch":
          if (!ending && sight.pigeon && !sight.pigeon.flying && clock % 9 > 7.4) { // just thinking about it
            name = "crouch"; f = frame(16); dir = "E"; flip = gx < 0;
          } else if (stare) name = "notice"; else if (blink < 0) name = "blink";
          break;
        case "gawk": case "away": name = "notice"; break;
        case "proud": name = "proud"; ly = 0; break;
        case "yawn": name = "yawn"; f = t < 0.3 ? 0 : t < 1.15 ? 1 : 2; lx = ly = 0; break;
        case "wash": { const k = frame(6); name = "wash"; f = k % 13 < 7 ? k % 2 : 4 + (k % 2); lx = ly = 0; break; }
        case "bat": name = "bat"; f = still ? 1 : frame(9); flip = gx < 0; lx = 1; break;
        case "love": name = "love"; f = frame(6) % 2; lx = ly = 0; break;
        case "stalk": name = "crouch"; f = frame(16); dir = "E"; flip = gx < 0; break;
        case "hop": case "leap": {
          const dx = to.x - from.x;
          name = "pounce"; f = t < air * 0.62 ? 0 : 1; dir = Math.abs(dx) > 12 ? "E" : "S"; flip = dir === "E" && dx < 0; break;
        }
        case "skid": name = "skid"; f = frame(16); dir = "E"; break;
        case "back": name = "run"; f = phase; dir = "E"; flip = spot.x < x; break;
      }
      const px = Math.round(x), py = Math.round(y - z), w = Math.round(9 - z * 0.25);
      g.fillStyle = "rgba(0,0,0,.34)"; g.fillRect(px - w, Math.round(y) - 1, w * 2 + 1, 2);
      drawOyen(g, oyenFrame(name, f, dir, lx, ly), px + 0.5, py, 1, flip);
      for (const b of bits) {
        const bx = Math.round(b.x), by = Math.round(b.y);
        if (b.kind === "dust") { g.fillStyle = "#cfd2e0"; g.fillRect(bx, by, b.t < b.life / 2 ? 2 : 1, 1); continue; }
        g.fillStyle = b.t < b.life * 0.75 ? "#ff5a6e" : "#a83a4c";
        HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "k") g.fillRect(bx + i - 3, by + j, 1, 1); }));
      }
    },

    /** For the local test scripts. */
    get state() { return { act, x, y, z, ending, spot, gaze: sight && gaze(sight) }; },
  };

  function hop() {
    const far = Math.hypot(spot.x - x, spot.y - y);
    if (act !== "back" && next === "watch" && !ending && (act === "proud" || act === "yawn" || act === "wash")) next = act;
    jump("hop", spot, Math.min(0.4, 0.2 + far / 400), spot.y > y ? 2 : 3 + far * 0.06); // low, to stay clear of the mugs
  }
}
