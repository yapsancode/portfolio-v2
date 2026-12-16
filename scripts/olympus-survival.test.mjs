import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTs } from "./load-ts.mjs";

const g = loadTs("src/components/games/olympus/olympus.ts");
const { catalogue, offerPerks, popup } = loadTs("src/components/games/olympus/survival.ts");
const { rewardLabels } = loadTs("src/components/games/olympus/draw.ts");
const { DAILY_RULES } = loadTs("src/lib/games/olympus/arcade.ts");
const { SEASONS } = loadTs("src/lib/games/olympus/seasons.ts");
const { parseSurvivalResult, maxSurvivalScore } = loadTs("src/lib/games/olympus/leaderboard.ts");
const idle = { thrust: false, left: false, right: false, fire: false };
const dt = 1 / 60;
const box = { x: 420, y: 320, w: 400, h: 400 };
const mask = Array.from({ length: 288 }, (_, i) => i % 16 === 0 ? 0 : i % 16 === 15 ? 0.2 : 1);
function flight(modifier, seed = 72, opts = {}) {
  return g.createWorld({
    w: 1280, h: 720, particleScale: 0, statue: g.createStatue(box, 16, 18, mask),
    random: () => { throw Error("The flight must use its own seed."); },
    level: 6, upgrades: { hull: 3, shield: 4, blaster: 4 },
    survival: { seed, modifier }, ...opts,
  });
}
function tick(w, count = 1, input = idle) {
  let events;
  for (let i = 0; i < count; i++) events = g.step(w, input, dt);
  return events;
}
function shootAt(w, x, y) {
  w.bullets.push({ x, y, vx: 0, vy: 0, life: 1 });
  return tick(w);
}
function rockAt(x, y, extra) {
  return { x, y, vx: 0, vy: 0, size: 2, r: 10, angle: 0, spin: 0, shape: [1, 1, 1], ...extra };
}
function collide(w) {
  w.rocks = [rockAt(w.ship.x, w.ship.y)];
  w.ship.safe = 0;
  return tick(w);
}
function wake(w) {
  for (let i = 0; i < 40 * 60; i++) {
    w.ship.safe = 1;
    if (w.survival.draft) assert.ok(g.choosePerk(w, "guide"));
    tick(w);
    if (w.phase === "boss") { w.ship.safe = 100; return; }
  }
  assert.fail("Guardian never woke");
}
function hitEye(w) {
  const tile = w.statue.breakOrder.findLast(t => t.solid && t.attached);
  const p = g.tileOrigin(w.statue, tile);
  return shootAt(w, p.x + p.w / 2, p.y + p.h / 2);
}
/** Inject precise hits to exercise every transition, including shot-proof finale reveals. */
function finishGuardian(w) {
  for (let i = 0; i < 300 && w.phase === "boss"; i++) hitEye(w);
  assert.equal(w.phase, "crumbling");
  for (let i = 0; i < 180; i++) {
    const events = tick(w);
    assert.ok(!events.some(e => e.type === "won"));
    const draft = events.find(e => e.type === "draft");
    if (draft) {
      assert.equal(draft.starter, false);
      return draft.choices;
    }
  }
  assert.fail("No perk draft after crumble");
}

test("fresh survival ignores all campaign progress, wakes promptly and never before the minimum", () => {
  const w = flight();
  assert.equal(w.level, 1);
  assert.equal(w.lives, 3);
  assert.equal(w.ship.safe, 3);
  assert.equal(w.upgrades.blaster, 0);
  assert.equal(w.survival.defeated, 0);
  assert.equal(g.choosePerk(w, "cache"), false);
  wake(w);
  assert.ok(w.time >= 37 && w.time <= 38.1);
  const fast = flight("storm");
  assert.equal(fast.level, 4);
  wake(fast);
  assert.ok(fast.time < 21);
  const rushing = flight();
  rushing.rocks = [];
  g.setTargets(rushing, Array.from({ length: 20 }, (_, i) => ({ id: String(i), kind: "icon", x: 1, y: 1, w: 80, h: 50 })));
  for (let i = 0; i < 20; i++) shootAt(rushing, 10, 10);
  assert.equal(rushing.phase, "play");
  wake(rushing);
  assert.ok(rushing.time >= 11 && rushing.time < 12);
});

