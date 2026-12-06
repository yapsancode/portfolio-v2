import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const crate = join(root, "crates/game-2048");
const target = resolve(crate, process.env.CARGO_TARGET_DIR || "target");
const generated = join(target, "bindings");
const checking = process.argv.includes("--check");
const bindgen = process.env.WASM_BINDGEN || "wasm-bindgen";
const pkgId = execFileSync("cargo", ["pkgid", "--locked", "wasm-bindgen"], { cwd: crate, encoding: "utf8" });
const version = pkgId.trim().split("@").pop();
const cliVersion = execFileSync(bindgen, ["--version"], { encoding: "utf8" }).trim();
if (cliVersion !== `wasm-bindgen ${version}`) {
  throw new Error(`Install wasm-bindgen-cli ${version} to match Cargo.lock (found ${cliVersion}).`);
}

execFileSync("cargo", ["build", "--locked", "--release", "--target", "wasm32-unknown-unknown", "--target-dir", target], {
  cwd: crate, stdio: "inherit",
});
execFileSync(bindgen, [
  join(target, "wasm32-unknown-unknown/release/game_2048.wasm"),
  "--target", "web", "--omit-default-module-path", "--out-name", "engine", "--out-dir", generated,
  "--remove-name-section", "--remove-producers-section",
], { stdio: "inherit" });

for (const [file, directory] of [
  ["engine.js", "src/lib/games/2048/generated"],
  ["engine.d.ts", "src/lib/games/2048/generated"],
  ["engine_bg.wasm", "public/wasm/2048/v1"],
]) {
  const dest = join(root, directory, file);
  const bytes = readFileSync(join(generated, file));
  if (checking) {
    if (!bytes.equals(readFileSync(dest))) throw new Error(`Regenerate ${dest}`);
  } else {
    mkdirSync(join(root, directory), { recursive: true });
    writeFileSync(dest, bytes);
  }
  console.log(`${checking ? "Verified" : "Generated"} ${directory}/${file} (${bytes.length} bytes)`);
}
