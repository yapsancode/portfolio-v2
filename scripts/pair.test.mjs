// Buddy and Oyen together, the way the desktop runs them. Run with node --test scripts/pair.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

// Oyen's frames are canvases. These only remember their pixels.
globalThis.document = {
  createElement() {
    const cells = [];
    let fill = "";
    return { cells, getContext: () => ({ set fillStyle(colour) { fill = colour; }, fillRect: (x, y) => cells.push([x, y, fill]) }) };
  },
};
const { createPair } = loadTs("src/components/desktop/buddy/pair.ts");
const { createBrain, PLACE } = loadTs("src/components/desktop/buddy/brain.ts");
const { BUDDY, INK, MARBLE, WRIST, drawBuddy, drawHand } = loadTs("src/components/desktop/buddy/sprites.ts");
const { oyenFrame, oyenHead } = loadTs("src/lib/oyen/sprites.ts");

const FRAME = 1000 / 60, HOME = PLACE.x, FAR = { x: -300, y: -180 };
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 2 * FRAME, `${what}: ${Math.round(a)} ms, expected ${b} ms`);

/* ---- the desktop: places are in drawn pixels from Buddy's feet, times in ms ---- */
const COMPUTER = { width: 1280, ground: 764, scale: 2, x: 1150, windows: [], icons: [], chat: null, calm: false, phone: false };
const PHONE = { ...COMPUTER, width: 390, ground: 808, x: 338, phone: true };
const full = ({ width, ground }) => [{ l: 0, t: 0, r: width, b: ground }];

function desktop({ seed = 3, ...more } = {}) {
  let world = { ...COMPUTER, ...more }, t = 0;
  const pair = createPair(world, seeded(seed)), log = [];
  const place = (x, y) => [world.x + x * world.scale, world.ground + y * world.scale];
  /** What everybody sees now. `oyen` is in the same places as the rest. */
  function look() {
    const { oyen, ...v } = pair.view();
    return { t, ...v, oyen: { ...oyen, x: (oyen.x - world.x) / world.scale, y: (oyen.y - world.ground) / world.scale } };
  }
  function frame() { pair.step(1 / 60); t += FRAME; log.push(look()); return log.at(-1); }
  const d = {
    pair, log, look, get t() { return t; }, get world() { return world; },
    set(changes) { world = { ...world, ...changes }; pair.resize(world); return d; },
    point(x, y) { pair.point(...place(x, y)); return d; },
    /** Clicks Oyen where he is. */
    stroke() { const { x, y } = look().oyen; return pair.stroke(...place(x, y - 12)); },
    go(ms, each) { for (let n = Math.round(ms / FRAME); n > 0; n--) { const v = frame(); each?.(v); } return d; },
    /** Moves time until `test` is true, and gives back that moment. */
    until(test, what = String(test)) { for (let n = 0; n < 4000; n++) if (test(frame())) return t; assert.fail(`never happened: ${what}`); },
    at: (ms) => log.find((v) => v.t >= ms - 1),
    between: (from, to) => log.filter((v) => v.t >= from && v.t < to),
  };
  return d;
}
/** Buddy without Oyen's own head: he sees what the test tells him. */
function alone(more = {}) {
  let t = 0, see = {
    calm: false, phone: false, covered: false, left: -560, high: 382, pointer: { x: -300, y: -200, on: true },
    cat: { x: HOME, y: 0, name: "sit", mood: "idle", t: 0, dir: "S", flip: false, hand: "head", atHome: true },
  };
  const see2 = ({ cat, ...rest }) => { see = { ...see, ...rest, cat: { ...see.cat, ...cat } }; };
  see2(more);
  const brain = createBrain(see, () => 0.5), log = [];
  const run = {
    brain, log, get t() { return t; }, look: brain.view,
    see(changes) { see2(changes); return run; },
    go(ms, each) {
      for (let left = ms; left > 1e-6; left -= FRAME) {
        const step = Math.min(left, FRAME); t += step;
        see.cat = { ...see.cat, t: see.cat.t + step / 1000 };
        brain.step(step / 1000, see);
        const v = { t, ...brain.view() }; log.push(v); each?.(v);
      }
      return run;
    },
  };
  return run;
}
const mood = (name) => ({ oyen }) => oyen.mood === name;
const says = (v) => v.speaks;
const face = ({ pose }) => `${pose.body} ${pose.look}`;
const armOf = ({ pose }) => `${pose.arm} ${pose.hand}`;
/** Everything that Buddy shows, without Oyen's own tail and paws. */
const drawing = ({ pose, speaks, cat, hand, chips }) => JSON.stringify([pose, speaks, cat && { ...cat, rest: 0 }, hand, chips]); // how long he has rested can't be seen
const different = (views, of = drawing) => new Set(views.map(of)).size;

/** The pointer goes somewhere and rests there. Gives back when Oyen saw it, ducked, and sat down beside it. */
function trip(d, to = FAR) { d.point(to.x, to.y); return { saw: d.until(mood("notice")), ducked: d.until(mood("crouch")), sat: d.until(mood("proud")) }; }
/** Rests until Oyen's own pats are over. */
const settled = (d) => { d.until(mood("petted")); d.until(mood("idle")); return d; };
const homeAgain = (d) => d.until((v) => v.cat?.x === HOME, "home again");
/** The whole joke once, until Oyen is home and has had his next pat. */
function jokeSeen(d) { settled(d); trip(d); d.until(says); d.until((v) => v.oyen.mood === "petted" && Math.abs(v.oyen.x - HOME) < 1); d.until(mood("idle")); return d; }
const timesSaid = (log) => log.filter((v, i) => v.speaks && !log[i - 1]?.speaks).length;

/** Nothing a scene could leave behind. */
function assertClean(v, when) {
  assert.equal(v.cat, null, `Oyen is his own again ${when}`);
  assert.equal(v.hand, null, `the hand is back ${when}`);
  assert.ok(v.pose.hand, `the hand is on the arm ${when}`);
  assert.equal(v.speaks, false, `no words left ${when}`);
}
function assertWhole(v) {
  const numbers = [v.pose.lift, ...(v.cat ? [v.cat.x, v.cat.y, v.cat.gx, v.cat.gy] : []), ...(v.hand ? [v.hand.dx, v.hand.dy] : []), ...v.chips.flatMap((c) => [c.x, c.y])];
  assert.ok(numbers.every(Number.isInteger), `whole pixels: ${numbers}`);
  assert.ok(v.chips.every((c) => c.y <= 0), "no chip falls through the taskbar");
}
/** The hand far away is exactly where this arm would hold it, and Oyen's head goes down with it. */
function assertInTime({ t, pose, hand, oyen }) {
  const [x, y] = WRIST[pose.arm].hand, [, top] = oyenHead(oyen.name, oyen.f), when = `the arm is on "${pose.arm}" at ${Math.round(t)} ms`;
  assert.deepEqual([hand.dx, top + hand.dy], [x - HOME, y], when);
  assert.ok((pose.arm === "up" ? ["up"] : pose.arm === "rest" ? ["flat", "tap"] : ["flat"]).includes(hand.view), when);
  if (oyen.name === "petted") assert.equal(oyen.f, pose.arm === "press" || pose.arm === "slide" ? 0 : 1, `his head, ${when}`);
}
/** How often the hand pressed down. */
const pats = (views) => views.filter((v, i) => v.pose.arm === "press" && views[i - 1]?.pose.arm !== "press").length;

