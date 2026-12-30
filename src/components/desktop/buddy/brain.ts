/**
 * How Buddy behaves. He leans there, bored, and pats Oyen. When Oyen runs off after the pointer,
 * the hand goes along on his head and keeps patting. Buddy has not noticed.
 *
 * Places are in drawn pixels from the ground between Buddy's feet, and negative y is up. Times are in ms.
 * There are no browser APIs in here, so scripts/pair.test.mjs can run him with a fixed clock.
 */
import type { Heading, OyenMove, OyenPose } from "@/lib/oyen/sprites";
import type { Spot } from "../oyen/places";
import { MOVES, type Hand, type Mood } from "../oyen/roam";
import { WRIST, type Arm, type Body, type HandView, type Look, type Pose, type Say } from "./sprites";

/** What he can see of the desktop. */
export type Sight = {
  /** Reduced motion. The hand lies on Oyen's head and nothing plays. */
  calm: boolean;
  phone: boolean;
  /** A window hides him, his word, or Oyen in the middle of a scene. */
  covered: boolean;
  /** The left edge of the screen, and how high the desktop is. */
  left: number;
  high: number;
  pointer: Spot & { on: boolean };
  /** Oyen, as he is now. `held` means that one of Buddy's scenes has him. */
  cat: Spot & { name: OyenMove | OyenPose; mood: Mood | "held"; t: number; dir: Heading; flip: boolean; hand: Hand | null; atHome: boolean; goingHome: boolean; restless: boolean; errand: "ride" | "peek" | null; side: number };
};
/** Oyen, while one of Buddy's scenes holds him. */
export type Held = Spot & {
  name: OyenPose; f: number; flip: boolean; gx: number; gy: number;
  /** For when he is let go: how many seconds he has already sat still, and for how many nothing is worth chasing. */
  rest: number;
  quiet: number;
};
/** The hand on Oyen's head, while it is out with him. `behind`: between his ears, so his whole face can be seen. */
export type HandOut = { view: HandView; mirror: boolean; dx: number; dy: number; behind?: boolean };
type Face = { body: Body; look: Look; say?: Say };
type Pat = [ms: number, arm: Arm, hand: HandView];

/** Where Oyen sits beside him. */
export const PLACE: Spot = { x: -25, y: 0 };
/** The arm here and the hand over there read the same row, so they can never get out of time. */
const PAT: Pat[] = [[170, "up", "up"], [70, "rest", "tap"], [380, "press", "flat"], [140, "slide", "flat"], [440, "rest", "flat"]]; // 1.2 s, far away
const SLOW: Pat[] = [[3300, "rest", "flat"], [160, "rest", "tap"], [300, "up", "up"], [240, "rest", "tap"]]; // 4 s, while he talks
/** In an icon he is a guest, and gets a pat now and then. Behind a window the hand gives him away. */
const GUEST: Pat[] = [[1500, "rest", "flat"], ...PAT, ...PAT, [5200, "rest", "flat"]], GIVEAWAY: Pat[] = [...PAT, ...PAT, ...PAT, [2600, "rest", "flat"]];
const HIDDEN: Partial<Record<Mood | "held", Pat[]>> = { ride: GUEST, peek: [[1000, "rest", "flat"]], hide: GIVEAWAY, flat: PAT };
/** At home, on Oyen's own three strokes of 0.9 s. His head is down in the first half of each, and the hand always goes with it. */
const STROKES: Pat[] = [
  [450, "press", "flat"], [200, "rest", "flat"], [170, "up", "up"], [80, "rest", "tap"],
  [450, "press", "flat"], [450, "rest", "flat"],
  [450, "slide", "flat"], [450, "rest", "flat"],
];
const REST: Pat = [0, "rest", "flat"], UP: Pat = [0, "up", "up"], YOU: Face = { body: "you", look: "you" };
/** How far down the hand slides in a skid, over his eyes. */
const OVER_EYES = 9;
/** His mouth: two short sentences when the chat opens, and one for every answer after that. */
const HELLO: [number, Say][] = [[80, "flat"], [110, "open"], [70, "small"], [130, "open"], [90, "flat"], [80, "small"], [140, "open"], [280, "flat"], [100, "small"], [120, "open"], [70, "flat"], [90, "open"], [80, "small"], [130, "open"]];
const ANSWER: [number, Say][] = [[60, "small"], [120, "open"], [80, "flat"], [100, "open"], [70, "small"], [130, "open"], [90, "flat"], [110, "small"]];