test("the first pick rewards active players once, pauses play, and keeps the damaged desktop intact", () => {
  const w = flight();
  w.rocks = [];
  w.spawnIn = 90;
  g.setTargets(w, Array.from({ length: 4 }, (_, i) => ({ id: String(i), kind: "icon", x: 1, y: 1, w: 80, h: 50 })));
  for (let i = 0; i < 3; i++) shootAt(w, 10, 10);
  tick(w, 60 * 8 - 4);
  assert.equal(w.survival.draft, null);
  const draft = [...tick(w), ...tick(w)].find(e => e.type === "draft");
  assert.ok(draft.starter);
  assert.equal(w.phase, "play");
  assert.ok(w.time >= 8);
  assert.equal(draft.choices[0].id, "guide");
  assert.equal(new Set(draft.choices.map(c => c.id)).size, 3);
  const state = JSON.stringify(w);
  tick(w, 300, { ...idle, joystick: { x: 0.9, y: -0.1 }, fire: true });
  assert.equal(JSON.stringify(w), state);
  assert.ok(!g.choosePerk(w, "wing"));
  assert.ok(g.choosePerk(w, "guide"));
  assert.ok(!g.choosePerk(w, "guide"));
  assert.equal(w.survival.perks.guide, 1);
  assert.equal(w.time, JSON.parse(state).time);
  assert.deepEqual(w.destroyedIcons, ["0", "1", "2"]);
  assert.equal(w.targets.length, 1);
  assert.equal(w.ship.safe, 2);
  tick(w, 120);
  assert.equal(w.survival.draft, null);
  assert.ok(w.time > 10);
});

test("the anger trigger waits for a scoring pilot, then for a lost ship to regain control", () => {
  const w = flight("fragile");
  w.rocks = [];
  w.spawnIn = 90;
  tick(w, 60 * 20);
  assert.equal(w.survival.draft, null);
  assert.ok(w.anger >= 55);
  w.rocks = [rockAt(20, 10)];
  shootAt(w, 20, 10);
  assert.equal(w.survival.destroyed, 1);
  // A pilot already waiting to respawn must not be asked for a pick.
  w.ship.alive = false;
  w.ship.respawn = 0.5;
  tick(w, 60);
  assert.equal(w.survival.draft, null);
  assert.equal(w.ship.alive, true);
  tick(w, 30);
  assert.ok(w.survival.draft);
  assert.ok(!w.survival.draft.some(c => ["shield", "repair", "rapid", "wing"].includes(c.id)));
});

test("three unique choices freeze the entire simulation, only one live offer can be claimed", () => {
  const w = flight();
  wake(w);
  const choices = finishGuardian(w);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map(c => c.id)).size, 3);
  assert.ok(choices.every(c => c.name && c.description));
  const state = JSON.stringify(w);
  assert.deepEqual(tick(w, 180, { ...idle, fire: true, thrust: true }), []);
  assert.equal(g.choosePerk(w, "unoffered"), false);
  assert.equal(JSON.stringify(w), state);
  const { score, time } = w;
  w.destroyedIcons.push("games");
  w.crashedWindows.push("about");
  w.windowHp.about = 3;
  w.debris.push({ x: 1, y: 1, color: "#fff", size: 5 });
  const resized = { x: 220, y: 220, w: 200, h: 200 };
  g.resize(w, 840, 420, resized);
  assert.ok(g.choosePerk(w, choices[1].id));
  assert.equal(g.choosePerk(w, choices[1].id), false);
  assert.equal(w.phase, "play");
  assert.equal(w.time, time);
  assert.equal(w.score, score);
  assert.equal(w.survival.defeated, 1);
  assert.equal(w.survival.draft, null);
  assert.equal(w.survival.perks[choices[1].id], 1);
  assert.equal(w.ship.safe, 3);
  assert.equal(w.statue.home, resized);
  assert.equal(w.statue.tiles.length, mask.filter(x => x > 0).length);
  assert.equal(w.statue.tiles.filter(t => t.solid).length, mask.filter(x => x > 0.35).length);
  assert.ok(w.statue.tiles.every(t => t.attached));
  assert.equal(w.statue.hp, w.statue.maxHp);
  assert.equal(w.rocks.length, g.TUNING.rock.start);
  assert.deepEqual(w.destroyedIcons, []);
  assert.deepEqual(w.crashedWindows, []);
  assert.deepEqual(w.windowHp, {});
  assert.deepEqual(w.debris, []);
  assert.equal(w.finale, null);
});

