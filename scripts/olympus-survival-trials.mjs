// node scripts/olympus-sim.mjs --survival [--all-seasons]
// A deterministic diagnostic, not a prediction of human retention or difficulty.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { loadTs } from "./load-ts.mjs";

const { DAILY_RULES } = loadTs("src/lib/games/olympus/arcade.ts");
const { parseSurvivalResult, maxSurvivalScore } = loadTs("src/lib/games/olympus/leaderboard.ts");
const { SEASONS } = loadTs("src/lib/games/olympus/seasons.ts");
const screens = [[1366, 732, false], [844, 390, true], [568, 320, true]];
const seconds = Number(process.env.TRIAL_SECONDS ?? 90);

/** Approximate the browser's 6 × 6 alpha samples per tile using the bottom-centred wallpaper crop. */
async function mask() {
  const file = new URL("../public/images/greek-male-sculpture.png", import.meta.url);
  const { data, info } = await sharp(fileURLToPath(file)).extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  const height = info.width * 800 / 736;
  return Array.from({ length: 16 * 18 }, (_, i) => {
    let sum = 0;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const v = (Math.floor(i / 16) + (y + 0.5) / 6) / 18;
      const row = Math.floor(info.height - height + v * height);
      const col = Math.floor((i % 16 + (x + 0.5) / 6) * info.width / 16);
      sum += data[row * info.width + col] * Math.min(1, (1 - v) / 0.16);
    }
    return sum / (36 * 255);
  });
}

// React six times a second. Use keyboard taps or a 16-direction stick at 40% or full strength.
function react(world, aim, action) {
  const { ship } = world;
  const heading = Math.atan2(aim.x - ship.x, ship.y - aim.y);
  const angle = heading - ship.angle;
  const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (!world.touch) return action.thrust ? action : {
    left: delta < -0.495, right: delta > 0.495, thrust: false, fire: true,
  };
  const turn = action.left ? -0.6 : action.right ? 0.6 : 0;
  const aimAngle = action.thrust ? ship.angle + turn : heading;
  const direction = Math.round(aimAngle * 8 / Math.PI) * Math.PI / 8;
  const strength = action.thrust ? 1 : 0.4;
  return { left: false, right: false, thrust: false, fire: true,
    joystick: { x: Math.sin(direction) * strength, y: -Math.cos(direction) * strength } };
}

function verifyScore(world, modifier) {
  const durationMs = Math.round(world.time * 1000), statues = world.survival.defeated;
  if (durationMs < 1000 || !world.score) return;
  parseSurvivalResult({ score: world.score, durationMs, statues });
  assert.ok(world.score <= maxSurvivalScore(durationMs, statues, modifier ? "daily" : "endless"));
}

export async function runTrials(g, aim, dodge, games) {
  assert.ok(Number.isSafeInteger(games) && games > 0 && Number.isSafeInteger(seconds) && seconds > 0);
  const cover = await mask();
  const seasons = process.argv.includes("--all-seasons") ? SEASONS.map(s => s.id) : ["eclipse"];
  let flights = 0, survivors = 0, rare = 0, mixed = 0, most = 0;
  console.log(`6 Hz pilot, ${games} seeds per row, ${seconds}s cap. Counts are per batch.`);
  for (const season of seasons) for (const [w, h, touch] of screens) {
    const height = (h + (touch ? 0 : 36)) * (w >= 640 ? 0.58 : 0.44), width = height * 0.92;
    const box = { x: (w - width) / 2, y: h - height, w: width, h: height };
    const rows = Math.max(1, Math.floor((h - 12) / 96));
    const icons = Array.from({ length: 6 }, (_, i) => ({
      kind: "icon", id: String(i), x: 6 + Math.floor(i / rows) * 94, y: 8 + i % rows * 96, w: 86, h: 80,
    }));
    for (const modifier of [undefined, ...DAILY_RULES.map(r => r.id)]) {
      let starters = 0, earlyHits = 0, first = 0, second = 0, survived = 0;
      for (let seed = 1; seed <= games; seed++) {
        const world = g.createWorld({
          w, h, touch, phoneMode: touch, statue: g.createStatue(box, 16, 18, cover),
          particleScale: 0, random: g.seededRandom(seed), survival: { seed, modifier, season },
        });
        if (touch) world.controls = [{ x: 38, y: h - 146, w: 118, h: 118 }, { x: w - 122, y: h - 106, w: 84, h: 84 }];
        g.setTargets(world, icons);
        let input, awake = false;
        for (let f = 0; f < seconds * 60 && !world.lostSent; f++) {
          if (f % 10 === 0) input = react(world, aim(world), dodge(world));
          for (const e of g.step(world, input, 1 / 60)) {
            if (e.type === "statueAwake") awake = true;
            if (e.type === "lastStand" && world.survival.finalePower) mixed++;
            if (e.type === "shipLost" && !awake) earlyHits++;
            if (e.type !== "draft") continue;
            if (e.starter) starters++;
            const order = ["shield", "wing", "rapid", "guide", "repair", "charge", "range"];
            if (world.lives < 3) order.unshift("repair");
            const pick = order.find(id => e.choices.some(c => c.id === id));
            assert.ok(g.choosePerk(world, e.starter ? "guide" : pick ?? e.choices[0].id));
            if (!e.starter) g.setTargets(world, icons);
          }
          if (f % 60 === 0) verifyScore(world, modifier); // Voluntary retirement is also a valid result.
        }
        verifyScore(world, modifier);
        flights++;
        if (!world.lostSent) survived++;
        rare += world.survival.eclipses;
        most = Math.max(most, world.survival.defeated);
        if (world.survival.defeated >= 1) first++;
        if (world.survival.defeated >= 2) second++;
      }
      survivors += survived;
      console.log(`${season} ${w}×${h} ${modifier ?? "endless"} | first pick ${starters} | early lives lost ${earlyHits} | 1+ down ${first} | 2+ down ${second} | still flying ${survived}`);
    }
  }
  console.log(`${flights} flights, ${survivors} still flying at ${seconds}s, ${rare} rare guardians defeated, ${mixed} mixed finales reached, most defeated in one flight ${most}.`);
}