/** The loose hand as { "x y": colour }, with (0, 0) between Oyen's ears. */
function handCells(view, mirror = false) {
  const cells = new Map();
  drawHand(view, mirror).forEach((colour, i) => { if (colour) cells.set(`${(i % BUDDY.width) - BUDDY.footX} ${Math.floor(i / BUDDY.width) - BUDDY.footY}`, colour); });
  return cells;
}
const PUPIL = "#1c0d04"; // the darkest colour in Oyen's drawings
const oyenCells = (name, f, dir) => oyenFrame(name, f, dir).cells.map(([i, j, colour]) => [i - 24, j - 40, colour]);
/** How many pixels of his pupils you can still see under the hand. */
function eyesFree({ hand, oyen: { name, f, dir } }) {
  const [x0, y0] = oyenHead(name, f, dir), over = handCells(hand.view, hand.mirror);
  return oyenCells(name, f, dir).filter(([x, y, colour]) => colour === PUPIL && y <= y0 + 9 && !over.has(`${x - x0 - hand.dx} ${y - y0 - hand.dy}`)).length;
}

/* ---- the first time ---- */
test("Oyen leaves with the hand, and nobody in the corner notices", () => {
  const d = settled(desktop()), { saw, ducked, sat } = trip(d), ride = d.between(ducked + 34, sat), crouch = d.at(ducked + 34);
  assert.deepEqual(d.at(saw + 100).pose, { body: "lean", look: "away", say: "flat", arm: "rest", hand: "flat", lift: 1 }, "his ears lift the hand a little, and Buddy looks the other way");
  assert.equal(crouch.pose.hand, null, "the hand went down with Oyen's head");
  assert.equal(crouch.hand.view, "flat");
  assert.ok(oyenHead("crouch", crouch.oyen.f, crouch.oyen.dir)[1] >= -21, "so there is a gap at the wrist");
  assert.equal(crouch.chips.length, 2);
  assert.equal(different(d.between(ducked + 34, sat + 250), (v) => JSON.stringify(v.pose)), 1, "in the corner nothing moves while he runs");
  assert.ok(ride.length > 90 && ride.every((v) => v.hand && !v.cat), "he wears it all the way");
  for (const { hand, oyen } of ride) if (oyen.name === "run") assert.equal(hand.view, { N: "behind", NE: "behind", S: "flat" }[oyen.dir] ?? "side", `running ${oyen.dir}`);
});
test("in a skid the hand slides over both his eyes, and back up once he sits", () => {
  const d = settled(desktop()), { sat } = trip(d, { x: -430, y: -20 }), skid = d.log.filter((v) => v.oyen.mood === "skid" && v.hand.view === "over");
  d.go(400);
  assert.ok(skid.length > 20, "he skids sideways");
  for (const v of [skid.at(-1), d.at(sat + 100), d.at(sat + 230)]) assert.equal(eyesFree(v), 0, `both eyes are covered while he is in "${v.oyen.name}"`);
  assert.deepEqual([270, 300].map((ms) => { const { view, dy } = d.at(sat + ms).hand; return [view, dy]; }), [["flat", 2], ["flat", 0]]);
  assert.ok(eyesFree(d.at(sat + 300)) >= 4, "and then he can see again");
  const run = alone();
  for (const name of ["crouch", "skid", "run", "proud"]) run.see({ cat: { x: -200, y: -90, hand: null, atHome: false, mood: name, name } }).go(100);
  assert.equal(run.look().hand.view, "flat", "only after a skid");
});
test("the first time, moment by moment", () => {
  const d = settled(desktop()), { sat } = trip(d), place = d.look().oyen, t = d.until((v) => v.cat);
  d.go(11_000);
  const v = (ms) => d.at(t + ms), looks = (...times) => times.map((ms) => `${face(v(ms))} ${v(ms).pose.say}`);
  near(t - sat, 330, "the first pat");
  assert.deepEqual([v(50).cat.name, v(50).cat.x, v(50).cat.y], ["petted", Math.round(place.x), Math.round(place.y)], "he is patted where he sits");
  d.between(t, t + 1590).forEach(assertInTime);
  assert.equal(pats(d.between(t, t + 1590)), 1, "one full pat");
  assert.equal(v(1300).pose.arm, "up", "in the middle of the second pat");
  assert.equal(different(d.between(t + 1230, t + 1580)), 1, "both stop dead, and nothing moves");
  assert.deepEqual([1560, 1640, 1850].map((ms) => v(ms).cat.name), ["petted", "sit", "notice"], "Oyen opens his eyes");
  assert.equal(v(1850).cat.gy, -1, "looks up at the hand");
  assert.deepEqual([v(2250).cat.gx * (v(2250).cat.flip ? -1 : 1), v(2250).cat.gy], [1, 1], "and over at Buddy, down in the corner");
  assert.deepEqual(looks(2280, 2350, 2450, 2800, 2950, 3200, 3310, 3400, 3650), [
    "lean away flat", "off cat flat", "bow wrist flat", "bow wrist flat", "up upleft flat", "up upleft flat", "up you flat", "you you flat", "you you flat",
  ], "Buddy looks at his wrist, at Oyen, and at you");
  assert.deepEqual(looks(3760, 3860, 4500, 4760), ["you you small", "you you flat", "you you flat", "lean away flat"], "he says it and holds your eye");
  assert.ok(d.between(t + 1230, t + 4590).every((x) => x.pose.arm === "up" && x.hand.view === "up"), "the arm and the hand hang in the air all this time");
  const said = d.log.filter(says);
  near(said[0].t - t, 3700, "the word");
  near(said.at(-1).t - said[0].t, 2200, "it stays");
  d.between(t + 4630, t + 6800).forEach(assertInTime);
  assert.equal(pats(d.between(t + 4630, t + 6800)), 2, "then both go on");
  const last = d.log.findLast((x) => x.cat && x.cat.x !== HOME);
  assert.ok(last.cat.rest > 1.5, "he has sat long enough");
  assert.ok(last.cat.quiet > 4 && last.cat.quiet < 6, "nothing is worth chasing on the way home");
  assert.ok(d.log.findLast(mood("run")).t > t + 6800, "so he trots home at once");
});
/** Where Oyen can sit, how Buddy looks at him from there, and to which side Oyen looks back. */
const SPOTS = {
  "far on the left": [-300, -40, "up left", 1], "high on the left": [-300, -200, "up upleft", 1],
  "above, a little left": [-60, -160, "sky upleft", 1], "straight above": [-2, -180, "sky up", 0], "above, a little right": [34, -140, "sky upright", -1],
  "high on the right": [48, -70, "right upright", -1], "low on the right": [54, -30, "right right", -1],
};
/** The first pat begins with Oyen just there. */
function patAt(x, y) {
  const run = alone({ cat: { x, y, mood: "crouch", name: "crouch", hand: null, atHome: false }, pointer: { x: x + 8, y: y + 4, on: true } }).go(100);
  return run.see({ cat: { mood: "proud", name: "proud" } }).go(330);
}
test("Buddy looks to where Oyen really is, and Oyen to where Buddy is", () => {
  for (const [name, [x, y, buddy, oyen]] of Object.entries(SPOTS)) {
    const run = patAt(x, y).go(2250);
    assert.equal(run.look().cat.gx, oyen, `Oyen, ${name}`);
    assert.equal(face(run.go(800).look()), buddy, name);
    assert.equal(face(run.go(600).look()), "you you", "and always at you");
  }
});
test("when he is back, the arm moves to the hand and tries the fingers", () => {
  const d = settled(desktop());
  trip(d);
  d.until(says);
  const back = homeAgain(d), v = (ms) => d.at(back + ms);
  d.go(1200);
  assert.deepEqual([armOf(v(100)), !!v(100).hand], ["back null", true], "the arm is a little too short");
  assert.deepEqual([armOf(v(210)), v(210).hand], ["rest flat", null], "so it moves to the hand");
  assert.equal(v(210).chips.length, 2);
  assert.equal(face(v(210)), "lean away", "without looking");
  const all = d.between(back + 200, back + 740);
  assert.equal(all.filter((x, i) => x.pose.hand === "tap" && all[i - 1]?.pose.hand !== "tap").length, 2, "the fingers tap twice");
  assertClean(v(800), "after the joke");
  near(d.log.find((x) => x.t > back + 700 && x.pose.arm === "press").t - back, 930, "the next pat, as if nothing happened");
});
test("the chips fall between the two, never over Oyen's face", () => {
  const d = settled(desktop());
  trip(d);
  const back = homeAgain(d);
  d.go(1200);
  let seen = 0;
  for (const { oyen: { name, f }, chips } of d.between(back, d.t)) {
    const [, top] = oyenHead(name, f), cat = new Set(oyenCells(name, f, "S").filter(([, y]) => y < top + 12).map(([x, y]) => `${x + HOME} ${y}`));
    for (const { x, y } of chips) { seen++; assert.ok(!cat.has(`${x} ${y}`), `a chip at ${x}, ${y}`); }
  }
  assert.ok(seen > 50);
});