test("three full cycles restore every guardian, cap pressure, avoid repeats and reward Eclipse", () => {
  const w = flight();
  const seen = [];
  let previousEclipse = false, totalEclipses = 0, since = 0;
  while (seen.length < 18) {
    const s = w.survival;
    assert.notEqual(w.level, seen.at(-1));
    if (s.defeated >= 6 && w.level !== 1) {
      assert.ok(s.finalePower > 1 && s.finalePower <= 6);
      assert.notEqual(s.finalePower, w.level);
    } else assert.equal(s.finalePower, undefined);
    seen.push(w.level);
    if (seen.length % 6 === 0) assert.equal(new Set(seen.slice(-6)).size, 6);
    if (s.eclipse) {
      assert.ok(!previousEclipse && seen.length > 1);
      assert.ok(w.rocks.every(r => r.gold));
      since = 0;
      totalEclipses++;
    } else {
      assert.ok(++since <= 5);
    }
    previousEclipse = s.eclipse;
    assert.ok(s.pressure <= 1 && w.statue.hp <= 64);
    wake(w);
    const before = s.marble;
    const choices = finishGuardian(w);
    assert.ok(s.marble >= before + (s.eclipse ? 150 : 50));
    assert.equal(s.eclipses, totalEclipses);
    assert.ok(g.choosePerk(w, choices[0].id));
  }
  assert.equal(w.survival.pressure, 1);
  assert.equal(w.survival.defeated, 18);
  assert.ok(w.survival.eclipses >= 3);
});

function rare(season) {
  const w = flight(undefined, 7, { survival: { seed: 7, season } });
  w.phase = "crumbling";
  w.survival.defeated = 5; // Scheduled fallback if the pilot has yet to see a rare encounter.
  const cards = offerPerks(w.survival, w.lives);
  assert.ok(g.choosePerk(w, cards[0].id));
  assert.ok(w.survival.eclipse);
  return w;
}

test("rare encounters preserve the gold reward but have distinct, isolated desktop rules", () => {
  const timing = {};
  for (const { id } of SEASONS) {
    const w = rare(id);
    assert.ok(w.rocks.every(r => r.gold));
    wake(w);
    timing[id] = w.time;
    const before = w.survival.marble;
    const cards = finishGuardian(w);
    assert.ok(w.survival.marble >= before + 150);
    assert.equal(w.survival.eclipses, 1);
    assert.ok(g.choosePerk(w, cards[0].id));
    assert.equal(w.survival.eclipse, false);

    const split = rare(id);
    split.rocks = [rockAt(10, 80, { size: 0, gold: true })];
    shootAt(split, 10, 80);
    assert.equal(split.rocks.length, id === "nova" ? 3 : 2);
    const piece = split.rocks[0], x = piece.x;
    tick(split, 35);
    assert.equal(piece.x === x, id === "frost");
    tick(split, 15);
    assert.notEqual(piece.x, x);
    for (const active of [true, false]) {
      split.survival.eclipse = active;
      const edge = rockAt(split.w - 9, 100, { vx: 80 });
      split.rocks = [edge];
      tick(split);
      assert.equal(edge.vx < 0, active && id === "prism");
      split.rocks = [rockAt(20, 80, { size: 0 })];
      shootAt(split, 20, 80);
      assert.equal(split.rocks.length, active && id === "nova" ? 3 : 2);
      assert.equal(!!split.rocks[0].frozenUntil, active && id === "frost");
    }
  }
  assert.equal(timing.frost, timing.nova);
  assert.equal(timing.frost, timing.prism);
  assert.ok(Math.abs((timing.eclipse - 3) * 2 - (timing.frost - 3)) < 0.1);
});

