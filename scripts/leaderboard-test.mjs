import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import path from "node:path";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";

// Execute the actual migration and repository SQL against PostgreSQL in WASM.
// Only the Neon transport is replaced; queries, constraints and routes are real.
const require = createRequire(import.meta.url);
const db = new PGlite();
const cache = new Map();
process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
process.env.OLYMPUS_SECRET = "test-only-secret-not-for-deployment-123456789";
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;

function load(relative) {
  const filename = path.resolve(relative);
  if (cache.has(filename)) return cache.get(filename);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  });
  const compiled = { exports: {} };
  const localRequire = (name) => {
    if (name === "server-only") return {};
    if (name === "@neondatabase/serverless") return { neon: () => async (strings, ...params) => {
      const query = strings.reduce((text, part, i) => text + (i ? `$${i}` : "") + part, "");
      return (await db.query(query, params)).rows;
    } };
    if (name.startsWith("@/")) return load(`src/${name.slice(2)}.ts`);
    if (name.startsWith(".")) return load(path.resolve(path.dirname(filename), `${name}.ts`));
    return require(name);
  };
  new Function("require", "module", "exports", outputText)(localRequire, compiled, compiled.exports);
  cache.set(filename, compiled.exports);
  return compiled.exports;
}

let checks = 0;
async function test(name, fn) {
  await fn();
  checks++;
  console.log(`PASS ${name}`);
}