/* ---- from the second time on ---- */
test("later, out of the middle of a stroke: the hand goes along, pats him twice, and nobody says a word", () => {
  const d = jokeSeen(desktop());
  for (const [time, spot] of [["second", { x: -250, y: -160 }], ["third", FAR]]) {
    d.until(mood("petted"));
    d.go(500);
    const { ducked, sat } = trip(d, spot), t = d.until((v) => v.cat), given = d.until((v) => !v.cat);
    assert.equal(d.at(ducked + 34).pose.hand, null, `the hand goes along the ${time} time`);
    near(t - sat, 330, "the first pat");
    near(given - t, 2430, "two pats");
    assert.equal(pats(d.between(sat, given)), 2);
    d.between(t, given - 20).forEach(assertInTime);
    const home = homeAgain(d);
    assertClean(d.go(1000).look(), `after the ${time} time`);
    for (const v of d.between(ducked, home)) assert.deepEqual([v.speaks, face(v)], [false, "lean away"], "he keeps looking the other way");
  }
});
test("later, when the hand only rests on him: Buddy lifts it in time and lays the arm on the rock", () => {
  const d = jokeSeen(desktop());
  for (const spot of [{ x: -250, y: -160 }, FAR]) {
    const begin = d.t, { saw, ducked, sat } = trip(d, spot), arm = (t) => armOf(d.at(t));
    assert.deepEqual([arm(saw + 100), arm(ducked + 250), arm(sat)], ["up up", "rock hang", "rock hang"], "within a quarter of a second");
    const home = d.until((v) => v.oyen.hand === "head");
    d.go(450);
    assert.deepEqual([arm(home + 200), arm(d.t)], ["rock hang", "rest flat"], "he takes his time, and puts it back on Oyen's head");
    assert.equal(d.look().oyen.mood, "idle", "before the next pat");
    for (const v of d.between(begin, home + 200)) assertClean(v, "because it stayed with him");
    settled(d);
  }
});

