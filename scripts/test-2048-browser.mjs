// Standalone browser checks. Requires playwright-core and a locally installed Chrome.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const fixtures = JSON.parse(readFileSync(new URL("../crates/game-2048/fixtures/replay-v1.json", import.meta.url)));
const base = process.argv[2] || "http://127.0.0.1:42048";
const run = "portfolio.2048.run.v1";
const best = "portfolio.2048.best.v1";
const keys = { L: "ArrowLeft", U: "w", R: "ArrowRight", D: "s" };

function frames(fixture) {
  return JSON.parse(execFileSync("cargo", ["run", "--quiet", "--locked", "--example", "replay", "--",
    String(fixture.seed), fixture.moves], { cwd: "crates/game-2048", maxBuffer: 8 * 1024 * 1024 }));
}

async function check(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  // Observe actual Web Audio scheduling while retaining the browser's activation policy.
  await page.addInitScript(() => {
    window.playedNotes = [];
    window.noteTimes = [];
    const schedule = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, time) {
      if (value >= 100) {
        window.playedNotes.push(value);
        window.noteTimes.push(time);
      }
      return schedule.call(this, value, time);
    };
  });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  const board = page.getByRole("group", { name: "2048 board" });
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), run);
  async function ready() {
    await page.getByRole("button", { name: "New Game", exact: true }).first().waitFor();
    await page.waitForFunction(() => !document.querySelector('main .win-window button:disabled'));
    await page.waitForFunction(() => document.querySelector('[aria-label="2048 board"] [data-value]'));
  }
  async function restore(snapshot) {
    await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [run, snapshot]);
    await page.reload();
    await ready();
    assert.deepEqual(await saved(), snapshot);
  }
  await page.goto(base + "/games");
  await page.getByRole("link", { name: "Open 2048.exe" }).click();
  await ready();
  const delivery = frames(fixtures[0]);
  await restore(delivery[0][1]);
  assert.ok(await board.evaluate(el => el === document.activeElement));
  assert.equal(await page.evaluate(() => window.playedNotes.length), 0);
  const cdp = await ctx.newCDPSession(page);
  const box = await board.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  // Seek the actual touch slide to its midpoint and verify tile displacement on screen.
  const moving = board.locator("[data-value]").first().locator("..");
  const startLeft = (await moving.boundingBox()).x;
  const endLeft = (await board.locator(":scope > div").nth(8).boundingBox()).x;
  await board.evaluate(el => el.addEventListener("transitionrun", e => {
    if (e.propertyName !== "transform") return;
    const positions = el.querySelectorAll("[data-value]");
    const travel = positions[0].parentElement.getAnimations().find(a => a.transitionProperty === "transform");
    if (!travel) return;
    const duration = travel.effect.getTiming().duration;
    travel.pause();
    travel.currentTime = duration / 2;
    el.dataset.midTravel = String(duration);
  }, { once: true }));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 52, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForSelector("[data-mid-travel]");
  assert.ok(Number(await board.getAttribute("data-mid-travel")) >= 150);
  const fraction = (startLeft - (await moving.boundingBox()).x) / (startLeft - endLeft);
  assert.ok(fraction > .25 && fraction < .85, `Touch slide midpoint: ${fraction}`);
  await restore(delivery[0][1]);
  // Withhold intermediate samples from the board to exercise a swipe seen only on lift.
  await board.evaluate(el => el.addEventListener("pointermove", e => e.stopImmediatePropagation(), { capture: true, once: true }));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 52, y }] });
  assert.deepEqual(await saved(), delivery[0][1]);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.deepEqual(await saved(), delivery[1][1]);
  await restore(delivery[0][1]);
  for (const [i, [dx, dy]] of [[-56, 0], [0, -56], [56, 0], [0, 56]].entries()) {
    for (const [type, points] of [["touchStart", [{ x, y }]], ["touchMove", [{ x: x + dx, y: y + dy }]], ["touchEnd", []]]) {
      await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
      if (type === "touchMove") assert.deepEqual(await saved(), delivery[i + 1][1]);
    }
    assert.deepEqual(await saved(), delivery[i + 1][1]);
  }
  assert.ok(await page.evaluate(() => window.playedNotes.length > 0));
  const mute = page.getByRole("button", { name: "Mute sound" });
  await mute.click();
  await page.reload();
  await ready();
  assert.equal(await mute.getAttribute("aria-pressed"), "true");
  await restore(delivery[0][1]);
  await board.press("ArrowLeft");
  assert.deepEqual(await page.evaluate(() => window.playedNotes), []);
  await mute.click();
  assert.equal(await mute.getAttribute("aria-pressed"), "false");
  await restore(delivery.at(-1)[1]);
  await page.getByRole("button", { name: "New Game" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  assert.deepEqual(await saved(), delivery.at(-1)[1]);
  const terminal = frames(fixtures[1]);
  const winning = frames(fixtures[2]);
  const audioCases = [
    [terminal, fixtures[1], t => !t.changed, []],
    [terminal, fixtures[1], t => t.changed && !t.merges.length, [330]],
    [terminal, fixtures[1], t => t.merges.length && t.merges.every(m => m.value < 128), [294, 392]],
    [winning, fixtures[2], t => t.status === "playing" && t.merges.some(m => m.value >= 128), [392, 523]],
    [winning, fixtures[2], t => t.status === "won", [392, 494, 587]],
    [terminal, fixtures[1], t => t.status === "gameOver", [262, 196]],
  ];
  for (const [trace, fixture, matches, notes] of audioCases) {
    const i = trace.findIndex(([t]) => t && matches(t));
    await restore(trace[i - 1][1]);
    await board.press(keys[fixture.moves[i - 1]]);
    if (notes.length) await page.waitForFunction(() => window.playedNotes.length > 0);
    assert.deepEqual(await page.evaluate(() => window.playedNotes), notes);
    if (notes.length === 2 && trace[i][0].status === "playing") {
      const gap = await page.evaluate(() => (window.noteTimes[1] - window.noteTimes[0]) * 1000);
      assert.ok(gap > 0 && gap <= 25, `Merge notes are ${gap} ms apart`);
    }
  }
  const merging = terminal.findIndex(([turn]) => turn?.merges.length);
  await restore(terminal[merging - 1][1]);
  // Reload in the first painted frame of a merge, before either incoming tile disappears.
  const interrupted = page.waitForEvent("console", { predicate: msg => msg.text() === "reload-during-merge" });
  await board.evaluate((el, key) => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    requestAnimationFrame(() => {
      const ghosts = el.querySelectorAll('[data-effect="consumed"]');
      if (!ghosts.length || !ghosts[0].getAnimations().length) return;
      console.log("reload-during-merge");
      location.reload();
    });
  }, keys[fixtures[1].moves[merging - 1]]);
  await interrupted;
  await page.waitForLoadState("load");
  await ready();
  assert.deepEqual(await saved(), terminal[merging][1]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(terminal[merging - 1][1]);
  await board.press(keys[fixtures[1].moves[merging - 1]]);
  assert.equal(await board.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  assert.deepEqual(await saved(), terminal[merging][1]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await restore(terminal[0][1]);
  const inputs = [...fixtures[1].moves.slice(0, 85)].map(k => keys[k]);
  await board.evaluate((el, inputs) => {
    for (const key of inputs) el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  }, inputs);
  assert.deepEqual(await saved(), terminal[inputs.length][1]);
  // Verify the visual board independently of storage after interrupted transitions settle.
  await board.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(animation => animation.finished)));
  const visible = await board.evaluate(el => {
    const cells = Array.from(el.children).slice(0, 16).map(e => e.getBoundingClientRect());
    const board = Array(16).fill(0);
    for (const tile of el.querySelectorAll("[data-value]")) {
      if (+getComputedStyle(tile).opacity === 0) continue;
      const rect = tile.getBoundingClientRect();
      const at = cells.findIndex(c => Math.abs(c.left - rect.left) < 1 && Math.abs(c.top - rect.top) < 1);
      if (at < 0 || board[at]) throw Error("Tile overlap or bad final position");
      board[at] = Number(tile.dataset.value);
    }
    return board;
  });
  assert.deepEqual(visible, terminal[inputs.length][1].board);
  await page.reload();
  await ready();
  assert.deepEqual(await saved(), terminal[inputs.length][1]);
  for (const [fixture, status, title] of [[fixtures[2], "won", "You reached 2048!"], [fixtures[1], "gameOver", "Game over"]]) {
    const replay = frames(fixture);
    const i = replay.findIndex(([turn]) => turn?.status === status);
    await restore(replay[i - 1][1]);
    await board.press(keys[fixture.moves[i - 1]]);
    assert.deepEqual(await saved(), replay[i][1]);
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    await page.reload();
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    assert.deepEqual(await saved(), replay[i][1]);
    if (status === "won") {
      await page.getByRole("button", { name: "Keep playing" }).click();
      await board.press(keys[fixture.moves[i]]);
      assert.deepEqual(await saved(), replay[i + 1][1]);
    } else {
      const high = await page.evaluate(key => localStorage.getItem(key), best);
      await page.getByRole("dialog").getByRole("button", { name: "New Game" }).click();
      assert.equal((await saved()).moves, 0);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), best), high);
    }
  }
  await page.getByRole("link", { name: "Back to Games" }).click();
  await page.getByRole("button", { name: "Open olympus.exe" }).waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS shortcut, touch threshold before release, mute persistence, rapid input, visual board, mid-merge reload, reduced motion, restart, best and end states");
  await ctx.close();
}