test("all 20 borrowed finales clear prior hazards, warn, draw and reset safely after a hit", () => {
  const { finaleFor } = loadTs("src/components/games/olympus/finales/index.ts");
  const { DIALOGUE, createDialogue } = loadTs("src/components/games/olympus/dialogue.ts");
  const { drawWorld } = loadTs("src/components/games/olympus/draw.ts");
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  for (let primary = 2; primary <= 6; primary++) for (let finisher = 2; finisher <= 6; finisher++) {
    if (primary === finisher) continue;
    const w = flight();
    w.level = primary;
    w.phase = "boss";
    w.statue.hp = 7;
    w.survival.finalePower = finisher;
    w.survival.defeated = 6;
    w.ship.safe = 60;
    const finale = finaleFor(finisher);
    const announcement = tick(w).find(e => e.type === "lastStand");
    assert.equal(announcement.name, finale.name);
    assert.equal(announcement.hint, finale.hint);
    assert.equal(w.rocks.length, 0);
    assert.equal(w.finale.state, "reveal");
    const voice = createDialogue(primary, () => 0.5, w.survival);
    assert.ok(DIALOGUE[primary].entrance.includes(voice.line("entrance", 0)));
    assert.ok(DIALOGUE[finisher].finale.includes(voice.line("finale", 6)));
    const draw = () => {
      w.ship.alive = false; // Skip plane paths in this canvas recorder.
      drawWorld(ctx, w, null, { x: 0, y: 0 });
      w.ship.alive = true;
    };
    for (let i = 0; i < 90 && w.finale.state === "reveal"; i++) tick(w);
    assert.equal(w.finale.state, "warn");
    assert.ok(w.finale.t >= 1);
    draw();
    for (let i = 0; i < 90 && w.finale.state === "warn"; i++) tick(w);
    assert.equal(w.finale.state, "active");
    draw();
    collide(w);
    assert.equal(w.lives, 2);
    assert.equal(w.rocks.length, 0);
    assert.equal(w.finale.state, "rest");
    tick(w, 160);
    assert.equal(w.finale.state, "warn");
    draw();
  }
});

test("the guardian remembers repeated defeats and recognizes every season", () => {
  const { DIALOGUE, createDialogue } = loadTs("src/components/games/olympus/dialogue.ts");
  const lines = new Set();
  for (const defeated of [1, 3, 5, 10]) {
    const voice = createDialogue(1, () => 0.5, { defeated, eclipse: false });
    const text = voice.line("entrance", 0);
    assert.ok(!DIALOGUE[1].entrance.includes(text));
    lines.add(text);
  }
  for (const { id } of SEASONS) {
    const voice = createDialogue(1, () => 0.5, { defeated: 3, eclipse: true, season: id });
    lines.add(voice.line("entrance", 0));
  }
  assert.equal(lines.size, 8);
});

test("the daily seed repeats encounters, shots, drafts and rewards across particle settings", () => {
  for (const { id } of DAILY_RULES) {
    const normal = flight(id, 420, { particleScale: 1 });
    const reduced = flight(id, 420, { particleScale: 0.35 });
    for (const w of [normal, reduced]) {
      w.ship.safe = 100;
      tick(w, 540, { ...idle, right: true, fire: true });
      wake(w);
      const choices = finishGuardian(w);
      g.choosePerk(w, choices[1].id);
    }
    assert.notEqual(normal.particles.length, reduced.particles.length);
    const state = w => JSON.parse(JSON.stringify({ ...w, particles: [], particleScale: undefined }));
    assert.deepEqual(state(normal), state(reduced), id);
  }
});

test("reward labels clear each other after motion and edge clamping on short phones", () => {
  for (const particleScale of [0, 1]) for (const [x, y] of [[0, -35], [565, 315]]) {
    const w = flight(undefined, 1, { w: 568, h: 320, particleScale });
    w.controls = [{ x: 448, y: 205, w: 120, h: 115 }];
    for (const label of ["BLOCKED", "+20 MARBLE", "×2 COMBO", "+230 MARBLE"]) {
      popup(w, x, y, label);
      w.time += 0.15;
    }
    const before = structuredClone(w.survival.popups);
    const labels = rewardLabels(w);
    assert.equal(labels.length, 4);
    for (const p of labels) {
      assert.ok(p.x >= p.half && p.x <= w.w - p.half && p.y >= 18 && p.y <= w.h - 8);
      if (x > 500) assert.ok(p.y + 6 <= w.controls[0].y);
      for (const other of labels) if (other !== p) assert.ok(Math.abs(other.y - p.y) >= 18);
    }
    assert.deepEqual(w.survival.popups, before);
  }
});

test("combo multipliers change score only, then expire or break on death", () => {
  const w = flight();
  const run = w.survival;
  for (let n = 1; n <= 12; n++) {
    w.rocks = [rockAt(10, 10, { gold: n === 1 })];
    shootAt(w, 10, 10);
    assert.equal(run.multiplier, n < 5 ? 1 : n < 12 ? 2 : 3);
  }
  assert.equal(w.score, (4 + 7 * 2 + 3) * 100);
  assert.equal(run.destroyed, 12);
  assert.equal(run.marble, 12 + 20);
  assert.deepEqual(run.popups.filter(p => p.combo).map(p => p.text), ["×3 COMBO"]);
  tick(w, 151);
  assert.equal(run.combo, 0);
  assert.equal(run.bestCombo, 12);
  assert.equal(run.multiplier, 1);
  w.rocks = [rockAt(10, 10)];
  shootAt(w, 10, 10);
  assert.equal(run.combo, 1);
  collide(w);
  assert.equal(run.combo, 0);
  assert.equal(w.lives, 2);
});

