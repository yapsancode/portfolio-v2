import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTs } from "./load-ts.mjs";

const { progressAt } = loadTs("src/lib/games/olympus/levels.ts");
const { emptyResources } = loadTs("src/lib/games/olympus/resources.ts");
const { SEASONS, seasonAt } = loadTs("src/lib/games/olympus/seasons.ts");
const {
  ACHIEVEMENTS, DAILY_BONUS, SKINS, loadProfile, profileKey, recordRun, equipSkin, hasSkin, skinFor,
} = loadTs("src/lib/games/olympus/profile.ts");

const guest = progressAt();
const named = (n, amount = 0) => progressAt(0, `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  { ...emptyResources(), marble: amount, lifetimeMarble: amount });
const flight = { score: 1200, durationMs: 28500, marble: 10, statues: 0, eclipses: 0, objects: 8, bestCombo: 4 };
const legacy = "isyraf98:olympus-progress:v1";
const classicBest = "isyraf98:olympus-best";

test("the next score target follows the pilot, mode and day of the completed flight", () => storage(() => {
  const p = named(105);
  const daily = { ...flight, score: 3400, daily: "2026-12-16" };
  assert.equal(recordRun(p, flight).previousBest, 0);
  assert.equal(recordRun(p, daily).previousBest, 0);
  assert.equal(recordRun(p, { ...daily, score: 1250 }).previousBest, 3400);
  assert.equal(recordRun(p, { ...daily, score: 5000 }).previousBest, 3400);
  assert.equal(recordRun(p, { ...daily, daily: "2026-12-17" }).previousBest, 0);
  assert.equal(recordRun(p, { ...flight, score: 3000 }).previousBest, flight.score);
  assert.equal(recordRun(named(106), daily).previousBest, 0);
}));

function storage(fn) {
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  try { fn(store); } finally { globalThis.localStorage = previous; }
}

test("guest and named collections inherit their own classic balance once and leave old saves untouched", () => storage(store => {
  const old = JSON.stringify({ ...guest, resources: { ...guest.resources, marble: 19_901, lifetimeMarble: 30_000 } });
  store.set(legacy, old);
  store.set(classicBest, "65000");
  const p = named(1, 8700);
  assert.equal(loadProfile().classicBest, 65_000);
  assert.equal(loadProfile().best, 0);
  assert.equal(loadProfile().marble, 200);
  assert.equal(loadProfile(p).marble, 87);
  assert.equal(loadProfile(named(2)).marble, 0);
  assert.equal(recordRun(guest, flight).profile.marble, 210);
  assert.equal(recordRun(p, flight).profile.marble, 97);
  assert.equal(loadProfile(named(1, 22222)).marble, 97);
  assert.equal(recordRun(guest, flight).profile.marble, 220);
  assert.equal(store.get(legacy), old);
  assert.equal(store.get(classicBest), "65000");
}));

test("daily records use the launch date, award one bonus per day and cannot reset newer days", () => storage(() => {
  recordRun(guest, flight);
  const tuesday = { ...flight, daily: "2026-12-15", score: 7000 };
  const wednesday = { ...flight, daily: "2026-12-16", score: 8000 };
  const empty = recordRun(guest, { ...tuesday, score: 0, marble: 0 });
  assert.equal(empty.bonus, 0);
  assert.equal(empty.profile.daily.bonusClaimed, false);
  assert.equal(empty.profile.dailyDays, 0);
  assert.equal(recordRun(guest, tuesday).bonus, DAILY_BONUS);
  const first = recordRun(guest, wednesday);
  assert.equal(first.newBest, true);
  assert.equal(first.earned, flight.marble + DAILY_BONUS);
  assert.equal(first.profile.daily.bonusClaimed, true);
  const older = recordRun(guest, { ...tuesday, score: 11_000 });
  assert.equal(older.newBest, true);
  assert.equal(older.bonus, 0);
  assert.equal(older.profile.daily.date, wednesday.daily);
  assert.equal(older.profile.daily.best, wednesday.score);
  assert.equal(older.profile.dailies[tuesday.daily].best, 11_000);
  const next = recordRun(guest, wednesday);
  assert.equal(next.newBest, false);
  assert.equal(next.bonus, 0);
  assert.equal(next.profile.daily.games, 2);
  assert.equal(next.profile.best, flight.score);
  assert.equal(next.profile.dailyDays, 2);
  assert.equal(next.profile.marble, 5 * flight.marble + 2 * DAILY_BONUS);
  assert.equal(next.profile.games, 6);
  const third = recordRun(guest, { ...flight, daily: "2026-12-17" });
  assert.ok(third.unlocked.some(a => a.id === "daily"));
  assert.equal(skinFor(equipSkin(guest, "iris")).id, "iris");
}));

test("personal records, lifetime totals, secret achievements and badge skins survive reload", () => storage(() => {
  const first = recordRun(guest, flight);
  assert.equal(first.newBest, true);
  assert.deepEqual(first.unlocked, []);
  const big = { ...flight, statues: 5, eclipses: 1, durationMs: 206_500, bestCombo: 35, score: 27000 };
  const result = recordRun(guest, big);
  assert.deepEqual(result.unlocked.map(a => a.id).sort(), ["combo", "crash", "eclipse", "manager", "slayer", "survivor"]);
  assert.deepEqual(result.newSkins.map(s => s.id).sort(), ["eclipse", "ice", "sunset", "void", "voltage"]);
  assert.equal(result.unlocked.find(a => a.id === "eclipse").secret, true);
  const repeat = recordRun(guest, big);
  assert.equal(repeat.newBest, false);
  assert.deepEqual(repeat.unlocked, []);
  assert.deepEqual(repeat.newSkins, []);
  const p = loadProfile();
  assert.equal(p.games, 3);
  assert.equal(p.longestMs, big.durationMs);
  assert.equal(p.totalMs, big.durationMs * 2 + flight.durationMs);
  assert.equal(p.bestCombo, 35);
  assert.equal(p.mostStatues, 5);
  assert.equal(p.statues, 10);
  assert.equal(p.eclipses, 2);
  assert.equal(p.objects, 24);
  assert.equal(p.best, big.score);
  assert.equal(skinFor(equipSkin(guest, "void")).id, "void");
  assert.equal(skinFor(equipSkin(guest, "eclipse")).id, "eclipse");
  assert.equal(loadProfile().marble, p.marble);
}));

test("equipping never charges twice or unlocks unearned cosmetics across tabs", () => storage(() => {
  const chrome = named(3);
  const otherTab = named(3);
  assert.equal(skinFor(loadProfile(chrome)).id, "paper");
  assert.throws(() => equipSkin(chrome, "missing"), /Unknown/);
  assert.throws(() => equipSkin(chrome, "gum"), /more marble/);
  recordRun(chrome, { ...flight, marble: 250 });
  assert.throws(() => equipSkin(otherTab, "void"), /achievement/);
  assert.equal(equipSkin(otherTab, "gum").marble, 200);
  assert.equal(equipSkin(chrome, "gum").marble, 200);
  assert.throws(() => equipSkin(chrome, "blue"), /more marble/);
  assert.equal(equipSkin(chrome, "paper").marble, 200);
  const after = equipSkin(otherTab, "gum");
  assert.equal(after.lifetimeMarble, 250);
  assert.equal(after.marble, 200);
  assert.deepEqual(after.purchased, ["gum"]);
  assert.equal(skinFor(loadProfile(chrome)).id, "gum");
  assert.equal(hasSkin(loadProfile(), SKINS.find(s => s.id === "gum")), false);
}));

test("profiles handle blocked reads, failed writes and damaged saves without losing the current visit", () => {
  storage(() => {
    const p = named(4);
    globalThis.localStorage.getItem = () => { throw new Error("denied"); };
    assert.match(recordRun(p, flight).profile.notice, /this visit/);
    assert.equal(recordRun(p, flight).profile.games, 2);
    assert.equal(loadProfile(p).marble, 20);
  });
  storage(store => {
    const p = named(5);
    recordRun(p, { ...flight, marble: 50 });
    const old = store.get(profileKey(p));
    globalThis.localStorage.setItem = () => { throw new Error("quota"); };
    assert.match(equipSkin(p, "gum").notice, /this visit/);
    assert.equal(recordRun(p, flight).profile.marble, 10);
    assert.equal(skinFor(loadProfile(p)).id, "gum");
    assert.equal(store.get(profileKey(p)), old);
  });
  storage(store => {
    const p = named(6);
    const newer = '{"version":2}';
    store.set(profileKey(p), newer);
    assert.match(loadProfile(p).notice, /untouched/);
    assert.equal(recordRun(p, flight).profile.games, 1);
    assert.equal(store.get(profileKey(p)), newer);
    store.set(legacy, "{");
    store.set(classicBest, "Infinity");
    assert.equal(loadProfile().marble, 0);
    assert.equal(loadProfile().classicBest, 0);
  });
});

test("invalid dates and numbers cannot contaminate records or create bonus payments", () => storage(store => {
  for (const patch of [{ score: NaN }, { bestCombo: Infinity }, { marble: -1 }, { objects: 1.2 },
    { daily: "" }, { daily: "2026-02-29" }, { daily: "2026-1-01" }, { daily: "2026-11-31" },
    { season: { id: "unknown" } }, { eclipses: 9, statues: 1 }]) {
    assert.throws(() => recordRun(guest, { ...flight, ...patch }), /Invalid flight/);
  }
  assert.equal(store.size, 0);
  recordRun(guest, { ...flight, daily: "2024-02-29" });
  const valid = JSON.parse(store.get(profileKey(guest)));
  for (const patch of [{ games: -1 }, { statues: 0, mostStatues: 7 }, { marble: 101, lifetimeMarble: 100 },
    { purchased: null }, { dailies: [] }, { dailies: { "2024-02-31": { games: 1, best: 10 } } },
    { seasonal: null }, { seasonal: { ...valid.seasonal, frost: -1 } }, { seasonal: { ...valid.seasonal, nova: 1 } }]) {
    store.set(profileKey(guest), JSON.stringify({ ...valid, ...patch }));
    assert.match(loadProfile().notice, /untouched/);
  }
}));

test("losing access mid-flight preserves the visit's best, equipped ship and daily receipt", () => storage(store => {
  const player = named(7);
  const daily = { ...flight, daily: "2026-12-16" };
  recordRun(player, { ...flight, marble: 50 });
  equipSkin(player, "gum");
  const first = recordRun(player, daily).profile;
  const onDisk = store.get(profileKey(player));
  const read = globalThis.localStorage.getItem;
  globalThis.localStorage.getItem = () => { throw new Error("permission revoked"); };
  const second = recordRun(player, daily);
  assert.equal(second.bonus, 0);
  assert.equal(second.profile.best, first.best);
  assert.equal(second.profile.games, first.games + 1);
  assert.equal(second.profile.marble, first.marble + daily.marble);
  assert.equal(skinFor(second.profile).id, "gum");
  assert.match(second.profile.notice, /this visit/);
  assert.equal(store.get(profileKey(player)), onDisk);
  globalThis.localStorage.getItem = read;
  assert.deepEqual(loadProfile(player), second.profile);
}));

test("an explicit storage clear or a newer valid tab takes priority over cached records", () => storage(store => {
  const a = named(8);
  const b = named(9);
  recordRun(a, flight);
  recordRun(b, { ...flight, bestCombo: 44, marble: 90 });
  store.set(profileKey(a), store.get(profileKey(b)));
  assert.equal(loadProfile(a).bestCombo, 44);
  store.delete(profileKey(a));
  assert.equal(loadProfile(a).games, 0);
  assert.equal(loadProfile(b).games, 1);
}));

test("the guardian at launch decides the permanent ship, even across UTC quarters and years", () => storage(() => {
  const p = named(11);
  const season = when => seasonAt(Date.parse(when));
  const winter = season("2027-01-01T00:00:00Z");
  const previous = season("2026-12-31T23:59:59Z");
  const rare = { ...flight, statues: 3, eclipses: 1 };
  assert.throws(() => equipSkin(p, "frost"), /Frost guardian/);
  const first = recordRun(p, { ...rare, season: winter });
  assert.deepEqual(first.newSkins.map(s => s.id).sort(), ["frost", "sunset"]);
  assert.throws(() => equipSkin(p, "eclipse"), /Eclipse guardian/);
  equipSkin(p, "frost");
  const late = recordRun(p, { ...rare, season: previous, eclipses: 2 });
  assert.deepEqual(late.newSkins.map(s => s.id), ["eclipse"]);
  assert.equal(late.profile.equipped, "frost");
  const ordinary = recordRun(p, { ...flight, season: season("2027-04-01") });
  assert.deepEqual(ordinary.newSkins, []);
  assert.throws(() => equipSkin(p, "nova"), /Nova guardian/);
  for (const [when, id] of [["2027-04-01", "nova"], ["2027-07-01", "prism"]]) {
    const next = recordRun(p, { ...rare, season: season(when) });
    assert.deepEqual(next.newSkins.map(s => s.id), [id]);
  }
  const anotherYear = recordRun(p, { ...rare, season: season("2029-01-12") });
  assert.deepEqual(anotherYear.newSkins, []);
  assert.equal(anotherYear.profile.eclipses, 6);
  assert.deepEqual(loadProfile(p).seasonal, { frost: 2, nova: 1, prism: 1, eclipse: 2 });
  assert.equal(skinFor(loadProfile(p)).id, "frost");
}));

test("a pre-season survival save keeps its balance, purchased colours and equipped Eclipse", () => storage(store => {
  const p = named(12);
  const rare = { ...flight, statues: 3, eclipses: 2, marble: 150 };
  recordRun(p, rare);
  equipSkin(p, "gum");
  equipSkin(p, "eclipse");
  const old = JSON.parse(store.get(profileKey(p)));
  delete old.seasonal;
  const raw = JSON.stringify(old);
  store.set(profileKey(p), raw);
  const restored = loadProfile(p);
  assert.equal(restored.notice, "");
  assert.equal(restored.marble, 100);
  assert.deepEqual(restored.purchased, ["gum"]);
  assert.equal(skinFor(restored).id, "eclipse");
  assert.deepEqual(restored.seasonal, { frost: 0, nova: 0, prism: 0, eclipse: 2 });
  assert.equal(store.get(profileKey(p)), raw);
  const next = recordRun(p, { ...rare, season: seasonAt(Date.UTC(2027, 4, 1)) });
  assert.deepEqual(next.newSkins.map(s => s.id), ["nova"]);
  assert.equal(loadProfile(p).seasonal.nova, 2);
  assert.equal(equipSkin(p, "gum").marble, 250);
}));

test("all ship skins are attainable through play and purchases never change earned records", () => storage(() => {
  const player = named(10);
  const prices = SKINS.reduce((amount, skin) => amount + (skin.cost ?? 0), 0);
  const daily = { ...flight, score: 32000, statues: 10, objects: 1000, eclipses: 1, bestCombo: 22, durationMs: 250000 };
  for (const date of ["2026-01-17", "2026-05-18", "2026-08-19", "2026-12-02"]) {
    recordRun(player, { ...daily, daily: date, season: seasonAt(Date.parse(date)),
      marble: date === "2026-01-17" ? prices - 4 * DAILY_BONUS : 0 });
  }
  const before = loadProfile(player);
  assert.equal(before.marble, prices);
  for (const skin of SKINS) {
    const after = equipSkin(player, skin.id);
    assert.equal(skinFor(after).id, skin.id);
    assert.equal(after.games, before.games);
    assert.equal(after.statues, before.statues);
    assert.equal(after.lifetimeMarble, prices);
  }
  assert.equal(loadProfile(player).marble, 0);
  for (const skin of SKINS) assert.equal(equipSkin(player, skin.id).marble, 0);
}));

test("all cosmetic and achievement IDs are unique and reward conditions exist", () => {
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
  assert.equal(new Set(SKINS.map(s => s.id)).size, SKINS.length);
  assert.deepEqual(SKINS.filter(s => s.season).map(s => s.season), SEASONS.map(s => s.id));
  for (const skin of SKINS) {
    if (skin.badge) assert.ok(ACHIEVEMENTS.some(a => a.id === skin.badge));
    else if (skin.season) assert.equal(skin.cost, undefined);
    else assert.ok(Number.isSafeInteger(skin.cost) && skin.cost >= 0);
  }
});