async function delayedUnlock(browser) {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const NativeAudio = window.AudioContext;
    window.sounded = 0;
    window.AudioContext = class extends NativeAudio {
      get state() { return window.audioReady ? super.state : "suspended"; }
      async resume() {
        await super.resume();
        await new Promise(resolve => setTimeout(resolve, 420));
        window.audioReady = true;
      }
      createOscillator() { window.sounded++; return super.createOscillator(); }
    };
  });
  await page.goto(base + "/games/2048");
  await page.waitForSelector("[data-value]");
  const initial = frames(fixtures[0])[0][1];
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [run, initial]);
  await page.reload();
  await page.waitForSelector("[data-value]");
  await page.getByRole("group", { name: "2048 board" }).press("ArrowLeft");
  await page.waitForFunction(() => window.audioReady);
  assert.ok(await page.evaluate(() => window.sounded > 0), "First move should sound after delayed audio unlock");
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [run, initial]);
  await page.reload();
  await page.waitForSelector("[data-value]");
  await page.getByRole("group", { name: "2048 board" }).press("ArrowLeft");
  await page.getByRole("button", { name: "Mute sound" }).click();
  await page.waitForTimeout(520);
  assert.equal(await page.evaluate(() => window.sounded), 0, "Mute must cancel a pending unlock cue");
  await page.close();
  console.log("PASS first cue after a 420 ms audio unlock and mute during unlock");
}