test("daily rules alter mechanics and descriptions without leaking into another flight", () => {
  const glass = flight("glass");
  assert.equal(glass.lives, 1);
  wake(glass);
  hitEye(glass);
  assert.equal(glass.statue.hp, glass.statue.maxHp - 3);
  const rush = flight("rush");
  rush.rocks = [rockAt(10, 10, { gold: true })];
  shootAt(rush, 10, 10);
  assert.equal(rush.survival.marble, 42);
  const offers = Array.from({ length: 50 }, () => offerPerks(rush.survival, 2)).flat();
  for (const [id, n] of [["gold", 40], ["bounty", 160], ["cache", 60]]) {
    assert.ok(offers.find(c => c.id === id).description.includes(String(n)));
  }
  const shield = flight("shield");
  shield.rocks = [rockAt(10, 10)];
  shootAt(shield, 10, 10);
  for (let i = 0; i < 2; i++) {
    assert.ok(collide(shield).some(e => e.type === "shieldBurst"));
    assert.equal(shield.lives, 3);
    assert.equal(shield.survival.combo, 1);
    assert.ok(shield.ship.safe > 0);
  }
  assert.ok(collide(shield).some(e => e.type === "shipLost"));
  const chaos = flight("chaos"), classic = flight();
  const speed = w => Math.hypot(w.rocks[0].vx, w.rocks[0].vy);
  assert.ok(Math.abs(speed(chaos) / speed(classic) - 1.25) < 1e-8);
  for (const w of [classic, chaos]) {
    w.rocks = [];
    tick(w, 1, { ...idle, fire: true });
  }
  assert.equal(chaos.bullets.length, 3);
  assert.equal(classic.bullets.length, 1);
});

test("draft stays useful at full build and offers a last-life rescue only when permitted", () => {
  for (const modifier of ["glass", "fragile", "blitz", "chaos", undefined]) {
    const s = flight(modifier).survival;
    const repairable = modifier !== "glass" && modifier !== "fragile";
    for (let i = 0; i < 30; i++) {
      const offers = offerPerks(s, 1);
      assert.equal(offers.some(c => c.id === "repair"), repairable);
      if (!repairable) assert.ok(!offers.some(c => c.id === "shield"));
      if (modifier === "blitz") assert.ok(!offers.some(c => c.id === "rapid"));
      if (modifier === "chaos") assert.ok(!offers.some(c => c.id === "wing"));
    }
    for (const [id, perk] of Object.entries(catalogue)) if (perk.max) s.perks[id] = perk.max;
    s.shields = 2;
    assert.deepEqual(offerPerks(s, 5).map(c => c.id).sort(), ["bounty", "cache", "charge"]);
  }
});

test("a full build stays inside the shot budget even if fire is held for ten seconds", () => {
  const w = flight("blitz", 3, { w: 5000, h: 3000 });
  w.survival.perks.wing = 2;
  w.survival.perks.range = 1;
  w.rocks = [];
  w.spawnIn = 90;
  let volleys = 0;
  for (let i = 0; i < 600; i++) {
    volleys += tick(w, 1, { ...idle, fire: true }).filter(e => e.type === "shot").length;
    assert.ok(w.bullets.length <= 33);
  }
  assert.ok(volleys >= 99 && volleys <= 100);
});

test("a point-blank rock split leaves a visible escape window, then becomes dangerous", () => {
  const w = flight();
  w.ship.safe = 0;
  w.rocks = [rockAt(w.ship.x, w.ship.y, { size: 0 })];
  shootAt(w, w.ship.x, w.ship.y);
  assert.equal(w.rocks.length, 2);
  assert.equal(w.lives, 3);
  for (const piece of w.rocks) piece.vx = piece.vy = 0;
  tick(w, 20);
  assert.equal(w.lives, 3);
  tick(w, 2);
  assert.equal(w.lives, 2);
});

