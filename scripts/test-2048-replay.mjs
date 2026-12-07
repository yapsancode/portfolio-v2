import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Run against next start. Keep the binary on the same HTTP path used by the route.
const root = new URL("../", import.meta.url);
const base = process.argv[2] || "http://127.0.0.1:42048";
const response = await fetch(new URL("/wasm/2048/v2/engine_bg.wasm", base));
assert.equal(response.status, 200);
assert.equal(response.headers.get("content-type"), "application/wasm");
const js = readFileSync(new URL("src/lib/games/2048/generated/engine.js", root));
const { default: init, Engine, Direction } = await import(`data:text/javascript;base64,${js.toString("base64")}`);
await init({ module_or_path: response });

const crate = new URL("crates/game-2048/", root);
const fixtures = JSON.parse(readFileSync(new URL("fixtures/replay-v1.json", crate), "utf8"));
const directions = { L: Direction.Left, R: Direction.Right, U: Direction.Up, D: Direction.Down };

for (const fixture of fixtures) {
  const { seed, moves, checkpoint } = fixture;
  const native = JSON.parse(execFileSync("cargo", [
    "run", "--quiet", "--locked", "--example", "replay", "--", String(seed), moves,
  ], { cwd: fileURLToPath(crate), encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }));
  assert.deepEqual(native.at(-1)[1], fixture.final);
  assert.equal(createHash("sha256").update(JSON.stringify(native)).digest("hex"), fixture.traceSha256);

  let game = new Engine(seed);
  try {
    assert.deepEqual(game.snapshot(), native[0][1]);
    for (const [i, input] of Array.from(moves).entries()) {
      if (i === checkpoint) {
        const restored = Engine.restore(JSON.stringify(game.snapshot()));
        game.free();
        game = restored;
        assert.deepEqual(game.snapshot(), native[i][1]);
      }
      if (game.status === "won") assert.equal(game.acknowledgeWin(), true);
      const result = game.step(directions[input]);
      assert.deepEqual([result, game.snapshot()], native[i + 1], `${fixture.name}, input ${i + 1}`);
      assert.equal(game.status, result.status);
    }
    game.restart(seed);
    assert.deepEqual(game.snapshot(), native[0][1]);
    for (const invalid of [-1, 0.5, 2 ** 32, NaN, Infinity]) {
      assert.throws(() => game.restart(invalid), /seed/);
      assert.throws(() => game.step(invalid), /direction/);
    }
    assert.deepEqual(game.snapshot(), native[0][1]);
    assert.throws(() => Engine.restore("{"), /snapshot/i);
    assert.throws(() => Engine.restore(JSON.stringify({ ...game.snapshot(), rulesVersion: 99 })), /version/);
  } finally {
    game.free();
  }
  console.log(`PASS ${fixture.name}: seed ${seed}, ${moves.length} inputs, restore at ${checkpoint}, score ${fixture.final.score}`);
}