async function storage(browser) {
  const page = await browser.newPage();
  await page.goto(base + "/games/2048");
  await page.waitForSelector("[data-value]");
  if (process.env.M3_SAVE_FILE) {
    const legacy = JSON.parse(readFileSync(process.env.M3_SAVE_FILE, "utf8"));
    await page.evaluate(([run, best, data]) => {
      localStorage.setItem(run, data[0]);
      localStorage.setItem(best, data[1]);
    }, [run, best, legacy]);
    await page.reload();
    await page.waitForSelector("[data-value]");
    assert.deepEqual(await page.evaluate(([run, best]) => [localStorage.getItem(run), localStorage.getItem(best)], [run, best]), legacy);
    console.log("PASS byte-identical production M3 save and best restored");
  }
  await page.evaluate(([run, best]) => {
    localStorage.setItem(run, "{");
    localStorage.setItem(best, "9876");
  }, [run, best]);
  await page.reload();
  await page.getByText(/saved game could not be restored/).waitFor();
  assert.equal(await page.locator("dd").nth(1).innerText(), "9,876");
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Disabled", "SecurityError"); } });
  });
  await page.reload();
  await page.getByText(/Storage unavailable/).waitFor();
  await page.getByRole("button", { name: "Mute sound" }).click();
  const board = page.getByRole("group", { name: "2048 board" });
  for (const key of Object.values(keys)) await board.press(key);
  assert.ok(!/^0 moves$/.test(await page.locator("footer span").last().innerText()));
  await page.close();
  console.log("PASS damaged run, independent best and blocked storage");
}
async function isolation(browser) {
  for (const route of ["/", "/games", "/games/olympus", "/games/2048"]) {
    const page = await browser.newPage();
    const inspected = [];
    page.on("response", response => {
      const url = new URL(response.url());
      if (url.pathname.includes("/wasm/2048/")) inspected.push(Promise.resolve("wasm"));
      if (!/\.(js|css)$/.test(url.pathname) || url.origin !== new URL(base).origin) return;
      inspected.push(response.text().then(body => {
        if (body.includes("engine_acknowledgeWin")) return "bindings";
        if (body.includes("portfolio.2048.run.v1")) return "game";
        if (body.includes("--travel:")) return "style";
      }));
    });
    await page.goto(base + route);
    if (route === "/") {
      await page.getByText("Games", { exact: true }).first().dblclick();
      await page.getByRole("link", { name: "Open 2048.exe" }).waitFor();
    }
    if (route === "/games") await page.getByRole("button", { name: "Open olympus.exe" }).click();
    if (route === "/games" || route === "/games/olympus") {
      await page.getByRole("button", { name: "Play", exact: true }).click();
      await page.getByRole("button", { name: "Play as guest" }).click();
      await page.getByRole("button", { name: "Skip tutorial" }).click();
      await page.locator("canvas").first().waitFor();
    }
    if (route === "/games/2048") await page.waitForSelector("[data-value]");
    await page.waitForLoadState("networkidle");
    const puzzle = (await Promise.all(inspected)).filter(Boolean).sort();
    assert.deepEqual(puzzle, route === "/games/2048" ? ["bindings", "game", "style", "wasm"] : [], route);
    console.log("PASS assets", route, puzzle.join(",") || "zero puzzle resources");
    await page.close();
  }
}