test("phone launch, steering, respawn and draft recovery fit short landscape screens", () => {
  for (const [width, height, speed] of [[568, 320, 224], [844, 390, 270]]) {
    const h = height * (width < 640 ? 0.44 : 0.58);
    const home = { x: (width - h * 0.92) / 2, y: height - h, w: h * 0.92, h };
    const w = flight(undefined, 7, {
      w: width, h: height, phoneMode: true, touch: true, statue: g.createStatue(home, 16, 18, mask),
    });
    w.controls = [{ x: 20, y: height - 132, w: 112, h: 112 }, { x: width - 112, y: height - 110, w: 84, h: 84 }];
    w.rocks = [];
    assert.ok(w.ship.y < w.statue.home.y);
    tick(w, 1, { ...idle, fire: true });
    assert.equal(w.bullets.length, 1, "the first shot should clear the sleeping statue");
    tick(w, 60, { ...idle, joystick: { x: 1, y: 0 } });
    assert.ok(Math.abs(w.ship.vx - speed) < 1);
    const start = w.ship.x;
    tick(w, 20, { ...idle, joystick: { x: 0, y: 0 } });
    assert.equal(w.ship.vx, 0);
    assert.ok(w.ship.x - start <= 11);
    collide(w);
    tick(w, 85);
    assert.ok(w.ship.alive && w.ship.safe > 1.9);
    assert.ok(w.ship.y >= 80 && w.ship.y < home.y);
    wake(w);
    const choices = finishGuardian(w);
    assert.ok(g.choosePerk(w, choices[1].id));
    assert.equal(w.ship.x, width / 2);
    assert.equal(w.ship.y, height * g.TUNING.ship.launchY);
    assert.equal(w.ship.safe, g.TUNING.ship.launchSafety);
  }
});

test("Eye lock bends a near miss toward the eye only while the statue is awake", () => {
  const w = flight();
  w.rocks = [];
  w.survival.perks.guide = 1;
  const eye = g.eyePoint(w.statue);
  w.bullets = [{ x: eye.x - 50, y: eye.y - 180, vx: 0, vy: 700, life: 1 }];
  tick(w);
  assert.equal(w.bullets[0].vx, 0);
  w.phase = "boss";
  tick(w);
  assert.ok(w.bullets[0].vx > 0);
  assert.ok(Math.abs(Math.hypot(w.bullets[0].vx, w.bullets[0].vy) - 700) < 1e-8);
});

test("the equipped colours reach launch and gameplay, and shields and bonus chips are visible", () => {
  const { drawLaunch, drawWorld } = loadTs("src/components/games/olympus/draw.ts");
  const { SKINS } = loadTs("src/lib/games/olympus/profile.ts");
  const skin = SKINS.find(s => s.id === "gum");
  const original = globalThis.Path2D;
  globalThis.Path2D = class {};
  const colors = [];
  const ctx = new Proxy({}, {
    get: () => () => ({ addColorStop() {} }),
    set(_target, key, value) {
      if (key === "fillStyle" || key === "strokeStyle") colors.push(value);
      return true;
    },
  });
  try {
    const w = flight("shield");
    drawLaunch(ctx, w, 0, false, skin);
    for (const key of ["body", "shadow", "fold", "trail", "core", "outline"]) assert.ok(colors.includes(skin[key]), key);
    colors.length = 0;
    w.rocks[0].gold = true;
    w.survival.eclipse = true;
    drawWorld(ctx, w, null, { x: 0, y: 0 }, skin);
    for (const color of [skin.body, "#83f8ff", "#ffe26a", "#fff7bb"]) assert.ok(colors.includes(color));
  } finally {
    if (original) globalThis.Path2D = original;
    else delete globalThis.Path2D;
  }
});

test("last life ends play once and in-flight input cannot score during or after the loss", () => {
  const w = flight("glass");
  w.rocks = [rockAt(10, 10)];
  shootAt(w, 10, 10);
  collide(w);
  assert.equal(w.phase, "lost");
  const score = w.score;
  let losses = 0;
  for (let i = 0; i < 300; i++) {
    const events = tick(w, 1, { ...idle, fire: true });
    assert.ok(!events.some(e => e.type === "shot" || e.type === "won" || e.type === "draft"));
    losses += events.filter(e => e.type === "lost").length;
  }
  assert.equal(losses, 1);
  assert.equal(w.score, score);
  const stopped = JSON.stringify(w);
  tick(w, 60);
  assert.equal(JSON.stringify(w), stopped);
  const result = { durationMs: Math.round(w.time * 1000), score, statues: 0 };
  assert.deepEqual(parseSurvivalResult(result), result);
  assert.ok(w.score <= maxSurvivalScore(result.durationMs, 0, "daily"));
});