try {
  await db.exec(readFileSync("db/001-olympus.sql", "utf8"));
  await db.exec(readFileSync("db/001-olympus.sql", "utf8"));
  await db.exec(readFileSync("db/002-player-names.sql", "utf8"));
  await db.exec(readFileSync("db/002-player-names.sql", "utf8"));
  await db.exec(readFileSync("db/003-scoreboard-environments.sql", "utf8"));
  await db.exec(readFileSync("db/004-level-progress.sql", "utf8"));
  await db.exec(readFileSync("db/004-level-progress.sql", "utf8"));
  await db.exec(readFileSync("db/005-score-sharing.sql", "utf8"));
  await db.exec(readFileSync("db/005-score-sharing.sql", "utf8"));
  await db.exec(readFileSync("db/006-marble-resources.sql", "utf8"));
  await db.exec(readFileSync("db/006-marble-resources.sql", "utf8"));
  await db.exec(readFileSync("db/007-olympus-survival.sql", "utf8"));
  await db.exec(readFileSync("db/007-olympus-survival.sql", "utf8"));
  const validation = load("src/lib/games/olympus/leaderboard.ts");
  const server = load("src/lib/games/olympus/server.ts");
  const sessions = load("src/app/api/games/olympus/session/route.ts");
  const scores = load("src/app/api/games/olympus/scores/route.ts");
  const players = load("src/app/api/games/olympus/player/route.ts");
  const shares = load("src/app/api/games/olympus/share/route.ts");
  const upgrades = load("src/app/api/games/olympus/upgrade/route.ts");
  const survival = load("src/app/api/games/olympus/survival/route.ts");
  const { NextRequest } = require("next/server");
  const origin = "http://localhost:3000";
  function request(endpoint, method = "GET", data, cookie, headers = {}) {
    return new NextRequest(`${origin}/api/games/olympus/${endpoint}`, {
      method, headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  }
  let fixtureClock = 0;
  async function age(token, seconds = 90) {
    // PGlite may run several fixtures in one millisecond. Preserve their explicit order
    // so the "newest attempt" fixture never depends on the random UUID tiebreaker.
    await db.query("UPDATE olympus_sessions SET started_at = now() - $1 * interval '1 millisecond' WHERE token_hash = $2",
      [seconds * 1000 - ++fixtureClock, server.tokenHash(token)]);
  }
  const win = { score: 12000, durationMs: 60000, outcome: "won" };
  // A big haul needs a long fight to fit under the per-level cap.
  const long = (score) => ({ ...win, score, durationMs: 120000 });
  let cookie, ticket, id, progress;

  await test("reject malformed names, non-integral scores and impossible wins", () => {
    assert.equal(validation.parseName(" Isyraf_98 "), "Isyraf_98");
    for (const value of ["<x>", "A".repeat(17), "", null, "A B", "ab", "_player"]) assert.throws(() => validation.parseName(value));
    for (const value of [-10, 1.5, 11, 100010, "12000", null]) assert.throws(() => validation.parseResult({ ...win, score: value }));
    assert.throws(() => validation.checkHaul(validation.parseResult({ ...win, score: 8000 }), 1));
    assert.throws(() => validation.checkHaul({ ...win, score: 9000 }, 2)); // level 2+ statue has 48 hp
    assert.throws(() => validation.checkHaul(validation.parseResult({ ...win, durationMs: 8000 }), 1));
    assert.deepEqual(validation.parseResult(win), win);
    validation.checkHaul(win, 1);
  });
  await test("per-level haul cap rejects a forged 100000 and accepts real simulated hauls", () => {
    assert.throws(() => validation.checkHaul({ score: 100000, durationMs: 20000, outcome: "lost" }, 1), /does not match/);
    assert.throws(() => validation.checkHaul({ score: 50000, durationMs: 20000, outcome: "lost" }, 6));
    // Best and fastest aggressive-bot runs (full desktop, max upgrades): scripts/olympus-sim.mjs bots.
    validation.checkHaul({ score: 19040, durationMs: 47267, outcome: "won" }, 1);
    validation.checkHaul({ score: 18280, durationMs: 20433, outcome: "won" }, 1);
    validation.checkHaul({ score: 16850, durationMs: 18550, outcome: "won" }, 4);
    // The current desktop has nine breakable windows and six collectible icons.
    assert.equal(validation.maxHaul(1, 20000), 36850);
    assert.equal(validation.maxHaul(2, 20000), 37850);
    assert.equal(validation.maxHaul(1, 3600000), 100000);
  });
  await test("reject cross-origin, oversized and malformed requests before database access", async () => {
    assert.equal((await sessions.POST(request("session", "POST", {}, null, { origin: "https://evil.test" }))).status, 403);
    assert.equal((await sessions.POST(request("session", "POST", { value: "x".repeat(1100) }))).status, 413);
    assert.equal((await sessions.POST(request("session", "POST", []))).status, 400);
  });
  await test("reserve a name before playing and remember signed, HTTP-only ownership", async () => {
    assert.equal((await sessions.POST(request("session", "POST", { level: 1, epoch: randomUUID() }))).status, 401);
    assert.equal((await (await players.GET(request("player"))).json()).name, null);
    const response = await players.POST(request("player", "POST", { name: "Isyraf_98" }));
    assert.equal(response.status, 200);
    const setCookie = response.headers.get("set-cookie");
    assert.match(setCookie, /HttpOnly/i);
    cookie = setCookie.split(";")[0];
    id = server.player(request("scores", "GET", undefined, cookie));
    assert.ok(id);
    assert.equal(server.player(request("scores", "GET", undefined, cookie.replace(id, randomUUID()))), null);
    assert.equal((await (await players.GET(request("player", "GET", undefined, cookie))).json()).name, "Isyraf_98");
    progress = (await (await players.GET(request("player", "GET", undefined, cookie))).json()).progress;
    const started = await sessions.POST(request("session", "POST", { level: 1, epoch: progress.epoch }, cookie));
    assert.equal(started.status, 201);
    ticket = await started.json();
    assert.equal(ticket.level, 1);
    validation.parseToken(ticket.token);
  });
  await test("names are case-insensitively unique, immutable and reusable only by their owner", async () => {
    assert.equal((await players.POST(request("player", "POST", { name: "isyraf_98" }))).status, 409);
    assert.equal((await players.POST(request("player", "POST", { name: "ISYRAF_98" }, cookie))).status, 200);
    assert.equal((await players.POST(request("player", "POST", { name: "NewName" }, cookie))).status, 409);
    const attempts = await Promise.all([
      server.reserveName(randomUUID(), "SharedName"), server.reserveName(randomUUID(), "sharedname"),
    ].map((promise) => promise.then(() => "claimed", () => "taken")));
    assert.deepEqual(attempts.sort(), ["claimed", "taken"]);
  });
  await test("cannot skip levels and unfinished games are not public", async () => {
    assert.equal((await sessions.POST(request("session", "POST", { level: 2, epoch: progress.epoch }, cookie))).status, 409);
    assert.equal((await (await scores.GET(request("scores", "GET", undefined, cookie))).json()).entries.length, 0);
  });
  await test("reject stolen sessions and durations exceeding server elapsed time", async () => {
    const other = await players.POST(request("player", "POST", { name: "OtherPlayer" }));
    const otherCookie = other.headers.get("set-cookie").split(";")[0];
    await age(ticket.token);
    assert.equal((await sessions.PATCH(request("session", "PATCH", { token: ticket.token, ...win }, otherCookie))).status, 409);
    assert.equal((await sessions.PATCH(request("session", "PATCH", { token: ticket.token, ...win, durationMs: 300000 }, cookie))).status, 409);
  });
  await test("finish is idempotent, but a recorded result cannot be changed", async () => {
    for (let i = 0; i < 2; i++) assert.equal((await sessions.PATCH(request("session", "PATCH", { token: ticket.token, ...win }, cookie))).status, 200);
    assert.equal((await sessions.PATCH(request("session", "PATCH", { token: ticket.token, ...win, score: 13000 }, cookie))).status, 409);
    assert.equal((await server.progress(id)).resources.marble, win.score);
    assert.equal((await server.progress(id)).resources.lifetimeMarble, win.score);
  });
  await test("finishing automatically publishes the reserved name without exposing identifiers", async () => {
    const data = await (await scores.GET(request("scores", "GET", undefined, cookie))).json();
    assert.equal(data.entries.length, 1);
    assert.equal(data.entries[0].name, "Isyraf_98");
    assert.equal(data.entries[0].isYou, true);
    assert.equal(data.entries[0].player_id, undefined);
    assert.equal(data.entries[0].token_hash, undefined);
    assert.equal((await (await scores.GET(request("scores"))).json()).entries[0].isYou, false);
  });
  await test("win saves level 2 immediately and concurrent duplicate wins cannot skip it", async () => {
    assert.equal((await server.progress(id)).resumeLevel, 2);
    const attempts = await Promise.all([1, 2].map(() => server.startSession(id, 2, progress.epoch)));
    for (const next of attempts) await age(next.token);
    const finished = await Promise.allSettled(attempts.map(next => server.finishSession(id, next.token, win)));
    assert.deepEqual(finished.map(r => r.status).sort(), ["fulfilled", "rejected"]);
    assert.equal((await server.progress(id)).resumeLevel, 3);
    assert.equal((await server.scores(id)).length, 1);
    assert.equal((await server.scores(id))[0].level, 2);
    // Reposting an older win cannot overwrite a newer checkpoint.
    await server.finishSession(id, ticket.token, win);
    assert.equal((await server.progress(id)).resumeLevel, 3);
    assert.equal((await server.progress(id)).resources.marble, 2 * win.score);
  });
  await test("a new attempt voids older open ones: only the newest of 3 parallel sessions banks marble", async () => {
    const visitor = randomUUID();
    await server.reserveName(visitor, "ParallelTabs");
    const saved = await server.progress(visitor);
    const opened = await Promise.all([1, 2, 3].map(() => server.startSession(visitor, 1, saved.epoch)));
    for (const next of opened) await age(next.token);
    const newest = (await db.query("SELECT token_hash FROM olympus_sessions WHERE player_id = $1 ORDER BY started_at DESC, id DESC LIMIT 1", [visitor])).rows[0].token_hash;
    const lost = { ...win, outcome: "lost" };
    const results = await Promise.allSettled(opened.map(next => server.finishSession(visitor, next.token, lost)));
    assert.deepEqual(results.map((r, i) => r.status === "fulfilled" ? server.tokenHash(opened[i].token) : null).filter(Boolean), [newest]);
    assert.equal((await server.progress(visitor)).resources.marble, win.score);
    // A stale tab's win cannot bank again or replay a passed level.
    const [stale, current] = [await server.startSession(visitor, 1, saved.epoch), await server.startSession(visitor, 1, saved.epoch)];
    await age(stale.token); await age(current.token);
    await server.finishSession(visitor, current.token, win);
    await assert.rejects(server.finishSession(visitor, stale.token, win), /could not update/);
    const after = await server.progress(visitor);
    assert.equal(after.resources.marble, 2 * win.score);
    assert.equal(after.highestCompletedLevel, 1);
    // The forged leaderboard haul from the audit: 100000 marble for a 20 second loss.
    const real = await server.startSession(visitor, 2, saved.epoch);
    await age(real.token, 25);
    const player = (await players.POST(request("player", "POST", { name: "ForgedHaul" }))).headers.get("set-cookie").split(";")[0];
    const forgerId = server.player(request("player", "GET", undefined, player));
    const forgerSession = await server.startSession(forgerId, 1, (await server.progress(forgerId)).epoch);
    await age(forgerSession.token, 25);
    const reply = await sessions.PATCH(request("session", "PATCH", { token: forgerSession.token, score: 100000, durationMs: 20000, outcome: "lost" }, player));
    assert.equal(reply.status, 400);
    assert.equal((await server.progress(forgerId)).resources.marble, 0);
    await server.finishSession(visitor, real.token, { score: 18370, durationMs: 24683, outcome: "won" });
    assert.equal((await server.progress(visitor)).highestCompletedLevel, 2);
  });
  await test("loss, exit and expired attempts keep the saved level", async () => {
    const before = (await server.progress(id)).resources.marble;
    const lost = await server.startSession(id, 3, progress.epoch);
    await age(lost.token);
    await server.finishSession(id, lost.token, { ...win, outcome: "lost" });
    assert.equal((await server.progress(id)).resumeLevel, 3);
    assert.equal((await server.progress(id)).resources.marble, before + win.score);
    const expired = await server.startSession(id, 3, progress.epoch);
    await age(expired.token, 3700);
    await assert.rejects(server.finishSession(id, expired.token, win));
    assert.equal((await server.progress(id)).resumeLevel, 3);
    assert.equal((await server.progress(id)).resources.marble, before + win.score);
  });
  await test("final level stays replayable and never unlocks undefined content", async () => {
    for (let level = 3; level <= 6; level++) {
      const next = await server.startSession(id, level, progress.epoch);
      await age(next.token); await server.finishSession(id, next.token, win);
    }
    const final = await server.progress(id);
    assert.equal(final.resumeLevel, 6); assert.equal(final.completed, true);
    const replay = await server.startSession(id, 6, progress.epoch);
    await age(replay.token); await server.finishSession(id, replay.token, win);
    assert.equal((await server.progress(id)).highestCompletedLevel, 6);
    assert.equal((await sessions.POST(request("session", "POST", { level: 7, epoch: progress.epoch }, cookie))).status, 400);
  });
  await test("Start Over resets only campaign and invalidates older tabs and attempts", async () => {
    const bank = (await server.progress(id)).resources;
    const old = await server.startSession(id, 6, progress.epoch);
    await age(old.token);
    const response = await players.PATCH(request("player", "PATCH", { action: "reset", epoch: progress.epoch }, cookie));
    assert.equal(response.status, 200);
    const reset = (await response.json()).progress;
    assert.equal(reset.resumeLevel, 1); assert.equal(reset.highestCompletedLevel, 0);
    assert.notEqual(reset.epoch, progress.epoch);
    await assert.rejects(server.finishSession(id, old.token, win));
    await assert.rejects(server.startSession(id, 6, progress.epoch));
    await assert.rejects(server.resetProgress(id, progress.epoch));
    assert.equal((await server.progress(id)).resumeLevel, 1);
    assert.deepEqual((await server.progress(id)).resources, bank);
    assert.equal((await db.query("SELECT finished_at FROM olympus_sessions WHERE token_hash = $1", [server.tokenHash(old.token)])).rows[0].finished_at, null);
    assert.equal((await server.scores(id)).find(row => row.isYou).score, 6 * win.score); // campaign total survives Start Over
    assert.equal(await server.playerName(id), "Isyraf_98");
    progress = reset;
  });
  await test("top 10 ranks campaign totals, one row per browser, versioned and moderatable", async () => {
    let lowest;
    for (let i = 0; i < 12; i++) {
      const visitor = randomUUID();
      lowest ??= visitor;
      await server.reserveName(visitor, `Player${i}`);
      const checkpoint = await server.progress(visitor);
      const run = await server.startSession(visitor, 1, checkpoint.epoch);
      await age(run.token);
      await server.finishSession(visitor, run.token, { ...win, score: 20000 + i * 100 });
    }
    const rows = await server.scores(id);
    assert.equal(rows.length, 10);
    assert.deepEqual(rows.map(row => row.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // A player below the top 10 also gets their own row, with their real rank.
    const own = await server.scores(lowest);
    assert.equal(own.length, 11);
    assert.deepEqual([own[10].name, own[10].isYou, own[10].rank > 10], ["Player0", true, true]);
    assert.equal(own.filter(row => row.isYou).length, 1);
    // Six cleared levels (best haul per level, added up) beat one bigger single haul.
    assert.deepEqual([rows[0].score, rows[0].level, rows[0].outcome, rows[0].isYou], [6 * win.score, 6, "won", true]);
    const singles = (list) => list.filter(row => row.name.startsWith("Player"));
    assert.equal(singles(rows)[0].score, 21100);
    await db.query("UPDATE olympus_sessions SET hidden = true WHERE id = $1", [singles(rows)[0].id]);
    await db.query("UPDATE olympus_sessions SET game_version = 'old' WHERE id = $1", [singles(rows)[1].id]);
    assert.equal(singles(await server.scores(id))[0].score, 20900);
  });
  await test("equal totals rank the faster campaign first; a level without a win has no star", async () => {
    for (const [name, durationMs, outcome] of [["SlowTie", 100000, "won"], ["NoStar", 95000, "lost"], ["FastTie", 90000, "won"]]) {
      const visitor = randomUUID();
      await server.reserveName(visitor, name);
      const run = await server.startSession(visitor, 1, (await server.progress(visitor)).epoch);
      await age(run.token, 130);
      await server.finishSession(visitor, run.token, { score: 30000, durationMs, outcome });
    }
    const rows = (await server.scores(id)).filter(row => row.score === 30000);
    assert.deepEqual(rows.map(row => [row.name, row.outcome]), [["FastTie", "won"], ["NoStar", "lost"], ["SlowTie", "won"]]);
  });
  await test("rate limits are atomic across concurrent requests and reset after expiry", async () => {
    const req = request("session", "POST", {}, cookie);
    const results = await Promise.allSettled([1, 2, 3, 4].map(() => server.limit(req, "test", id, 2)));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 2);
    await db.exec("UPDATE olympus_limits SET resets_at = now() - interval '1 second'");
    await server.limit(req, "test", id, 2);
  });
  await test("preview and development names cannot reserve production names or populate its board", async () => {
    process.env.VERCEL_ENV = "production";
    try {
      assert.equal(await server.playerName(id), null);
      assert.equal((await server.scores(id)).length, 0);
      await server.reserveName(randomUUID(), "Isyraf_98");
      await assert.rejects(server.startSession(id, 1, progress.epoch));
    } finally { delete process.env.VERCEL_ENV; }
    assert.equal(await server.playerName(id), "Isyraf_98");
  });
  await test("only an owner can share a saved result; public reads never expose credentials", async () => {
    const visitor = randomUUID();
    await server.reserveName(visitor, "ShareHero");
    const saved = await server.progress(visitor);
    const attempt = await server.startSession(visitor, 1, saved.epoch);
    await assert.rejects(server.createShare(visitor, attempt.token));
    await age(attempt.token, 130);
    await server.finishSession(visitor, attempt.token, long(90000));
    assert.equal((await shares.POST(request("share", "POST", { token: attempt.token }))).status, 401);
    assert.equal((await shares.POST(request("share", "POST", { token: attempt.token }, cookie))).status, 409);
    assert.equal((await shares.POST(request("share", "POST", { token: attempt.token }, cookie, { origin: "https://evil.test" }))).status, 403);
    const [first, concurrent] = await Promise.all([server.createShare(visitor, attempt.token), server.createShare(visitor, attempt.token)]);
    assert.deepEqual(first, concurrent);
    assert.equal(first.rank, 1);
    assert.equal(first.level, 1);
    assert.equal(first.score, 90000);
    assert.deepEqual(Object.keys(first).sort(), ["id", "level", "name", "outcome", "rank", "score", "sharedAt"]);
    assert.deepEqual(await server.sharedScore(first.id), first);
    assert.equal(await server.sharedScore("bad-id"), null);
    assert.equal(await server.sharedScore(randomUUID()), null);
    process.env.VERCEL_ENV = "production";
    try { assert.equal(await server.sharedScore(first.id), null); }
    finally { delete process.env.VERCEL_ENV; }
    // An old link and medal stay stable after leaderboard movement and game updates.
    const rival = randomUUID();
    await server.reserveName(rival, "ShareRival");
    const rivalSave = await server.progress(rival);
    const rivalAttempt = await server.startSession(rival, 1, rivalSave.epoch);
    await age(rivalAttempt.token, 130);
    await server.finishSession(rival, rivalAttempt.token, long(95000));
    assert.equal((await server.scores(visitor))[0].name, "ShareRival");
    assert.deepEqual(await server.createShare(visitor, attempt.token), first);
    await db.query("UPDATE olympus_sessions SET game_version = 'older:development' WHERE id = $1", [first.id]);
    assert.deepEqual(await server.sharedScore(first.id), first);
    await db.query("UPDATE olympus_sessions SET hidden = true WHERE id = $1", [first.id]);
    assert.equal(await server.sharedScore(first.id), null);
  });
  await test("a lesser score does not borrow the player's medal; successful share API is idempotent", async () => {
    const current = await server.progress(id);
    const best = await server.startSession(id, current.resumeLevel, current.epoch);
    await age(best.token, 130);
    await server.finishSession(id, best.token, { ...long(99000), outcome: "lost" });
    const ownerShare = await shares.POST(request("share", "POST", { token: best.token }, cookie));
    assert.equal(ownerShare.status, 200);
    assert.equal((await ownerShare.json()).share.rank, 1);
    const lesser = await server.startSession(id, current.resumeLevel, current.epoch);
    await age(lesser.token);
    await server.finishSession(id, lesser.token, { ...win, score: 10000, outcome: "lost" });
    const share = await server.createShare(id, lesser.token);
    assert.equal(share.rank, null);
    assert.equal(share.score, 10000);
    assert.equal(share.outcome, "lost");
  });
  await test("concurrent copies of one result bank once and reloading preserves the private wallet", async () => {
    const saved = await server.progress(id);
    const attempt = await server.startSession(id, saved.resumeLevel, saved.epoch);
    await age(attempt.token);
    await Promise.all([1, 2, 3].map(() => server.finishSession(id, attempt.token, { ...win, outcome: "lost" })));
    const current = (await (await players.GET(request("player", "GET", undefined, cookie))).json()).progress;
    assert.equal(current.resources.marble, saved.resources.marble + win.score);
    assert.equal(current.resources.lifetimeMarble, saved.resources.lifetimeMarble + win.score);
    assert.equal(current.resumeLevel, saved.resumeLevel);
    const publicEntry = (await server.scores(id))[0];
    assert.equal(publicEntry.resources, undefined); assert.equal(publicEntry.marble, undefined);
  });
  await test("refit API rejects forged ownership, early milestones, bad input, and insufficient funds", async () => {
    const saved = await server.progress(id);
    const data = { epoch: saved.epoch, upgrade: "hull", expectedPurchases: 0 };
    assert.equal((await upgrades.POST(request("upgrade", "POST", data))).status, 401);
    assert.equal((await upgrades.POST(request("upgrade", "POST", data, cookie))).status, 409); // only six levels cleared
    assert.equal((await upgrades.POST(request("upgrade", "POST", data, cookie, { origin: "https://evil.test" }))).status, 403);
    assert.equal((await upgrades.POST(request("upgrade", "POST", { ...data, upgrade: "__proto__" }, cookie))).status, 400);
    assert.equal((await upgrades.POST(request("upgrade", "POST", { ...data, expectedPurchases: -1 }, cookie))).status, 400);
    const visitor = randomUUID();
    await server.reserveName(visitor, "EmptyBank");
    const poor = await server.progress(visitor);
    // Future-milestone fixture, not an unlocked playable level.
    await db.query("UPDATE olympus_progress SET furthest_level = 10 WHERE player_id = $1", [visitor]);
    await assert.rejects(server.buyUpgrade(visitor, poor.epoch, "hull", 0));
    assert.equal((await server.progress(visitor)).resources.marble, 0);
  });
  await test("one milestone buys one refit under concurrent clicks; reset preserves purchases and the bank", async () => {
    const saved = await server.progress(id);
    const best = (await server.scores(id)).find(row => row.isYou)?.score;
    await db.query("UPDATE olympus_progress SET furthest_level = 10 WHERE player_id = $1", [id]);
    const data = { epoch: saved.epoch, upgrade: "hull", expectedPurchases: 0 };
    const replies = await Promise.all([1, 2].map(() => upgrades.POST(request("upgrade", "POST", data, cookie))));
    assert.deepEqual(replies.map(reply => reply.status).sort(), [200, 409]);
    let current = await server.progress(id);
    assert.equal(current.resources.marble, saved.resources.marble - 10000);
    assert.equal(current.resources.lifetimeMarble, saved.resources.lifetimeMarble);
    assert.equal(current.resources.upgrades.hull, 1);
    await assert.rejects(server.buyUpgrade(id, saved.epoch, "shield", 1));
    const started = await server.startSession(id, current.resumeLevel, current.epoch);
    assert.deepEqual(started.upgrades, current.resources.upgrades);
    await age(started.token);
    await server.finishSession(id, started.token, win);
    assert.equal((await server.progress(id)).resources.furthestLevel, 10); // replay cannot re-earn a milestone
    current = await server.progress(id);
    const reset = await server.resetProgress(id, current.epoch);
    assert.deepEqual(reset.resources, current.resources);
    assert.equal(reset.resumeLevel, 1);
    assert.equal((await server.scores(id)).find(row => row.isYou)?.score, best);
    process.env.VERCEL_ENV = "production";
    try { await assert.rejects(server.buyUpgrade(id, reset.epoch, "blaster", 1)); }
    finally { delete process.env.VERCEL_ENV; }
    await db.query("UPDATE olympus_progress SET furthest_level = 20 WHERE player_id = $1", [id]);
    const next = await server.buyUpgrade(id, reset.epoch, "blaster", 1);
    assert.equal(next.resources.marble, reset.resources.marble - 20000);
    assert.equal(next.resources.upgrades.blaster, 1);
    assert.equal(next.resources.lifetimeMarble, reset.resources.lifetimeMarble);
    await assert.rejects(server.buyUpgrade(id, saved.epoch, "shield", 2));
    await db.query("UPDATE olympus_progress SET furthest_level = 100, hull_level = 3 WHERE player_id = $1", [id]);
    await assert.rejects(server.buyUpgrade(id, reset.epoch, "hull", 4));
  });
  const dailyDate = (await db.query("SELECT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day")).rows[0].day;
  const pilot = async (name) => {
    const response = await players.POST(request("player", "POST", { name }));
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie").split(";")[0];
    return { cookie, id: server.player(request("player", "GET", undefined, cookie)), epoch: (await response.json()).progress.epoch };
  };
  const owner = await pilot("ArcadeHero");
  const rival = await pilot("WingMate");
  const flight = { score: 123450, durationMs: 360000, statues: 3 };
  const ageFlight = (token, ms) => db.query(
    "UPDATE olympus_survival SET started_at = now() - $1 * interval '1 millisecond' WHERE token_hash = $2",
    [ms, server.tokenHash(token)]);
  const board = async (key, user = owner) => {
    const r = await scores.GET(request(`scores?board=${key}`, "GET", undefined, user.cookie));
    assert.equal(r.status, 200);
    return (await r.json()).entries;
  };
  async function launch(user, mode = "endless") {
    const day = mode === "daily" ? dailyDate : null;
    const reply = await survival.POST(request("survival", "POST", { epoch: user.epoch, mode, day }, user.cookie));
    assert.equal(reply.status, 201);
    const ticket = await reply.json();
    assert.deepEqual([ticket.mode, ticket.day, ticket.upgrades], [mode, day, undefined]);
    assert.equal(ticket.season, load("src/lib/games/olympus/seasons.ts").seasonAt().key);
    assert.match(ticket.token, /^[0-9a-f]{64}$/);
    return ticket.token;
  }
  const complete = (user, token, result = flight) =>
    survival.PATCH(request("survival", "PATCH", { token, ...result }, user.cookie));
  const shareFlight = (user, token) => shares.POST(request("share", "POST", { token, survival: true }, user.cookie));
  const readChallenge = (id) => shares.GET(request(`share?id=${id}`));
  let flightToken, card, dailyCard;

  await test("survival starts require signed ownership, current epoch and the server’s UTC day", async () => {
    const start = { mode: "daily", day: dailyDate, epoch: owner.epoch };
    const call = (patch, user = owner, headers) =>
      survival.POST(request("survival", "POST", { ...start, ...patch }, user.cookie, headers));
    assert.equal((await call({}, {})).status, 401);
    assert.equal((await call({}, owner, { origin: "https://example.com" })).status, 403);
    assert.equal((await call({ epoch: rival.epoch })).status, 409);
    assert.equal((await call({ day: "2000-02-29" })).status, 409);
    for (const patch of [{ day: "bad" }, { day: null }, { epoch: "" }, { mode: "endless" }, { mode: "test" }]) {
      assert.equal((await call(patch)).status, 400);
    }
    assert.equal((await scores.GET(request("scores?board=unknown"))).status, 400);
    for (const key of ["all", "week", "season", "daily"]) assert.deepEqual(await board(key), []);
    assert.ok((await board("classic")).length);
    flightToken = await launch(owner);
    assert.equal((await shareFlight(owner, flightToken)).status, 409);
    assert.deepEqual(await board("all"), []);
  });

  await test("survival rejects invalid stats, tickets owned by another player and impossible elapsed time", async () => {
    for (const invalid of [{ score: 0 }, { score: "10" }, { score: 11 }, { durationMs: 999 }, { durationMs: 12000.5 },
      { statues: -1 }, { statues: 2.5 }, { statues: 4, durationMs: 34000 }, { statues: 3, score: 10000 },
      { statues: 2, score: 100000, durationMs: 20000 }, { statues: 0, score: 100000, durationMs: 20000 }]) {
      assert.equal((await complete(owner, flightToken, { ...flight, ...invalid })).status, 400);
    }
    assert.equal((await complete(owner, flightToken)).status, 409);
    await ageFlight(flightToken, flight.durationMs);
    assert.equal((await complete(rival, flightToken)).status, 409);
    assert.equal((await complete(owner, ticket.token)).status, 409); // classic token
    assert.equal((await complete(owner, flightToken, { score: 70000, durationMs: 20000, statues: 0 })).status, 409);
    assert.deepEqual(await board("all"), []);
  });

  await test("replaying immediately and retrying a finish publish once without changing names, classic scores or funds", async () => {
    const before = await server.progress(owner.id);
    const archive = await board("classic");
    await launch(owner);
    const results = await Promise.all([complete(owner, flightToken), complete(owner, flightToken)]);
    assert.deepEqual(results.map(r => r.status), [200, 200]);
    assert.equal((await complete(owner, flightToken, { ...flight, score: 123460 })).status, 409);
    assert.deepEqual(await server.progress(owner.id), before);
    assert.deepEqual(await board("classic"), archive);
    const entries = await board("all");
    assert.equal(entries.length, 1);
    assert.deepEqual(entries, await board("week"));
    assert.deepEqual(await board("daily"), []);
    assert.deepEqual(Object.keys(entries[0]).sort(), ["createdAt", "durationMs", "id", "isYou", "name", "rank", "score", "statues"]);
    assert.deepEqual(entries[0], { ...flight, id: entries[0].id, createdAt: entries[0].createdAt, rank: 1, name: "ArcadeHero", isYou: true });
    assert.equal((await board("all", {}))[0].isYou, false);
    assert.equal((await readChallenge(entries[0].id)).status, 404); // private until shared
    assert.equal(await server.sharedScore(entries[0].id), null);
  });

  await test("shared survival cards freeze exact medals and expose only public challenge fields", async () => {
    assert.equal((await shareFlight(rival, flightToken)).status, 409);
    const [one, two] = await Promise.all([shareFlight(owner, flightToken), shareFlight(owner, flightToken)]);
    assert.equal(one.status, 200);
    card = (await one.json()).share;
    assert.deepEqual((await two.json()).share, card);
    assert.deepEqual(card, { ...flight, day: null, id: card.id, mode: "endless", rank: 1, name: "ArcadeHero", sharedAt: card.sharedAt });
    const publicScore = JSON.parse(JSON.stringify(await server.sharedScore(card.id)));
    assert.deepEqual(publicScore, card);
    assert.deepEqual(await (await readChallenge(card.id)).json(), { name: "ArcadeHero", score: flight.score, mode: "endless", day: null });
    assert.equal((await readChallenge("not-a-score")).status, 404);
    assert.equal((await readChallenge((await board("classic"))[0].id)).status, 404);
  });

  await test("Season uses the UTC launch quarter even across midnight or a non-UTC database timezone", async () => {
    const { seasonAt } = load("src/lib/games/olympus/seasons.ts");
    await db.exec("SET TIME ZONE 'Asia/Kuala_Lumpur'");
    try {
      const quarter = (await db.query("SELECT date_trunc('quarter', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS start")).rows[0].start;
      const setLaunch = ms => db.query("UPDATE olympus_survival SET started_at = $1::timestamptz + $2 * interval '1 millisecond' WHERE id = $3",
        [quarter, ms, card.id]);
      await setLaunch(-1);
      assert.deepEqual(await board("season"), []);
      assert.equal((await board("all"))[0].id, card.id);
      assert.equal((await board("week"))[0].id, card.id);
      await setLaunch(0);
      const response = await scores.GET(request("scores?board=season", "GET", undefined, owner.cookie));
      const { entries, asOf } = await response.json();
      assert.deepEqual(entries.map(row => [row.id, row.rank]), [[card.id, 1]]);
      assert.equal(seasonAt(asOf).key, seasonAt(new Date(quarter).getTime()).key);
      assert.notEqual(seasonAt(asOf).key, seasonAt(new Date(quarter).getTime() - 1).key);
    } finally { await db.exec("SET TIME ZONE 'UTC'"); }
  });

  await test("weekly standings count this week’s finishes, independent of the all-time best and daily rules", async () => {
    await db.query("UPDATE olympus_survival SET started_at = now() - interval '9 days 6 minutes', finished_at = now() - interval '9 days' WHERE id = $1", [card.id]);
    const lesser = await launch(owner);
    await ageFlight(lesser, flight.durationMs);
    assert.equal((await complete(owner, lesser, { ...flight, score: 90000 })).status, 200);
    assert.equal((await board("week"))[0].score, 90000);
    assert.equal((await board("all"))[0].score, flight.score);
    assert.equal((await (await shareFlight(owner, lesser)).json()).share.rank, null);
    const seasonal = await board("season");
    const daily = await launch(owner, "daily");
    await ageFlight(daily, flight.durationMs);
    assert.equal((await complete(owner, daily, { ...flight, score: 170000, mode: "endless" })).status, 200);
    dailyCard = (await (await shareFlight(owner, daily)).json()).share;
    assert.equal(dailyCard.rank, 1);
    assert.deepEqual([dailyCard.day, dailyCard.mode], [dailyDate, "daily"]);
    assert.deepEqual(await (await readChallenge(dailyCard.id)).json(),
      { name: "ArcadeHero", score: 170000, mode: "daily", day: dailyDate });
    assert.equal((await board("daily"))[0].score, 170000);
    assert.equal((await board("all"))[0].score, flight.score);
    assert.deepEqual(await board("season"), seasonal);
    await db.query("UPDATE olympus_survival SET challenge_day = challenge_day - 1 WHERE id = $1", [dailyCard.id]);
    assert.deepEqual(await board("daily"), []);
    assert.equal((await readChallenge(dailyCard.id)).status, 404);
    assert.equal((await server.sharedScore(dailyCard.id)).score, 170000);
  });

  await test("survival ties reward more statues, then longer flights; a single pilot holds only one place", async () => {
    const add = async (user, stats) => {
      const token = await launch(user);
      await ageFlight(token, stats.durationMs);
      assert.equal((await complete(user, token, stats)).status, 200);
    };
    await add(rival, { ...flight, durationMs: 4200000, statues: 2 }); // longer than classic one-hour limit
    assert.equal((await board("all"))[0].name, "ArcadeHero");
    await add(rival, { ...flight, durationMs: 540000 });
    assert.equal((await board("all"))[0].name, "WingMate");
    await add(owner, { ...flight, statues: 4 });
    const rows = await board("all");
    assert.deepEqual(rows.map(row => [row.name, row.statues]), [["ArcadeHero", 4], ["WingMate", 3]]);
    assert.deepEqual((await (await shareFlight(owner, flightToken)).json()).share, card);
    for (let i = 0; i < 11; i++) await add(await pilot(`Survivor${i}`), { ...flight, score: 200000 + i * 100 });
    assert.equal((await board("all", {})).length, 10);
    const own = await board("all", rival);
    assert.equal(own.length, 11);
    assert.deepEqual([own[10].isYou, own[10].rank], [true, 13]);
  });

  await test("visibility, environment and rules isolate public scores without breaking archived cards", async () => {
    process.env.VERCEL_ENV = "production";
    try {
      assert.equal(await server.sharedScore(card.id), null);
      assert.equal((await readChallenge(card.id)).status, 404);
      assert.deepEqual(await board("all"), []);
    } finally { delete process.env.VERCEL_ENV; }
    await db.query("UPDATE olympus_survival SET game_version = 'previous:development' WHERE id = $1", [card.id]);
    assert.equal((await readChallenge(card.id)).status, 404);
    const archived = await server.sharedScore(card.id);
    assert.equal(archived.rank, 1);
    assert.equal(load("src/lib/games/olympus/sharing.ts").challengePath(archived), null);
    await db.query("UPDATE olympus_survival SET hidden = true WHERE id = $1", [card.id]);
    assert.equal(await server.sharedScore(card.id), null);
    const best = (await board("all"))[0];
    await db.query("UPDATE olympus_survival SET hidden = true WHERE id = $1", [best.id]);
    assert.notEqual((await board("all"))[0].id, best.id);
  });

  await test("the browser client posts one finish and one explicit share even with overlapping actions", async () => {
    const client = load("src/lib/games/olympus/client.ts");
    const savedFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push([url, options.method]);
      const path = url.slice("/api/games/olympus/".length);
      const route = path.startsWith("share") ? shares : survival;
      const req = request(path, options.method, options.body && JSON.parse(options.body), rival.cookie);
      return route[options.method](req);
    };
    try {
      const attempt = client.beginSurvivalAttempt("daily", rival.epoch, dailyDate);
      const { ticket, error } = await attempt;
      assert.equal(error, null);
      await ageFlight(ticket.token, flight.durationMs);
      const submission = client.finishSurvivalAttempt(attempt, flight);
      await Promise.all([submission.record(), submission.record()]);
      assert.equal(calls.length, 2);
      const [first, second] = await Promise.all([submission.share(), submission.share()]);
      assert.deepEqual(first, second);
      assert.deepEqual(await client.loadChallenge(first.id), { mode: "daily", day: dailyDate, score: flight.score, name: "WingMate" });
      assert.deepEqual(calls.map(([url, method]) => [url.split("?")[0].split("/").at(-1), method]),
        [["survival", "POST"], ["survival", "PATCH"], ["share", "POST"], ["share", "GET"]]);
      const stale = await client.beginSurvivalAttempt("endless", rival.epoch, undefined, "2001-Q1");
      assert.equal(stale.ticket, null);
      assert.match(stale.error, /different season/);
    } finally { globalThis.fetch = savedFetch; }
  });

  await test("a lost finish response can be retried after publication without changing the recorded time", async () => {
    const client = load("src/lib/games/olympus/client.ts");
    const token = await launch(owner);
    await ageFlight(token, flight.durationMs);
    const savedFetch = globalThis.fetch;
    const readRow = async () => (await db.query(
      "SELECT id, finished_at FROM olympus_survival WHERE token_hash = $1", [server.tokenHash(token)])).rows;
    let attempts = 0;
    globalThis.fetch = async (url, options) => {
      assert.equal(options.keepalive, true);
      assert.equal(url, "/api/games/olympus/survival");
      const result = await survival.PATCH(request("survival", "PATCH", JSON.parse(options.body), owner.cookie));
      assert.equal(result.status, 200);
      if (++attempts === 1) throw new TypeError("Response lost");
      return result;
    };
    try {
      const submission = client.finishSurvivalAttempt(Promise.resolve({ ticket: { token } }), flight);
      await assert.rejects(submission.record(), /Could not reach/);
      const original = await readRow();
      assert.ok(original[0].finished_at);
      await Promise.all([submission.record(), submission.record()]);
      assert.equal(attempts, 2);
      assert.deepEqual(await readRow(), original);
      const share = await server.createSurvivalShare(owner.id, token);
      assert.equal((await readChallenge(share.id)).status, 200);
      await db.query("UPDATE olympus_survival SET hidden = true WHERE id = $1", [share.id]);
      assert.equal((await readChallenge(share.id)).status, 404);
      assert.equal(await server.sharedScore(share.id), null);
      assert.equal((await shareFlight(owner, token)).status, 409);
    } finally { globalThis.fetch = savedFetch; }
  });

  await test("guest links stay local, carry no identity and reject malformed or expired targets", async () => {
    const client = load("src/lib/games/olympus/client.ts");
    const { guestInvitation, parseGuestChallenge } = load("src/lib/games/olympus/sharing.ts");
    const { startFlight } = load("src/lib/games/olympus/arcade.ts");
    const savedFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error("No network for guest targets"); };
    try {
      assert.equal((await client.beginSurvivalAttempt("daily", null)).ticket, null);
      for (const mode of ["endless", "daily"]) {
        const guest = startFlight(mode, false);
        const invitation = guestInvitation(flight, guest);
        assert.match(invitation.text, /Unranked guest flight/);
        const key = new URL(invitation.path, origin).searchParams.get("challenge");
        const target = await client.loadChallenge(key);
        assert.deepEqual(target, { guest: true, name: "Guest", day: guest.day ?? null, mode, score: flight.score });
        assert.deepEqual(startFlight(mode, false, target).challenge, target);
        assert.equal(startFlight(mode === "daily" ? "endless" : "daily", false, target).challenge, undefined);
        assert.equal(guestInvitation({ ...flight, score: 0 }, guest).path, "/games/olympus");
        if (mode === "daily") {
          assert.throws(() => parseGuestChallenge(key, "2001-01-01"));
          assert.equal(guestInvitation(flight, guest, "2001-01-01").path, "/games/olympus");
        }
      }
      for (const key of ["guest-123", "guest-endless-0", "guest-endless-010", "guest-endless-15", "guest-endless--10",
        "guest-endless-9007199254741000", "guest-daily-1999-11-30-120", "guest-endless-120&name=test"]) {
        await assert.rejects(client.loadChallenge(key));
      }
      assert.equal(calls, 0);
    } finally { globalThis.fetch = savedFetch; }
  });

  await test("daily, endless and archived results generate actual 1200×630 score cards and correct deep links", async () => {
    const { scoreImage } = load("src/lib/games/olympus/share-image.tsx");
    const { challengePath, challengeText } = load("src/lib/games/olympus/sharing.ts");
    const classic = { id: randomUUID(), name: "OldPilot", score: 12500, level: 4, outcome: "won", rank: 2, sharedAt: dailyDate };
    assert.equal(challengePath(classic), null);
    assert.equal(challengePath(card), `/games/olympus?challenge=${card.id}`);
    assert.equal(challengePath(dailyCard, dailyDate), `/games/olympus?challenge=${dailyCard.id}`);
    assert.equal(challengePath(dailyCard, "2001-01-01"), null);
    assert.match(challengeText(card), /123,450 points · 06:00 survived · 3 statues defeated/);
    assert.match(challengeText(dailyCard), /Daily Challenge/);
    assert.match(challengeText(classic), /level 4/);
    for (const score of [dailyCard, { ...card, rank: null, name: "LongPlayerName_1", score: 99999990 }, classic]) {
      const image = await scoreImage(score);
      assert.equal(image.headers.get("content-type"), "image/png");
      const bytes = Buffer.from(await image.arrayBuffer());
      assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
      assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 630]);
    }
  });

  await test("retention report counts each pilot once in fully observed UTC cohorts and reads no live data", async () => {
    const report = readFileSync("scripts/olympus-retention.sql", "utf8");
    const readReport = async () => {
      await db.exec("BEGIN READ ONLY");
      try { return (await db.query(report)).rows; }
      finally { await db.exec("ROLLBACK"); }
    };
    // The development fixtures above must never enter the production report.
    const empty = await readReport();
    assert.equal(empty.length, 3);
    assert.ok(empty.every(row => Number(row.eligible) === 0 && row.rate_pct === null));

    const when = (days, time = "00:00:00") => new Date(Date.parse(`${dailyDate}T${time}Z`) - days * 86_400_000);
    const pilots = new Map();
    const add = async (name, days, time = "12:00:00", opts = {}) => {
      if (!pilots.has(name)) {
        const id = randomUUID();
        await db.query("INSERT INTO olympus_players (id, name, environment) VALUES ($1, $2, 'production')", [id, "Cohort" + name]);
        pilots.set(name, id);
      }
      const start = when(days, time);
      const finish = new Date(+start + (opts.duration ?? 60000));
      const version = opts.classic ? "previous:production" : `${validation.SURVIVAL_VERSION}:production`;
      await db.query(`INSERT INTO olympus_survival
          (token_hash, id, game_version, player_id, player_epoch, mode, challenge_day, started_at, finished_at, score, duration_ms, statues, hidden)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [server.tokenHash(randomUUID()), randomUUID(), version, pilots.get(name), randomUUID(),
          opts.daily ? "daily" : "endless", opts.daily ? start.toISOString().slice(0, 10) : null, start,
          ...(opts.open ? [null, null, null, null] : [finish, 1000, +finish - +start, 0]), !!opts.hidden]);
    };
    // A returns after exactly 15 minutes across midnight and twice each on day one and day seven.
    await add("A", 10, "23:54:00");
    await add("A", 9, "00:10:00", { daily: true });
    await add("A", 9, "00:13:00");
    await add("A", 3); await add("A", 3, "16:00:00");
    // B misses by one second. A hidden flight, an open ticket and a partial UTC day do not count.
    await add("B", 8); await add("B", 8, "12:16:01");
    await add("B", 7, "04:00:00", { hidden: true }); await add("B", 7, "08:00:00", { open: true });
    await add("B", 1, "23:59:30");
    await add("C", 2); await add("C", 2, "12:04:00"); await add("C", 2, "12:07:00"); await add("C", 1, "23:55:00");
    // An overlapping tab started before the first finish. Day seven is still in progress.
    await add("D", 7); await add("D", 7, "12:00:30"); await add("D", 0);
    await add("E", 29); await add("E", 28); await add("E", 22);
    await add("F", 30); await add("F", 29);
    await add("G", 35); await add("G", 28);
    await add("H", 33); await add("I", 31);
    // First-ever finish must be found before filtering the 28-day cohort window.
    await add("J", 36); await add("J", 20); await add("J", 19);
    await add("K", 1); await add("K", 1, "12:05:00");
    await add("L", 10, "12:00:00", { classic: true });
    await db.exec("SET TIME ZONE 'Asia/Kuala_Lumpur'");
    try {
      const rows = await readReport();
      assert.deepEqual(rows.map(row => [row.metric, Number(row.eligible), Number(row.returned), Number(row.rate_pct)]), [
        ["replay_15m", 5, 2, 40], ["day_1", 5, 3, 60], ["day_7", 7, 3, 42.9],
      ]);
      for (const row of rows) {
        const last = row.metric === "day_7" ? 8 : 2;
        assert.deepEqual(Object.keys(row), ["metric", "cohort_start", "cohort_end", "eligible", "returned", "rate_pct"]);
        assert.equal(+new Date(row.cohort_start), +when(last + 27));
        assert.equal(+new Date(row.cohort_end), +when(last));
      }
    } finally { await db.exec("SET TIME ZONE 'UTC'"); }
  });

  await test("missing configuration returns a safe offline response", async () => {
    delete process.env.DATABASE_URL;
    const response = await scores.GET(request("scores"));
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /offline/);
  });
  console.log(`\n${checks} leaderboard checks passed against PostgreSQL.`);
} finally {
  await db.close();
}