async function measure(browser, rate) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(base + "/games/2048");
  await page.waitForSelector("[data-value]");
  const replay = frames(fixtures[2]);
  const offset = 350, count = 100;
  await page.evaluate(([key, snapshot]) => localStorage.setItem(key, JSON.stringify(snapshot)), [run, replay[offset][1]]);
  await page.reload();
  await page.waitForSelector("[data-value]");
  const board = page.getByRole("group", { name: "2048 board" });
  await board.tap();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  const deltas = await board.evaluate((el, inputs) => new Promise(resolve => {
    const intervals = [];
    let previous, start, index = 0;
    function frame(now) {
      start ??= now;
      if (previous !== undefined) intervals.push(now - previous);
      previous = now;
      if (index < inputs.length && now - start >= index * 100) {
        el.dispatchEvent(new KeyboardEvent("keydown", { key: inputs[index++], bubbles: true }));
      }
      if (now - start < inputs.length * 100 + 200) requestAnimationFrame(frame);
      else resolve(intervals);
    }
    requestAnimationFrame(frame);
  }), [...fixtures[2].moves.slice(offset, offset + count)].map(k => keys[k]));
  assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), run), replay[offset + count][1]);
  const sorted = deltas.toSorted((a, b) => a - b);
  const p95 = sorted[Math.ceil(sorted.length * .95) - 1];
  console.log("FRAME PACING", JSON.stringify({ chrome: browser.version(), rate, inputs: count, intervals: deltas.length,
    fps: +(1000 * deltas.length / deltas.reduce((a, b) => a + b)).toFixed(2),
    p95Ms: +p95.toFixed(2), worstMs: +sorted.at(-1).toFixed(2), over25ms: sorted.filter(t => t > 25).length }));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await check(browser);
    await delayedUnlock(browser);
    await storage(browser);
    await isolation(browser);
    if (process.argv.includes("--measure")) for (const rate of [1, 4]) await measure(browser, rate);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