const lengthOf = (rows: Pat[]) => rows.reduce((sum, [ms]) => sum + ms, 0);
const rowAt = <Row extends [number, ...unknown[]]>(rows: Row[], t: number) => rows.find(([ms]) => (t -= ms) < 0);
const again = (rows: Pat[], t: number) => rowAt(rows, t % lengthOf(rows)) ?? REST;
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

/** A little film: [ms, what happens], in order. */
function film(moments: [number, () => void][]) {
  let t = 0, next = 0;
  return {
    step(ms: number) { t += ms; while (next < moments.length && t >= moments[next][0]) moments[next++][1](); },
    get t() { return t; },
  };
}
/** His head, turned to a place. His eyes are at (-1, -44). */
function towards(x: number, y: number): Face {
  const dx = x + 1, high = -44 - y, side = Math.abs(dx);
  if (high > 1.6 * side) return { body: "sky", look: side < 12 ? "up" : dx > 0 ? "upright" : "upleft" };
  const up = high > side / 2;
  return dx > 0 ? { body: "right", look: up ? "upright" : "right" } : { body: "up", look: up ? "upleft" : "left" };
}

export function createBrain(start: Sight, random: () => number = Math.random) {
  let see = start, talking = false, talked = 0, hover = false, hovered = 0;
  let line = HELLO, spoken = 0; // what his mouth is saying, and for how long already
  let wasHidden = false; // the window that covered a phone was closed just now
  let arm: Arm = "rest", hand: HandView = "flat", lift = 0; // the right arm, and the hand at the end of it
  let goal: Arm = "rest", way: [number, Arm][] = []; // where the arm is going, and the poses it still has to pass

  let out = false; // the hand is not on the arm but on Oyen's head
  let goesAlong: boolean | null = null, lastHand: Hand | null = null; // will it leave with him this time? And where Oyen had it a moment ago
  let ride: HandOut | null = null; // how it sits on his head
  let short = false; // the arm has sunk back meanwhile and no longer reaches the hand
  let sat = 0, slid = false; // how long he has been sitting there, and whether the hand slid over his eyes just before
  let still = 0, mark: Spot = { x: 0, y: 0 }; // how long the pointer has rested too, and where
  let patted = false; // the hand has already patted him at this stop

  let scene: ReturnType<typeof film> | null = null, oyen: Held | null = null; // the scene that is playing, and Oyen while it holds him
  let pats: number | null = null, part: Face | null = null; // how far the pats are, and what Buddy's head does
  let screen: { left: number; high: number } | null = null; // how big the desktop was when he began to pat him over there
  let seen = false, word = 0; // the joke has been told, and how long the word still stays
  let raised = 0; // his head is off the fist and needs a moment to get back
  let glance = false; // he looks away while he pats
  const chips: (Spot & { vx: number; vy: number; t: number })[] = [];

  /* ---- the right arm ---- */
  function follow([, a, h]: Pat) { arm = goal = a; hand = h; lift = 0; way = []; }
  /** To the rock or the belly is a long way for an arm, so it passes other poses. */
  function reach(to: Arm, ms: number) {
    if (to !== goal) {
      way = see.calm || to === arm ? [] : to === "rock" ? [[110, "up"], [70, "half"]]
        : goal === "rock" ? [[250, "rock"], [70, "half"], [90, "up"]] : to === "low" || goal === "low" ? [[120, "up"]] : [];
      goal = to;
    }
    while (way.length && (way[0][0] -= ms) <= 0) { ms = -way[0][0]; way.shift(); }
    arm = way.length ? way[0][1] : goal; hand = arm === "up" ? "up" : arm === "rock" ? "hang" : "flat"; lift = 0;
  }
  /** Two small chips fall from the wrist, away from Oyen's face. */
  function crumble() { chips.push({ x: -14, y: -20, vx: 3, vy: 0, t: 0 }, { x: -13, y: -19, vx: 24, vy: -24, t: 0 }); }
  function fall(s: number) {
    for (const c of chips) { c.t += s; if (c.y < 0) { c.vy += 420 * s; c.x += c.vx * s; c.y = Math.min(0, c.y + c.vy * s); } }
    while (chips.length && chips[0].t > 0.9) chips.shift();
  }

  /* ---- the hand is on the arm ---- */
  function handOn(ms: number) {
    const c = see.cat, was = lastHand;
    lastHand = c.hand;
    if (c.hand) goesAlong = null;
    if (c.hand === "stroke" && was !== "stroke") glance = random() < 0.4;
    if (c.hand === "stroke") return follow(see.calm ? STROKES[0] : rowAt(STROKES, c.t * 1000) ?? REST);
    if (c.hand === "belly") return reach("low", ms);
    if (c.hand === "head") return talking && !see.calm && goal !== "rock" && !way.length ? follow(again(SLOW, talked)) : reach("rest", ms);
    if (c.atHome) return reach("rock", ms); // the visitor is stroking him, so Buddy takes a break
    if (HIDDEN[c.mood] && c.mood !== "ride") { leave(); return handOut(0); } // behind a window it is there already. Nobody saw how
    // He has seen the pointer. The first time the hand always goes along, later only out of the middle of a stroke. And always to a window.
    goesAlong ??= talking || !seen || was === "stroke" || c.errand === "peek";
    if (!goesAlong && c.errand === "peek") return reach("rest", ms); // it will be needed
    if (!goesAlong) return reach(c.mood === "notice" && arm !== "rock" ? "up" : "rock", ms); // lifted in time, and laid on the rock when he has gone
    if (c.mood === "notice" || (c.mood === "crouch" && way.length)) {
      reach("rest", ms); lift = 1;
      if (!c.errand || way.length) return; // his arm may still be on its way
    }
    leave();
    crumble();
    handOut(0);
  }
  function leave() { out = true; short = false; follow(REST); }

  /* ---- the hand is out with Oyen ---- */
  function handOut(ms: number) {
    const c = see.cat, p = see.pointer, stroked = c.mood === "love" || c.mood === "huff";
    if (MOVES.includes(c.mood)) { sat = still = 0; patted = false; slid = c.mood === "skid"; follow(REST); ride = riding(); return; }
    if (!stroked && (c.atHome || apart(c, PLACE) < 3)) return meet();
    const busy = HIDDEN[c.mood];
    if (busy) {
      sat = still = 0; patted = slid = false;
      follow(again(busy, c.t * 1000));
      ride = { ...resting(c.flip, 20), behind: c.mood !== "ride" }; // behind a window his ears are half of the joke
      if (c.mood === "hide") ride.dx += 7 * c.side; // or the window would hide it too
      return;
    }
    sat += ms; still += ms;
    if (stroked || apart(p, mark) > 6) { still = 0; mark = { x: p.x, y: p.y }; }
    follow(talking ? again(SLOW, talked) : REST);
    ride = resting(c.flip, 22);
    if (slid && sat < 310) Object.assign(ride, sat < 250 ? { view: "over", dy: OVER_EYES } : { dy: 2 }); // it slides back up from his eyes
    const free = !talking && !watched() && !see.calm && !see.covered && !c.restless;
    if (free && still >= 320 && !patted && apart(c, PLACE) > 24) patThere(c.x, c.y, c.flip);
  }
  /** On a head that moves. The hand is mirrored together with Oyen, and `mirror` keeps the wrist behind him, or towards Buddy when he sits. */
  function riding(): HandOut {
    const c = see.cat, how = (view: HandView, mirror: boolean, dy = 0): HandOut => ({ view, mirror, dx: 0, dy });
    if (c.errand && c.name === "notice") return { ...how("flat", c.flip, -2), behind: true }; // his ears are up, and everyone has to see that
    // On the way home it lies there as it does at home, so nothing turns round when he arrives.
    if (c.name === "notice" || c.name === "crouch" || c.dir === "S" || c.goingHome) return how("flat", c.flip);
    if (c.dir === "N" || c.dir === "NE") return how("behind", c.flip);
    if (c.name === "skid") return c.t < 0.12 ? how("side", true, 3) : how("over", true, OVER_EYES);
    return how("side", true);
  }
  /** On a head that keeps still, `top` high: exactly where the hand of this arm would be if Oyen sat at home. */
  function resting(mirror: boolean, top: number): HandOut {
    return { view: hand, mirror, dx: WRIST[arm].hand[0] - WRIST.rest.hand[0], dy: WRIST[arm].hand[1] + top };
  }

  /* ---- scenes ---- */
  function play(ms: number) {
    if (see.covered) return end();
    if (squeezed()) { end(); return meet(); } // the phone was turned or the window made smaller, so his old place may be gone
    if (pats !== null && see.cat.restless) return end(); // but once both have stopped, it is told to the end
    scene!.step(ms);
    if (!oyen || !out) return;
    if (pats !== null) { pats += ms; follow(again(PAT, pats)); show("petted", arm === "press" || arm === "slide" ? 0 : 1); }
    ride = resting(oyen.flip, oyen.name === "notice" ? 23 : oyen.name === "petted" && !oyen.f ? 20 : 22);
  }
  /** Oyen is given back, unflipped, and goes on from where he is. */
  function end() {
    scene = oyen = pats = screen = part = null; still = 0;
  }
  function show(name: OyenPose, f = 0, gx = 0, gy = 0) { Object.assign(oyen!, { name, f, gx: oyen!.flip ? -gx : gx, gy }); }
  /** Phones hide and show their address bar all the time, so a little higher or lower doesn't count. */
  const squeezed = () => !!screen && (Math.abs(see.left - screen.left) > 2 || Math.abs(see.high / screen.high - 1) > 0.15);
  /** He has sat long enough, so he trots home at once. For `quiet` seconds nothing is worth chasing. */
  function sendHome(quiet = 0) { patted = short = true; pats = null; Object.assign(oyen!, { rest: 1.6, quiet }); scene = film([[1, end]]); }

  /** He sits somewhere else with the hand on his head. It pats him there, and the arm here makes the same pat. */
  function patThere(x: number, y: number, flip: boolean, from = 0) {
    oyen = { name: "petted", f: 1, flip, x: Math.round(x), y: Math.round(y), gx: 0, gy: 0, rest: 0, quiet: 0 };
    screen = { left: see.left, high: see.high }; short = false;
    pats = 0; scene = seen ? film([[2 * lengthOf(PAT), sendHome]]) : theJoke(oyen);
    play(from);
  }
  const CHEEK_OFF = 2310;
  /** What happens after the first pat over there: [ms since it began, what]. Everything before the word only happens once. */
  function theJoke(at: Spot) {
    const turn = (to: Face) => () => { part = to; }, across = towards(at.x, at.y - 18);
    const goOn = 4600, done = goOn + (see.phone ? 1 : 2) * lengthOf(PAT) - PAT[0][0];
    return film([
      [1200, () => { pats = null; follow(UP); }], // in the middle of the second pat both stop dead
      [1600, () => show("sit")], [1680, () => show("notice", 0, 0, -1)], // Oyen opens his eyes and looks up at the hand,
      [2030, () => show("notice", 0, Math.abs(at.x) < 12 ? 0 : -Math.sign(at.x), at.y < -60 ? 1 : 0)], // then over at Buddy. The visitor's eyes need a moment to follow his
      [CHEEK_OFF, turn({ body: "off", look: "cat" })], [CHEEK_OFF + 80, turn({ body: "bow", look: "wrist" })], // Buddy looks at his wrist,
      [2870, turn(across)], // at Oyen,
      [3270, turn(across.body === "up" ? { body: "up", look: "you" } : YOU)], [3350, turn(YOU)], // and at you
      [3700, () => { part = { ...YOU, say: "small" }; seen = true; word = 2200; }],
      [3820, turn(YOU)],
      [goOn, () => { part = null; pats = PAT[0][0]; }], // and both go on
      [done, () => sendHome(see.phone ? 0 : apart(at, PLACE) / 100 + 1)],
    ]);
  }
  /** He is back. Without looking, Buddy moves his arm to the hand, and tries the fingers. */
  function meet() {
    follow(REST); ride = resting(false, 22);
    if (talking || see.calm || see.covered) { out = short = false; return; }
    oyen = { ...PLACE, name: "sit", f: 0, flip: false, gx: 0, gy: 0, rest: 0, quiet: 0 }; short = true;
    const fingers = (view: HandView) => () => { hand = view; };
    scene = film([
      [180, () => { out = short = false; crumble(); }],
      [340, fingers("tap")], [430, fingers("flat")], [540, fingers("tap")], [630, fingers("flat")],
      [730, end], // the next pat comes 0.2 s after this
    ]);
  }

  /* ---- his head ---- */
  /** Somebody points at him, or the keyboard is on him. After a while he has seen enough of a visitor who doesn't click. */
  const watched = () => hover && hovered < 6000;
  /** Talking comes first, then his part in the joke, then the visitor, then boredom. */
  function face(): Face {
    if (talking && see.calm) return { body: "talk", look: "you" };
    if (talking && talked >= 80) return { body: "talk", look: "you", say: rowAt(line, spoken)?.[1] };
    if (talking) return { body: "drop", look: "away" }; // the fist is gone, so his head falls
    if (part) return part;
    if (watched()) return answer();
    if (see.calm) return { body: "lean", look: "cat" };
    if (out || scene || !see.cat.atHome) return { body: "lean", look: "away" };
    const { hand: pat, t } = see.cat;
    return { body: "lean", look: pat === "belly" ? "shut" : pat === "stroke" && glance && t < 2.25 ? "away" : "cat" };
  }
  /** Head up, eyes on the visitor. If the hand is away, he looks at the pointer first, and then at his own wrist. */
  function answer(): Face {
    if (see.calm) return YOU;
    if (raised <= 0 && hovered < 70) return { body: "off", look: "cat" }; // the cheek leaves the fist
    if (out && hovered < 300) return towards(see.pointer.x, see.pointer.y);
    if (out && hovered < 700) return { body: "bow", look: "wrist" };
    return YOU;
  }

  return {
    step(seconds: number, now: Sight) {
      const ms = seconds * 1000;
      see = now; talked += ms; spoken += ms; hovered += ms; word = see.covered ? 0 : Math.max(0, word - ms);
      raised = ["lean", "off"].includes(face().body) ? raised - ms : 90; // his head needs a moment to get back to the fist
      fall(seconds);
      if (scene && see.calm) end();
      const back = wasHidden && see.phone && !see.covered; // the window over him is gone, and nobody saw where Oyen went
      wasHidden = false;
      if (back && !seen && !talking && !see.calm && !see.cat.restless) { end(); leave(); patThere(see.left + 20, 0, false, 300); }
      else if (scene) play(ms);
      else if (see.cat.mood === "held") return; // a scene was cut short, and he has to be put down first
      else if (out) handOut(ms);
      else handOn(ms);
    },
    /** The chat opens or closes. */
    talk(on: boolean) {
      talking = on; talked = spoken = 0; line = HELLO;
      if (on) { word = 0; short = false; if (scene) end(); }
    },
    /** A new line in the chat. */
    answer() { line = ANSWER; spoken = 0; },
    /** The pointer or the keyboard is on him. He answers at once, whatever is going on. */
    hover(on: boolean) {
      hover = on; hovered = 0;
      if (!on || !screen || seen) return;
      if (pats !== null) end(); else if (scene!.t < CHEEK_OFF) play(CHEEK_OFF - scene!.t);
    },
    /** The visitor wants Oyen. */
    release() { if (scene) { if (!screen) out = short = false; end(); } },
    /** The window over him is being closed. */
    uncover() { wasHidden = see.covered; },
    view() {
      const { body, look, say = "flat" } = face();
      const pose: Pose = {
        body: body === "lean" && raised > 0 && !see.calm ? "off" : body, look, say,
        arm: short && arm === "rest" ? "back" : arm, hand: out ? null : hand, lift,
      };
      return {
        pose,
        /** His one word. */
        speaks: word > 0,
        /** Oyen, while a scene holds him. */
        cat: oyen && { ...oyen },
        hand: out ? ride : null,
        chips: chips.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })),
      };
    },
  };
}