/* ---- a visitor who does not wait ---- */
test("the pointer moves on before both have stopped: Oyen is free at once, and it starts over at his next stop", () => {
  const d = settled(desktop());
  trip(d);
  d.until((v) => v.cat);
  d.go(900).point(FAR.x + 10, FAR.y).go(FRAME);
  assert.ok(d.look().cat, "a small move is nothing");
  d.point(FAR.x + 60, FAR.y + 40).go(FRAME);
  assert.equal(d.look().cat, null, "a real one is");
  assert.ok(d.look().hand, "with the hand still on him");
  d.until(says);
  d.go(40_000);
  assert.equal(timesSaid(d.log), 1, "the word comes once");
  assertClean(d.look(), "in the end");
});
test("once both have stopped it is told to the end, even if the pointer moves on", () => {
  for (const after of [1250, 1700, 2500, 3600, 4000]) {
    const d = settled(desktop());
    trip(d);
    const t = d.until((v) => v.cat);
    d.go(after).point(FAR.x + 120, FAR.y + 30).until(says);
    near(d.t, Math.max(t + 3700, t + after), `the word, moved after ${after} ms`);
    d.go(t + 4500 - d.t);
    assert.deepEqual([face(d.look()), !!d.look().cat], ["you you", true], "he holds your eye");
    d.go(260);
    assert.deepEqual([d.look().pose.body, d.look().cat], ["lean", null], "and then Oyen may chase it");
  }
});
test("after the joke he follows a pointer that moves on, however slowly, and doesn't walk home instead", () => {
  for (const speed of [30, 100, 300]) for (let seed = 1; seed <= 5; seed++) {
    const d = settled(desktop({ seed })), when = `${speed} px a second, seed ${seed}`;
    trip(d);
    d.until((v) => v.cat);
    d.go(2500);
    const from = d.look().oyen.x;
    let { x, y } = FAR;
    const start = d.t;
    d.go(16_000, ({ oyen }) => { if (Math.abs(oyen.x - from) < 12 && x > -540) d.point((x -= speed / 2 / 60), y); });
    assert.ok(d.log.some((v) => v.t > 2500 && says(v)), `${when}: the joke is told`);
    const moved = d.log.find((v) => v.t > start && Math.abs(v.oyen.x - from) > 6);
    assert.ok(moved && moved.oyen.x < from, `${when}: he goes ${moved ? "home" : "nowhere"}`);
  }
});
test("small moves beside him don't cut the pat off, and then he still goes home", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const d = jokeSeen(desktop({ seed })), when = `seed ${seed}`, spot = { x: -250, y: -160 };
    d.until(mood("petted"));
    trip(d.go(500), spot);
    const t = d.until((v) => v.cat), { x } = d.look().oyen;
    for (let n = 1; n <= 8; n++) d.point(n % 2 ? 2 * x - spot.x - 6 : spot.x, spot.y).go(280); // from one side of him to the other
    assert.ok(d.between(t, t + 2200).every((v) => v.cat), `${when}: the whole pat`);
    assert.equal(pats(d.between(t, t + 2200)), 2, `${when}: both of them`);
    d.until((v) => Math.abs(v.oyen.x - HOME) < 1, "home");
    assert.ok(d.t - t < 6000, `${when}: home after ${Math.round(d.t - t)} ms`);
  }
});
test("he sits on a button that the visitor wants: he gets up at once, also in the middle of a pat", () => {
  const d = jokeSeen(desktop());
  d.until(mood("petted"));
  trip(d.go(500), { x: -250, y: -160 });
  d.until((v) => v.cat);
  d.go(300);
  const { x, y } = d.look().oyen, [px, py] = [d.world.x + x * 2, d.world.ground + y * 2], button = { l: px - 40, t: py - 60, r: px + 40, b: py + 10 };
  d.pair.point(px - 30, py - 50, button);
  d.go(FRAME);
  assert.equal(d.look().cat, null, "he is let go");
  const covers = ({ x: ox, y: oy }) => { const [l, b] = [d.world.x + (ox - 11) * 2, d.world.ground + oy * 2]; return l < button.r && l + 44 > button.l && b - 56 < button.b && b > button.t; };
  assert.ok(covers(d.look().oyen), "he is still on it");
  d.go(600);
  assert.ok(!covers(d.look().oyen), "but not for long");
  const off = d.t;
  d.go(5000);
  assert.ok(d.between(off, d.t).every((v) => !covers(v.oyen)), "and he stays off it");
});
test("a narrow window and a mouse: he wants to go in the moment a window closes, so no scene starts", () => {
  const d = desktop({ ...PHONE, windows: full(PHONE) }).go(1000);
  d.pair.point(40, 300);
  d.pair.uncover();
  d.set({ windows: [] }).go(3000, (v) => assert.ok(!!v.pose.hand !== !!v.hand, `${Math.round(v.t)} ms: one right hand`));
  assert.ok(d.log.some(mood("run")), "he runs");
});
test("a hand that is not quite still counts as resting", () => {
  const d = settled(desktop()).point(FAR.x, FAR.y), sat = d.until(mood("proud")), random = seeded(8), shake = () => Math.round(random() * 4) - 2;
  while (!d.look().cat && d.t < sat + 1000) d.point(FAR.x + shake(), FAR.y + shake()).go(FRAME);
  near(d.t - sat, 330, "the first pat");
});
test("a click on Oyen in the middle of a scene strokes him, and the joke still comes", () => {
  for (const ms of [200, 1400, 2600, 4000, 5000]) { // before the stop, in the silence, while Buddy looks, after the word, and while they go on
    const d = settled(desktop());
    trip(d);
    d.until((v) => v.cat);
    d.go(ms);
    assert.equal(d.stroke(), true, `after ${ms} ms`);
    assert.deepEqual([d.look().cat, d.look().oyen.mood], [null, "love"]);
    d.go(500);
    assert.deepEqual([d.look().pose.arm, d.look().hand.view, d.look().cat], ["rest", "flat", null], "the hand is still with him, and lies still");
    if (ms < 3700) d.until(says); else assert.equal(timesSaid(d.log), 1);
    assertClean(d.go(40_000).look(), "in the end");
  }
  const d = settled(desktop());
  trip(d);
  homeAgain(d);
  assert.equal(d.go(60).stroke(), true, "also at home, while the arm is reaching for the hand");
  assert.ok(d.go(FRAME).look().pose.hand);
  assert.equal(d.go(250).look().pose.arm, "rock");
});
test("a new visitor who goes straight to Oyen and clicks him always gets his purr", () => {
  for (const every of [170, 300, 500, 700]) for (let seed = 1; seed <= 25; seed++) {
    const random = seeded(seed * 7919), d = desktop({ seed }).go(3000 + random() * 20_000), way = 200 + random() * 500, from = d.t;
    d.go(way, ({ t }) => { const k = Math.min(1, (t - from) / (way - 100)); d.point(-295 + k * (HOME + 295), -182 + k * 158); });
    for (let n = 1; n <= 4; n++) {
      const when = `click ${n}, one every ${every} ms, visitor ${seed}`;
      const held = !!d.look().cat;
      assert.equal(d.stroke(), true, when);
      if (held) assert.ok(d.go(FRAME).look().pose.hand, `the hand is on the arm, ${when}`);
      d.go(every, ({ oyen }) => assert.ok(oyen.say, when));
    }
    assertClean(d.go(60_000).look(), "in the end");
  }
});
test("after a stroke, Buddy's arm takes its whole way back from the rock", () => {
  function comesBack(log, when) {
    const way = [], from = log.findLastIndex((v) => v.pose.arm === "rock");
    for (const { pose: { arm } } of log.slice(from + 1)) if (way.at(-1)?.[0] === arm) way.at(-1)[1]++; else way.push([arm, 1]);
    assert.ok(way[0][0] === "half" && way[0][1] > 2 && way[1][0] === "up" && way[1][1] > 3, `${JSON.stringify(way.slice(0, 3))} ${when}`);
  }
  for (let ms = 0; ms < 4500; ms += 90) {
    const chat = settled(desktop()).go(ms);
    chat.pair.talk(true);
    chat.go(500).stroke();
    comesBack(chat.go(4000).log, `in a chat, ${ms} ms`);
    const back = settled(desktop());
    trip(back);
    homeAgain(back);
    back.go(ms).stroke();
    comesBack(back.go(4000).log, `${ms} ms after he came home`);
    const again = settled(desktop());
    again.stroke();
    again.go(900).point(FAR.x, FAR.y).until(mood("notice"));
    again.go(ms % 300).stroke();
    comesBack(again.go(4000).log, `stroked again after ${ms % 300} ms of notice`);
  }
});
test("on the way home the hand lies on his head as it does at home: it never turns, and he sets off without a stray frame", () => {
  for (const to of [FAR, { x: -430, y: -12 }, { x: -60, y: -300 }, { x: 40, y: -200 }, { x: -90, y: -8 }]) for (const phone of [false, true]) {
    const d = settled(desktop({ phone })), where = `from ${to.x}, ${to.y}${phone ? " on a phone" : ""}`;
    trip(d, to);
    d.until(says);
    const left = d.until((v) => !v.cat, "he is let go"), back = homeAgain(d);
    assert.deepEqual([d.at(left - FRAME).oyen.name, d.at(left).oyen.name], ["petted", "run"], `${where}: from the last pat straight into the trot`);
    for (const { t, hand, oyen } of d.between(left - FRAME, back + 150)) assert.deepEqual(hand, { view: "flat", mirror: oyen.flip, dx: 0, dy: 0 }, `${where}, ${Math.round(t - back)} ms after he is back`);
  }
});
test("without its hand the arm is behind Oyen, so it never covers the hand that comes home", () => {
  for (const arm of ARMS) {
    const pose = { body: "lean", look: "away", say: "flat", arm, hand: null, lift: 0 }, { back, front } = drawBuddy(pose), [x, y] = WRIST[arm].cut;
    assert.ok(front.every((colour) => !colour), arm);
    if (arm !== "rock") assert.equal(back[(y + 2 + BUDDY.footY) * BUDDY.width + x + 1 + BUDDY.footX], MARBLE.g, `${arm}: you can see the gold pin`);
  }
});
test("a tap calls him on any screen, also just after the joke", () => {
  for (const phone of [false, true]) {
    const d = settled(desktop({ phone }));
    trip(d, { x: -300, y: -200 });
    d.until(says);
    d.until((v) => !v.cat && v.oyen.mood === "run", "he trots home");
    d.go(400);
    assert.ok(d.pair.call(300, 200));
    d.until(mood("proud"));
    const { x, y } = d.pair.view().oyen;
    assert.ok(Math.hypot(x - 300, y - 200) < 120, `he sits at ${Math.round(x)}, ${Math.round(y)}`);
  }
});
test("the chat opens while he still tries his fingers: the arm doesn't go to the rock", () => {
  for (const ms of [20, 100, 300, 500]) {
    const d = settled(desktop());
    trip(d);
    const back = d.until((v) => !v.hand, "the hand is back");
    d.go(ms).pair.talk(true);
    const arms = d.go(1500).between(back, d.t).map((v) => v.pose.arm);
    assert.ok(!arms.includes("rock") && !arms.includes("half"), `${ms} ms after it is back: ${[...new Set(arms)]}`);
  }
});
test("a window opens over Oyen in the middle of the joke: it is not told to nobody", () => {
  for (const ms of [300, 1300, 2500, 3300]) {
    const d = settled(desktop());
    trip(d);
    d.until((v) => v.cat);
    const { x, y } = d.go(ms).pair.view().oyen;
    d.set({ windows: [{ l: x - 90, t: y - 90, r: x + 90, b: y + 20 }] }).go(FRAME);
    assert.deepEqual([d.look().cat, d.look().speaks], [null, false], `after ${ms} ms`);
    d.go(15_000);
    assert.equal(timesSaid(d.log), 0);
    d.point(-250, -40).until(says, "the word, at a place where he can be seen");
  }
});
test("the visitor strokes Oyen at home: Buddy lays his arm on the rock meanwhile, and then goes on", () => {
  const d = settled(desktop());
  assert.equal(d.stroke(), true);
  assert.deepEqual([armOf(d.go(250).look()), d.look().hand], ["rock hang", null]);
  d.until((v) => v.oyen.hand === "head");
  assert.equal(d.go(450).look().pose.arm, "rest");
  const later = jokeSeen(desktop());
  later.stroke();
  const from = later.go(400).point(-180, -120).t, to = later.until(mood("run"));
  assert.deepEqual([...new Set(later.between(from, to).map((v) => v.pose.arm))], ["rock"], "called away meanwhile, he goes alone");
  const calm = settled(desktop()).set({ calm: true }).go(500), arms = [];
  calm.stroke();
  calm.go(4000, ({ pose: { arm } }) => { if (arms.at(-1) !== arm) arms.push(arm); });
  assert.deepEqual(arms, ["rock", "rest"], "with reduced motion there is nothing in between");
});
test("a click beside Oyen, or on Buddy's face, strokes nobody", () => {
  const d = settled(desktop()), { x, ground } = d.world;
  assert.deepEqual([[x + 2, ground - 90], [300, 300]].map((at) => d.pair.stroke(...at)), [false, false]);
  trip(d);
  d.until((v) => v.cat);
  const { cat } = d.go(500).look();
  for (const beside of [-200, -13, 13]) assert.equal(d.pair.stroke(x + (cat.x + beside) * 2, ground + (cat.y - 12) * 2), false);
  assert.ok(d.look().cat, "and the scene goes on");
});
test("no joke while its word would be hidden, or while somebody points at him", () => {
  const word = { l: 1050, t: 660, r: 1120, b: 690 }, d = settled(desktop({ windows: [word] })); // left of him, and not over Oyen
  trip(d);
  assert.equal(d.go(15_000).log.some((v) => v.cat || v.speaks), false, "behind a window");
  d.set({ windows: [] }).point(-250, -160).until(says, "once the window is gone");
  const e = settled(desktop());
  trip(e);
  e.pair.hover(true);
  assert.equal(e.go(1200).look().cat, null, "while the visitor points at him");
});
test("Oyen doesn't settle behind the open chat", () => {
  const chat = { l: 860, t: 420, r: 1170, b: 640 }, d = settled(desktop({ chat })).point(-60, -100).go(8000), { x, y } = d.pair.view().oyen;
  assert.ok(x + 22 <= chat.l || x - 22 >= chat.r || y <= chat.t || y - 56 >= chat.b, `he sits at ${x}, ${y}`);
});
test("the window gets smaller in the middle of a scene: Oyen is home at once, and the joke is not used up", () => {
  for (const small of [{ width: 900, x: 770 }, { width: 600, ground: 300, x: 470 }, { ground: 500 }]) for (const ms of [300, 1400, 2700, 3500]) {
    const d = settled(desktop());
    trip(d);
    d.until((v) => v.cat);
    d.go(ms).set(small).go(FRAME);
    assert.deepEqual([d.look().cat.x, d.look().cat.y], [HOME, 0], `he can't be outside the screen after ${ms} ms`);
    assertClean(d.go(1500).look(), "at home");
    assert.equal(timesSaid(d.log), 0, "nobody spoke to an empty desktop");
    d.set(COMPUTER).until(mood("idle"));
    trip(d, { x: -120, y: -90 });
    d.until(says, "the word at his next stop");
  }
  const d = settled(desktop(PHONE));
  d.pair.call(60, 300);
  d.until((v) => v.cat);
  assert.notEqual(d.set({ ground: 752 }).go(200).look().cat.x, HOME, "the address bar of a phone changes nothing");
});

