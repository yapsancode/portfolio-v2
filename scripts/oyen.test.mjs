// Run with node --test scripts/oyen.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

const { createOyen } = loadTs("src/components/desktop/oyen/roam.ts");

// A 1280 × 800 desktop with Buddy at the bottom right. The clock and the dice are fixed.
const base = {
  width: 1280, ground: 764, scale: 2, home: { x: 1128, y: 764 }, buddy: true, calm: false,
  buddyBox: { l: 1150, t: 656, r: 1229, b: 764 }, windows: [], icons: [],
};
const about = { l: 100, t: 60, r: 780, b: 620 };
function desktop(changes = {}, seed = 7) {
  const world = { ...base, ...changes };
  const cat = createOyen(world, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const run = (seconds, each) => { for (let t = 0; t < seconds; t += 1 / 60) { cat.step(1 / 60); each?.(cat.state, cat.view()); } };
  return { cat, world, run };
}
const boxOf = ({ x, y }) => ({ l: x - 22, r: x + 22, t: y - 56, b: y });
const overlaps = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

test("Buddy pats him while nothing moves, then he naps", () => {
  const { cat, run } = desktop(), moods = new Set();
  run(3);
  assert.equal(cat.view().hand, "stroke");
  run(90, (s) => moods.add(s.mood));
  assert.ok(moods.has("wash") && moods.has("sleep"), [...moods].join());
  assert.deepEqual([cat.state.x, cat.state.y], [1128, 764]);
});

test("Without Buddy he waits in his place", () => {
  const { cat, run } = desktop({ buddy: false, buddyBox: null });
  run(10, (_, v) => assert.equal(v.hand, null));
  assert.equal(cat.state.atHome, true);
});

test("He chases a moving pointer, stops beside it and comes home for a pat", () => {
  const { cat, run } = desktop(), moods = new Set();
  cat.point(900, 200);
  run(5, (s) => { moods.add(s.mood); assert.ok(s.gap > 0 || s.mood !== "proud", "he sat on the pointer"); });
  for (const mood of ["notice", "crouch", "run", "pounce", "proud"]) assert.ok(moods.has(mood), `never ${mood}`);
  run(5);
  assert.equal(cat.state.atHome, true);
  assert.equal(cat.view().hand, "stroke");
});

test("Moving inside a window never sets him off, but he looks", () => {
  const { cat, run } = desktop({ windows: [about] });
  for (let i = 0; i < 60; i++) { cat.ignore(200 + i * 5, 300); run(0.05); }
  assert.equal(cat.state.atHome, true);
  assert.equal(cat.state.mood, "petted");
});

test("Going into a window calls off the chase", () => {
  const { cat, run } = desktop({ windows: [about] });
  cat.point(1000, 100);
  run(1);
  assert.equal(cat.state.mood, "run");
  cat.ignore(500, 300);
  run(5);
  assert.equal(cat.state.atHome, true);
});

test("He never settles on a window, on Buddy or off the screen", () => {
  const { cat, world, run } = desktop({ windows: [about] });
  for (const [x, y] of [[790, 300], [1200, 700], [5, 5], [1279, 5], [440, 40], [440, 640], [1279, 760], [0, 760]]) {
    cat.point(x, y);
    run(6, (s) => {
      if (!["proud", "bat", "idle"].includes(s.mood) || s.atHome) return;
      const box = boxOf(s);
      assert.ok(!overlaps(box, about), `on the window near ${x},${y}`);
      assert.ok(!overlaps(box, world.buddyBox), `on Buddy near ${x},${y}`);
      assert.ok(box.l >= 0 && box.r <= world.width && box.t >= 0 && box.b <= world.ground, `off the screen near ${x},${y}`);
    });
  }
});

test("He moves off the icon the visitor points at", () => {
  const icon = { l: 20, t: 200, r: 110, b: 280 }, { cat, run } = desktop({ icons: [icon] });
  cat.point(65, 240, icon);
  run(4, (s) => { if (["proud", "bat", "idle"].includes(s.mood) && !s.atHome) assert.ok(!overlaps(boxOf(s), icon)); });
  assert.ok(cat.state.gap > 0);
});

test("A quick pass over the wallpaper never costs him his pats", () => {
  for (const seconds of [0.1, 0.3, 0.6, 0.8]) {
    const { cat, run } = desktop({ windows: [about] });
    run(3);
    for (let t = 0; t < seconds; t += 0.05) { cat.point(790 + t * 200, 600 + t * 150); run(0.05); }
    cat.ignore(900, 790);
    let pats = 0;
    run(60, (_, v) => { if (v.hand === "stroke") pats++; });
    assert.ok(pats > 60 * 10, `${seconds} s over the wallpaper: ${Math.round(pats / 60)} s of patting`);
  }
});

test("Buddy's hand follows him: strokes, rests on his head, then on his belly", () => {
  const { run } = desktop(), hands = new Set();
  run(90, (s, v) => hands.add(`${s.mood}:${v.hand}`));
  for (const pair of ["petted:stroke", "idle:head", "sleep:belly"]) assert.ok(hands.has(pair), [...hands].join());
});

test("A restless visitor does not keep him running all the time", () => {
  for (const every of [1, 2, 4]) {
    const time = { moving: 0, chasing: 0, all: 0 };
    // One run depends a lot on the dice, so this is the average of ten.
    for (let seed = 1; seed <= 10; seed++) {
      const { cat, run } = desktop({}, seed * 7919);
      let tired = false, side = 1;
      for (let t = 0; t < 120; t += every) {
        side = -side;
        cat.point(640 + side * 380, 300 + (t % 5) * 60);
        run(every, (s) => {
          const moving = ["run", "pounce", "skid"].includes(s.mood);
          time.all++; time.moving += moving; time.chasing += moving && !s.goingHome;
          tired ||= s.mood === "tired";
        });
      }
      assert.ok(tired, `never tired with a move every ${every} s`);
    }
    // The walk home counts as moving, but it is slow and quiet.
    assert.ok(time.moving / time.all < 0.5, `moves ${Math.round(100 * time.moving / time.all)}% with a move every ${every} s`);
    assert.ok(time.chasing / time.all < 0.35, `chases ${Math.round(100 * time.chasing / time.all)}% with a move every ${every} s`);
  }
});

test("Tapping on a phone calls him every time, however often", () => {
  const { cat, run } = desktop({ width: 390, ground: 808, scale: 1.5, home: { x: 297, y: 808 }, buddyBox: { l: 312, t: 736, r: 364, b: 808 } });
  for (let i = 0; i < 10; i++) {
    cat.point(i % 2 ? 330 : 90, i % 2 ? 620 : 260, null, true);
    run(2.6);
    assert.ok(cat.state.gap < 60, `tap ${i + 1}: ${JSON.stringify(cat.state)}`);
  }
});

test("He gets tired of an endless chase and rests before the next one", () => {
  const { cat, run } = desktop();
  let tired = false;
  for (let t = 0; t < 40 && !tired; t += 0.05) {
    cat.point(640 + Math.cos(t * 2.4) * 560, 380 + Math.sin(t * 2.4) * 300);
    run(0.05, (s) => { tired ||= s.mood === "tired"; });
  }
  assert.ok(tired);
});

test("A window that opens over him, or over his home, never traps him", () => {
  const { cat, world, run } = desktop();
  cat.point(500, 300);
  run(2.6);
  cat.ignore();
  const cover = { l: 0, t: 0, r: 900, b: 700 };
  cat.resize({ ...world, windows: [cover] });
  run(5);
  assert.equal(cat.state.atHome, true);
  cat.point(1000, 80);
  run(3);
  cat.ignore();
  const corner = { l: 1000, t: 500, r: 1280, b: 764 };
  cat.resize({ ...world, windows: [corner] });
  run(8);
  assert.ok(!overlaps(boxOf(cat.state), corner), JSON.stringify(cat.state));
});

test("Reduced motion keeps him home with a still hand on his head", () => {
  const { cat, run } = desktop({ calm: true });
  run(2);
  const frames = new Set();
  cat.point(300, 300);
  run(20, (s, v) => { frames.add(`${v.name}${v.f}`); assert.equal(s.atHome, true); assert.equal(v.bits.length, 0); });
  assert.deepEqual([...frames], ["petted0"]);
});

test("Clicking him earns a purr, and too many clicks earn a stare", () => {
  const { cat, run } = desktop();
  assert.ok(cat.touches(1128, 740) && !cat.touches(1000, 740));
  cat.pet();
  assert.equal(cat.view().say, "Prrr. Lagi.");
  for (let i = 0; i < 3; i++) { run(0.2); cat.pet(); }
  assert.equal(cat.view().say, "Apa tengok-tengok?");
  run(3);
  assert.equal(cat.view().say, "");
});

test("A tap on a phone brings him over", () => {
  const { cat, run } = desktop({ width: 390, ground: 808, scale: 1.5, home: { x: 297, y: 808 }, buddyBox: { l: 312, t: 736, r: 364, b: 808 } });
  cat.point(200, 300, null, true);
  cat.step(0.001);
  assert.equal(cat.hunting, true);
  run(3);
  assert.equal(cat.hunting, false);
  assert.ok(cat.state.gap < 60 && cat.state.y < 420, JSON.stringify(cat.state));
});
