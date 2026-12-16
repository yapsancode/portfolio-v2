import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTs } from "./load-ts.mjs";

const { DAILY_RULES, today, startFlight, nextDailyRule, resetTime, elapsedTime } = loadTs("src/lib/games/olympus/arcade.ts");
const { seasonAt } = loadTs("src/lib/games/olympus/seasons.ts");
const monday = Date.parse("2026-12-14T00:00:00.000Z");
const day = 86_400_000;

test("the same UTC date gives every pilot the same challenge until midnight", () => {
  const first = today(monday);
  const last = today(monday + day - 1);
  assert.equal(first.day, "2026-12-14");
  assert.equal(first.remaining, day);
  assert.deepEqual(last, { ...first, remaining: 1 });
  assert.deepEqual(startFlight("daily", false, undefined, monday),
    startFlight("daily", false, undefined, monday + day - 1));
  assert.equal(today(monday + day).day, "2026-12-15");
  assert.notEqual(today(monday + day).seed, first.seed);
});

test("each rule appears once per week and gets a different seed the next week", () => {
  const dates = Array.from({ length: 14 }, (_, i) => today(monday + i * day));
  assert.deepEqual(dates.map(d => d.rule), [...DAILY_RULES, ...DAILY_RULES]);
  assert.equal(new Set(dates.map(d => d.rule.id)).size, 7);
  assert.equal(new Set(dates.map(d => d.seed)).size, 14);
  for (let i = 0; i < 7; i++) assert.equal(nextDailyRule(dates[i].rule), dates[i + 1].rule);
});

test("season and daily flight remain bound to the launch date over UTC quarter and year boundaries", () => {
  for (const [month, previous, next] of [[3, "frost", "nova"], [6, "nova", "prism"], [9, "prism", "eclipse"], [12, "eclipse", "frost"]]) {
    const boundary = Date.UTC(2026, month, 1);
    const flight = startFlight("daily", true, undefined, boundary - 1);
    assert.equal(flight.season.id, previous);
    assert.equal(flight.tutorial, true);
    assert.equal(seasonAt(boundary).id, next);
    assert.notEqual(flight.season.key, seasonAt(boundary).key);
    assert.equal(flight.day, new Date(boundary - 1).toISOString().slice(0, 10));
  }
  assert.equal(seasonAt(Date.UTC(2027, 0, 1)).key, "2027-Q1");
});

test("challenges only follow the correct mode and date, including replays", () => {
  const daily = { mode: "daily", day: today(monday).day, name: "Pilot", score: 1020 };
  const guest = { mode: "endless", day: null, name: "Guest", guest: true, score: 900 };
  const fly = (mode, target, now = monday) => startFlight(mode, false, target, now);
  assert.deepEqual(fly("daily", daily).challenge, daily);
  assert.equal(fly("daily", daily, monday + day).challenge, undefined);
  assert.equal(fly("endless", daily).challenge, undefined);
  assert.equal(fly("daily", guest).challenge, undefined);
  assert.equal(fly("endless", guest, monday + day).challenge, guest);
  assert.equal(fly("endless", guest).rule, undefined);
  assert.equal(fly("endless", guest).day, undefined);
});

test("the HUD never wraps a long flight and the next reset never reads zero early", () => {
  assert.equal(elapsedTime(0), "00:00");
  assert.equal(elapsedTime(59_999), "00:59");
  assert.equal(elapsedTime(6_004_000), "100:04");
  assert.equal(resetTime(day), "24h 00m");
  assert.equal(resetTime(3_600_001), "1h 01m");
  assert.equal(resetTime(1), "0h 01m");
});

test("replay discards queued sounds, and a muted pilot stays silent across flights", () => {
  const sound = loadTs("src/components/games/olympus/sound.ts");
  const clocks = [];
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = class {
    constructor() { clocks.push(this); }
    sampleRate = 16;
    state = "running";
    createGain() { return { gain: { value: 0 }, connect() {} }; }
    createBuffer() { return { getChannelData: () => new Float32Array(16) }; }
    async suspend() { this.state = "suspended"; }
    async resume() { this.state = "running"; }
    async close() { this.state = "closed"; }
  };
  try {
    sound.unlockSound();
    sound.suspendSound();
    assert.equal(clocks[0].state, "suspended");
    sound.unlockSound();
    assert.equal(clocks[0].state, "running");
    sound.closeSound();
    sound.unlockSound();
    assert.equal(clocks[0].state, "closed");
    assert.equal(clocks[1].state, "running");
    assert.equal(sound.toggleSound(), true);
    sound.unlockSound();
    assert.equal(clocks[1].state, "closed");
    assert.equal(clocks.length, 2);
    assert.equal(sound.toggleSound(), false);
    sound.unlockSound();
    assert.equal(clocks.length, 3);
  } finally {
    sound.closeSound();
    globalThis.AudioContext = previous;
  }
});