/* ---- talking and pointing at him ---- */
test("he can be spoken to at any moment of any scene", () => {
  const story = {
    first: [14_000, (d) => settled(d).point(FAR.x, FAR.y)],
    again: [9000, (d) => { jokeSeen(d).until(mood("petted")); d.go(500).point(FAR.x, FAR.y); }],
  };
  for (const [name, [length, begin]] of Object.entries(story)) for (let ms = 0; ms < length; ms += 130) {
    const d = desktop(), when = `${name}, ${ms} ms`;
    begin(d);
    d.go(ms).pair.talk(true);
    d.pair.step(0);
    const v = d.look();
    assert.ok(["drop", "talk"].includes(v.pose.body), `he answers ${when}`);
    assert.deepEqual([v.cat, v.speaks, !!v.pose.hand], [null, false, !v.hand], `Oyen is his own, no word, one right hand, ${when}`);
    assert.equal(face(d.go(100, assertWhole).look()), "talk you");
    d.go(7000, (x) => { assertWhole(x); assert.deepEqual([x.cat, x.speaks, x.pose.body], [null, false, "talk"]); });
    d.pair.talk(false);
    if (!d.go(200).look().speaks) assert.equal(d.look().pose.body, "lean", `cheek back on the fist ${when}`);
    if (d.look().hand || d.look().cat) d.until((x) => !x.hand && !x.cat && x.oyen.hand === "head", "everyday life again");
    assertClean(d.look(), `after talking ${when}`);
  }
});
test("his head drops when the fist goes, his mouth moves, and the hand gives a slow pat every 4 s", () => {
  const run = alone().go(500), mouths = new Set(), lifts = [];
  run.brain.talk(true);
  assert.deepEqual([run.look().pose.body, run.look().pose.hand], ["drop", "flat"]);
  assert.deepEqual([run.go(70).look().pose.body, run.go(30).look().pose.body], ["drop", "talk"]);
  let arm = "";
  run.go(16_500, ({ t, pose }) => { mouths.add(pose.say); if (pose.arm === "up" && arm !== "up") lifts.push(t); arm = pose.arm; });
  assert.deepEqual([...mouths].sort(), ["flat", "open", "small"]);
  assert.equal(run.look().pose.say, "flat", "then he waits for you");
  assert.equal(lifts.length, 4);
  lifts.slice(1).forEach((t, i) => near(t - lifts[i], 4000, "one pat every 4 s"));
});
test("his mouth moves with every answer, and his head stays up", () => {
  const run = alone().go(500);
  run.brain.talk(true);
  run.go(5000);
  for (let n = 0; n < 3; n++) {
    let changes = 0, last = "flat";
    run.brain.answer();
    run.go(3000, (v) => { assert.equal(face(v), "talk you"); if (v.pose.say !== last) changes++; last = v.pose.say; });
    assert.ok(changes >= 6, `answer ${n}: ${changes} changes`);
    assert.equal(last, "flat", "and then it is shut");
  }
});
test("the same slow pat far away while he talks", () => {
  const d = settled(desktop());
  trip(d);
  d.pair.talk(true);
  d.go(1400);
  assert.ok(d.look().hand && !d.look().pose.hand);
  d.go(4000, (v) => { if (v.hand && v.oyen.mood === "idle") assertInTime(v); });
});
test("he looks at you within 100 ms of a hover, and gets bored again", () => {
  const run = alone().go(500), after = (ms) => face(run.go(ms).look());
  run.brain.hover(true);
  assert.deepEqual([after(100), after(4000)], ["you you", "you you"]);
  run.brain.hover(false);
  assert.deepEqual([after(17), after(100)], ["off cat", "lean cat"]);
  run.brain.hover(true);
  assert.equal(after(7000), "lean cat", "a visitor who never clicks");
  run.brain.talk(true);
  assert.equal(run.look().pose.body, "drop", "but a click always works");
});
test("pointing at him while the hand is away: he looks at the pointer, at his wrist, and at you", () => {
  const d = settled(desktop()), looks = [];
  trip(d);
  d.point(-6, -20).pair.hover(true);
  d.go(1100, (v) => { if (face(v) !== looks.at(-1)) looks.push(face(v)); });
  assert.deepEqual(looks, ["off cat", "up left", "bow wrist", "you you"]);
  d.pair.hover(false);
  d.point(FAR.x, FAR.y).until(says, "the joke still comes");
});
test("pointing at him in the silence: he looks up at once, and still says it", () => {
  const d = settled(desktop());
  trip(d);
  d.until((v) => v.cat);
  assert.equal(face(d.go(1500).look()), "lean away");
  const { t } = d;
  d.point(-6, -20).pair.hover(true);
  assert.equal(face(d.go(100).look()), "bow wrist");
  near(d.until(says) - t, 1390, "the word");
});

/* ---- phones, reduced motion, windows ---- */
const BESIDE_START = -149;
/** A phone with a window over the whole wallpaper. */
const phone = (more) => desktop({ ...PHONE, windows: full(PHONE), ...more }).go(500);
/** That window is closed. The stage does the same. */
const close = (d, windows = []) => { d.pair.uncover(); return d.set({ windows }); };
test("a phone: the first window is closed, and it has already happened", () => {
  const d = close(phone()), zero = d.t, v = d.go(FRAME).look();
  assert.deepEqual([v.cat.name, v.cat.x, v.cat.y, v.pose.hand], ["petted", BESIDE_START, 0, null], "he sits beside Start with the hand on his head");
  d.go(9000);
  const when = (test) => d.log.find((x) => x.t > zero && test(x)).t - zero, moments = (from, to) => different(d.between(zero + from, zero + to));
  assert.ok(moments(0, 880) > 2, "both are patting");
  assert.equal(moments(940, 1280), 1, "after 900 ms both stop");
  assert.equal(d.at(zero + 1000).pose.arm, "up");
  near(when((x) => x.pose.look === "wrist"), 2090, "he looks at his wrist");
  near(when(says), 3400, "the word");
  near(when((x) => x.t > zero + 100 && !x.cat), 5350, "one more pat, and Oyen trots home");
  assert.ok(d.log.every((x) => !x.cat?.quiet), "a tap may call him right away");
});
test("that only happens once, on a phone, and only to somebody who can see it", () => {
  const cases = {
    "on a computer": () => close(phone({ ...COMPUTER, windows: full(COMPUTER) })),
    "with reduced motion": () => close(phone({ calm: true })),
    "under another window": () => close(phone(), full(PHONE)),
    "on a window made wide": () => { const d = phone(); d.pair.uncover(); return d.set(COMPUTER); },
  };
  for (const [name, begin] of Object.entries(cases)) assert.equal(begin().go(3000).log.some((v) => v.cat || v.speaks), false, name);
  const again = close(phone()).go(20_000).set({ windows: full(PHONE) }).go(500), from = again.t;
  close(again).go(6000);
  assert.equal(again.between(from, again.t).some(says), false, "not a second time");
  const busy = phone();
  busy.pair.talk(true);
  close(busy).go(3000);
  assert.deepEqual([busy.look().cat, busy.look().pose.body], [null, "talk"], "not while he talks");
});
test("a phone: tapping Oyen or Buddy in the middle of that scene, he stays beside Start with the hand on", () => {
  for (const what of ["stroke", "talk"]) for (let ms = 100; ms < 5000; ms += 170) {
    const d = close(phone()).go(ms), when = `${what} after ${ms} ms`;
    assert.equal(d.look().cat.x, BESIDE_START, when);
    if (what === "talk") d.pair.talk(true); else assert.equal(d.stroke(), true, when);
    const v = d.go(FRAME).look();
    assert.deepEqual([v.cat, !!v.hand, v.pose.hand], [null, true, null], `the hand stays with him, ${when}`);
    assert.ok(Math.abs(v.oyen.x - BESIDE_START) < 1 && v.oyen.y === 0, `and he stays there, ${when}`);
    d.go(300, (x) => assert.ok(x.hand && !x.pose.hand, when));
    if (what === "talk") d.pair.talk(false);
    assertClean(d.go(30_000).look(), `in the end, ${when}`);
  }
});
test("a tap on the wallpaper calls him like the pointer does, also out of a scene", () => {
  const d = settled(desktop(PHONE)), tap = (x, y) => d.pair.call(x, y);
  assert.equal(tap(60, 300), true);
  assert.equal(d.look().hunting, true);
  d.until(says);
  homeAgain(d);
  assertClean(d.go(1000).look(), "after the tap");
  const early = close(phone()).go(500);
  assert.equal(early.pair.call(200, 200), true);
  assert.equal(early.look().oyen.mood, "notice", "the tap wins");
  early.until(says, "and the joke comes there");
  assert.equal(desktop({ ...PHONE, calm: true }).pair.call(60, 300), false, "with reduced motion he stays");
  assert.equal(settled(desktop(PHONE)).pair.call(288, 790), false, "and a tap on himself is no call");
});
test("the phone is turned just after a tap: he never gets stuck, and the hand comes home", () => {
  const upright = PHONE, sideways = { ...PHONE, width: 844, ground: 354, x: 792 };
  for (const [from, to, x, y] of [[sideways, upright, 500, 120], [upright, sideways, 200, 600]]) for (let ms = 100; ms < 2500; ms += 50) {
    const d = settled(desktop(from));
    d.pair.call(x, y);
    assertClean(d.go(ms).set(to).go(25_000).look(), `turned after ${ms} ms`);
  }
});
test("reduced motion: the hand lies on him, nothing plays, and a click still works", () => {
  const d = desktop({ calm: true }).point(FAR.x, FAR.y);
  d.go(60_000, (v) => assert.deepEqual([v.cat, v.speaks, v.chips], [null, false, []]));
  assert.ok(different(d.log) <= 2, "at most two pictures in a minute");
  d.pair.talk(true);
  const from = d.go(FRAME).t;
  assert.deepEqual([face(d.look()), d.look().pose.say], ["talk you", "flat"]);
  d.go(9000);
  assert.ok(different(d.between(from, d.t)) <= 2, "and he keeps still while he talks");
  d.pair.talk(false);
  assert.equal(d.go(FRAME).look().pose.body, "lean");
});
test("reduced motion or a window in the middle of any scene ends it cleanly", () => {
  const corner = [{ l: 1130, t: 600, r: 1280, b: 764 }];
  for (const change of [{ calm: true }, { windows: corner }, { windows: full(COMPUTER) }]) for (let ms = 0; ms < 14_000; ms += 310) {
    const d = settled(desktop()).point(FAR.x, FAR.y).go(ms).set(change).go(2 * FRAME), when = `${JSON.stringify(change)} at ${ms} ms`;
    assert.equal(d.look().cat, null, when);
    if (change.windows) assert.equal(d.look().speaks, false, when);
    d.go(15_000, (v) => { assertWhole(v); assert.equal(v.cat, null, when); });
    assertClean(d.look(), when);
  }
});
test("covered by a window: no scene starts, and it comes once he can be seen again", () => {
  const d = settled(desktop({ windows: [{ l: 1130, t: 600, r: 1280, b: 764 }] }));
  trip(d);
  d.go(1000);
  assert.deepEqual([d.look().cat, !!d.look().hand], [null, true]);
  d.go(8000).set({ windows: [] }).until(mood("idle"));
  trip(d, { x: -200, y: -200 });
  d.until(says);
});
test("a window over Oyen's place: he waits elsewhere with the hand on, and brings it back when it closes", () => {
  const d = settled(desktop());
  trip(d);
  d.go(FRAME).set({ windows: [{ l: 700, t: 60, r: 1280, b: 764 }] }).go(9000);
  const { oyen, hand, cat } = d.look();
  assert.ok(hand && !cat && oyen.x * 2 + 1150 < 690, `he waits at ${oyen.x}`);
  d.set({ windows: [] }).until((v) => !v.hand, "the hand is back");
  assertClean(d.go(1500).look(), "in the end");
});

/* ---- everyday life ---- */
test("a pointer that only rests for a moment: a tired Oyen still gets home, has his pat, and chases again", () => {
  const circle = (s) => ({ x: -265 + 175 * Math.cos(s * 0.7), y: -207 + 100 * Math.sin(s * 0.7) });
  for (const [moves, rests] of [[1, 1.5], [2, 1], [1, 1]]) for (let seed = 1; seed <= 6; seed++) {
    const d = desktop({ seed }), when = `${moves} s moving, ${rests} s resting, seed ${seed}`;
    let away = 0, longest = 0, back = 0, left = 0;
    for (let n = 0, way = 0; n < 90 * 60; n++) {
      if ((n / 60) % (moves + rests) < moves) { const { x, y } = circle((way += 1 / 60)); d.point(x, y); }
      d.go(FRAME, ({ oyen }) => {
        const home = Math.abs(oyen.x - HOME) < 1 && Math.abs(oyen.y) < 1;
        if (home && away) back++;
        if (!home && !away) left++;
        away = home ? 0 : away + 1 / 60;
        longest = Math.max(longest, away);
      });
    }
    assert.ok(longest < 25 && back > 1 && left > 1, `${when}: up to ${Math.round(longest)} s away, home ${back} times, off again ${left} times`);
  }
});
test("20 quiet seconds: he is still for at least 16 of them", () => {
  // His drawings only change when he moves, so every change counts as 0.3 s of movement. Two changes closer together overlap.
  for (let seed = 1; seed <= 12; seed++) {
    const busy = [];
    let key = "", left = 0, sum = 0;
    desktop({ seed }).go(120_000, (v) => { const now = drawing(v); left = key && now !== key ? 18 : left - 1; key = now; busy.push(left > 0 ? 1 : 0); });
    busy.forEach((b, i) => { sum += b - (busy[i - 1200] ?? 0); assert.ok(sum / 60 <= 4, `seed ${seed}, at ${(i / 60).toFixed(1)} s: ${(sum / 60).toFixed(1)} s of movement`); });
  }
});
test("no drawing at home lasts a single frame", () => {
  const changes = [];
  desktop().go(60_000, (v) => { if (armOf(v) !== changes.at(-1)?.arm) changes.push({ arm: armOf(v), t: v.t }); });
  changes.slice(1, -1).forEach(({ arm, t }, i) => assert.ok(changes[i + 2].t - t > 60, `${arm} for ${Math.round(changes[i + 2].t - t)} ms at ${Math.round(t)} ms`));
});
test("the hand on Oyen goes down with his head in every stroke, and lies still on his belly while he sleeps", () => {
  const d = desktop(), steps = {};
  /** How many pixels of his head are under the hand. Left of -18 there is only the hand. */
  function touching({ pose, oyen }) {
    const { front } = drawBuddy(pose);
    return oyenCells(oyen.name, oyen.f, "S").filter(([x, y]) => y < -14 && x + HOME < -18 && front[(y + BUDDY.footY) * BUDDY.width + x + HOME + BUDDY.footX]).length;
  }
  d.go(3600, (v) => {
    if (v.oyen.mood !== "petted") return;
    const step = `${v.pose.arm} ${v.oyen.f}`;
    steps[step] = (steps[step] ?? 0) + 1;
    if (v.pose.arm !== "up") assert.ok(touching(v) >= 10, step);
  });
  assert.deepEqual(Object.keys(steps).filter((s) => steps[s] > 1).sort(), ["press 0", "rest 1", "slide 0", "up 1"]);
  d.until(mood("sleep"));
  assert.deepEqual([d.go(200).look().pose.arm, d.look().pose.look], ["low", "shut"]);
  const from = d.t;
  d.go(60_000);
  assert.equal(different(d.between(from, d.t)), 1, "nobody moves");
});

/* ---- a visitor who can't sit still ---- */
const poses = new Map(), hands = new Map();
const keep = (v) => { poses.set(JSON.stringify(v.pose), v.pose); if (v.hand) hands.set(`${v.hand.view} ${v.hand.mirror}`, v.hand); };
/** Points, clicks, hovers, opens windows, resizes and turns motion off, all at random. */
function restless(seed, steps, each) {
  const d = desktop({ seed }), random = seeded(seed * 31 + 5), corner = [{ l: 1130, t: 600, r: 1280, b: 764 }];
  let talking = false;
  const actions = [
    [0.5, () => d.point(-560 + random() * 540, -random() * 340)],
    [0.1, () => d.pair.talk(talking = !talking)],
    [0.1, () => d.pair.hover(random() < 0.5)],
    [0.06, () => d.set({ windows: random() < 0.4 ? (random() < 0.5 ? corner : full(d.world)) : [] })],
    [0.04, () => d.stroke()],
    [0.03, () => d.set({ calm: random() < 0.3 })],
    [0.03, () => d.pair.uncover()],
    [0.03, () => d.pair.answer()],
    [0.03, () => { const less = Math.round(random() * 3) * 120; d.set({ width: 1280 - less, x: 1150 - less }); }],
    [0.03, () => d.pair.ignore(random() * 1280, random() * 760)],
    [0.05, () => d.pair.call(random() * 1200, random() * 700)],
  ];
  for (let n = 0; n < steps; n++) {
    let k = random();
    (actions.find(([share]) => (k -= share) < 0) ?? actions[0])[1]();
    d.go(random() * 2600, (v) => each(v, talking));
  }
  d.pair.hover(false);
  if (talking) d.pair.talk(false);
  return d.set({ windows: [], calm: false }).go(25_000);
}
test("a quarter of an hour of moving, clicking, hovering and opening windows breaks nothing", () => {
  for (const seed of [7, 99, 2024]) {
    const d = restless(seed, 240, (v, talking) => {
      assertWhole(v);
      keep(v);
      assert.equal(!!v.pose.hand, !v.hand, "always exactly one right hand");
      if (talking) assert.ok(["drop", "talk"].includes(v.pose.body) && !v.cat);
    });
    assertClean(d.look(), `at the end, seed ${seed}`);
  }
});
test("the hand on his head fits him in every single frame: when he runs, turns, stops, comes home, and is let go", () => {
  const RUN = { N: "behind", NE: "behind", S: "flat" }, count = { turned: 0, released: 0, home: 0 };
  for (const seed of [5, 61, 700, 81]) restless(seed, 150, () => {}).log.forEach(({ t, hand, cat, oyen }, i, log) => {
    if (!hand) return;
    const before = log[i - 1], moves = ["run", "pounce", "skid"].includes(oyen.name);
    const when = `seed ${seed}, ${Math.round(t)} ms: ${before?.oyen.name} to ${oyen.name} ${oyen.dir}, "${hand.view}"`;
    assert.ok((!moves ? ["flat", "tap", "up", "over"] : RUN[oyen.dir] ? [RUN[oyen.dir]] : oyen.name === "skid" ? ["side", "over"] : ["side", "flat"]).includes(hand.view), when); // flat on the way home
    assert.equal(hand.mirror, (moves && hand.view !== "flat" && !RUN[oyen.dir]) || oyen.flip, `${when}: the wrist is behind him on a chase, and turned with him when he sits`);
    if (before?.cat && !cat) { count.released += before.cat.flip; assert.deepEqual(hand, { view: "flat", mirror: oyen.flip, dx: 0, dy: 0 }, `${when}: he is let go, and nothing jumps`); }
    if (cat?.x === HOME && !before.cat) { count.home++; assert.deepEqual([hand, oyen.name], [{ view: "flat", mirror: false, dx: 0, dy: 0 }, "sit"], `${when}: he is home, and it lies on his head at once`); }
    count.turned += oyen.flip;
  });
  assert.ok(count.turned > 300 && count.released > 2 && count.home > 2, JSON.stringify(count));
});

/* ---- every drawing ---- */
const BODIES = { lean: ["cat", "away", "shut"], off: ["cat", "away"], drop: ["away"], bow: ["wrist"], up: ["left", "upleft", "you"], sky: ["up", "upleft", "upright"], right: ["right", "upright"], you: ["you"], talk: ["you"] };
const ARMS = ["rest", "press", "slide", "back", "up", "half", "low", "rock"], VIEWS = ["flat", "tap", "up", "side", "behind", "over"];
test("every pose can be drawn, in the right colours, and never leaves the grid", () => {
  const some = { body: "lean", look: "cat", say: "flat", arm: "rest", hand: "flat", lift: 0 }, all = new Map(poses);
  const add = (more) => all.set(JSON.stringify(more), { ...some, ...more });
  for (const [body, looks] of Object.entries(BODIES)) for (const look of looks) for (const say of ["flat", "small", "open"]) add({ body, look, say });
  for (const arm of ARMS) for (const hand of [null, "flat", "tap", "up", "hang"]) for (const lift of [0, 1]) add({ arm, hand, lift });
  const allowed = new Set([...Object.values(MARBLE), INK]);
  function check(name, px, low) {
    px.forEach((colour, i) => {
      if (!colour) return;
      const x = i % BUDDY.width, y = Math.floor(i / BUDDY.width);
      assert.ok(allowed.has(colour), `${name}: ${colour}`);
      assert.ok(x > 0 && x < BUDDY.width - 1 && y > 0 && y <= low, `${name} is cut off at ${x}, ${y}`);
    });
    assert.ok(px.filter(Boolean).length > 40, `${name} is empty`);
  }
  for (const [name, pose] of all) {
    const { back, front } = drawBuddy(pose);
    check(name, back, BUDDY.footY);
    if (pose.hand) check(name, front, BUDDY.footY);
    assert.deepEqual(drawBuddy(pose), { back, front }, "the same pose is always the same drawing");
  }
  for (const view of VIEWS) for (const mirror of [false, true]) check(`${view} ${mirror}`, drawHand(view, mirror), BUDDY.height - 2);
});
test("every pose he shows in all these scenes is one of the drawings, and every drawing is used", () => {
  desktop().go(90_000, keep); // until he sleeps
  const d = jokeSeen(desktop());
  d.pair.talk(true);
  d.go(500).pair.talk(false);
  d.go(500).log.forEach(keep);
  for (const [x, y] of Object.values(SPOTS)) patAt(x, y).go(5000, keep);
  const stroked = settled(desktop());
  stroked.stroke();
  stroked.go(3000, keep);
  const known = Object.entries(BODIES).flatMap(([body, looks]) => looks.map((look) => `${body} ${look}`)), all = [...poses.values()], used = (list) => [...new Set(list)].sort();
  assert.deepEqual(used(all.map((pose) => face({ pose }))), known.sort());
  assert.deepEqual(used(all.map((pose) => pose.arm)), [...ARMS].sort());
  assert.deepEqual(used([...hands.values()].map((hand) => hand.view)), [...VIEWS].sort());
});
test("the hand reads as a hand on Oyen: separate fingers, an outline all round, no bigger than Buddy's face, and his eyes stay free", () => {
  for (const view of VIEWS) {
    const cells = handCells(view), marble = [...cells].filter(([, colour]) => colour !== MARBLE.o).map(([at]) => at.split(" ").map(Number));
    for (const [x, y] of marble) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(cells.has(`${x + dx} ${y + dy}`), `${view} has a hole in its outline at ${x}, ${y}`);
    // Fingers: how many pieces of lit marble one row or one column goes through. Between them is air or shade.
    const lit = marble.filter(([x, y]) => [MARBLE.w, MARBLE.l].includes(cells.get(`${x} ${y}`)));
    const pieces = (across, along) => Math.max(...[...Map.groupBy(lit, (at) => at[across]).values()].map((line) => {
      const at = line.map((p) => p[along]).sort((a, b) => a - b);
      return at.filter((n, i) => n !== at[i - 1] + 1).length;
    }));
    assert.ok(Math.max(pieces(0, 1), pieces(1, 0)) >= 3, `${view}: ${pieces(0, 1)} fingers below each other, ${pieces(1, 0)} beside each other`);
    assert.ok([...cells.values()].includes(MARBLE.g), `${view} has its ring`);
    const [wide, high] = [0, 1].map((n) => { const at = marble.map((p) => p[n]); return Math.max(...at) - Math.min(...at) + 1; });
    assert.ok(wide <= 16 && high <= 12, `${view} is ${wide} × ${high}. His face is 18 high`);
  }
  for (const [name, dir, view, mirror] of [["sit", "S", "flat", false], ["petted", "S", "flat", false], ["proud", "S", "flat", true], ["run", "E", "side", true], ["run", "SE", "side", true], ["crouch", "E", "flat", true]]) for (const f of [0, 1]) {
    const [, top] = oyenHead(name, f, dir), eyes = oyenCells(name, f, dir).filter(([, y, colour]) => colour === PUPIL && y <= top + 9).length;
    const covered = eyes - eyesFree({ hand: { view, mirror, dx: 0, dy: 0 }, oyen: { name, f, dir } });
    assert.ok(covered <= 2, `${name} ${dir} ${f}: ${covered} dark pixels of his eyes are covered`);
  }
});
test("the right hand is joined to the arm in every pose", () => {
  for (const [arm, hand] of [["rest", "flat"], ["rest", "tap"], ["press", "flat"], ["slide", "flat"], ["up", "up"], ["half", "flat"], ["low", "flat"], ["rock", "hang"]]) {
    const { front } = drawBuddy({ body: "lean", look: "cat", say: "flat", arm, hand, lift: 0 }), left = new Set([...front.keys()].filter((i) => front[i] && front[i] !== MARBLE.o)), next = [[...left][0]];
    for (const i of next) if (left.delete(i)) for (const step of [1, BUDDY.width - 1, BUDDY.width, BUDDY.width + 1]) next.push(i + step, i - step);
    assert.equal(left.size, 0, `${arm} ${hand}`);
  }
});
