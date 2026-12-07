# 2048 roadmap and verification

| Milestone | Status | Acceptance |
| --- | --- | --- |
| M1 · WASM delivery | Approved at `5295e40` | A production browser route executes a pinned Rust build. The homepage, Games folder, and Olympus load zero puzzle assets. |
| M2 · Rules and replay | Approved at `3515060` | Native and production-served WASM match every frame of the three frozen replays, including a restored win and a terminal board. |
| M3 · Playable portfolio route | Deployed at `38be81a`; phone gameplay reviewed | Games shortcut, keyboard, touch, refresh, win continuation and restart with best retained were rechecked against the live M3 build. |
| M4 · Game feel, polish & hardening | Production browser acceptance verified; owner’s M4 phone check pending | Event-driven motion, gesture-activated sound, rapid input, reduced motion, save compatibility and route isolation. |

## M4 verification

After the first phone review, touch slides were extended from 92 to 175 ms. In an isolated touch-Chrome sample of the same Rust merge, 90% of tile travel took 116 ms versus 55 ms before tuning. The merge pulse peaks at 1.14× tile size on touch. The two-note merge cue lasts 75 ms on both desktop and mobile. Its notes start 20 ms apart and reach peak gain in 2 ms. These audio timings describe synthesis; device output latency depends on the browser and audio hardware.

The browser suite now seeks a real touch transition to its midpoint, checks the on-screen tile position, and measures the scheduled interval between merge tones. The rollback point for this tuning pass is `3762a88`, Vercel deployment `dpl_9m8oCXfcT1uXatzbRhVmEK2eRbg2`.

Rust supplies every slide, merge, spawn, score delta and status. The presentation layer gives tiles stable identities so a second swipe can redirect an in-flight CSS transform. Both merge sources travel before the result appears. The snapshot and best score are committed synchronously on each accepted move. The v2 binary, v1 save format and both M3 storage keys are unchanged. Sound uses short Web Audio tones and a separate mute preference.

- The browser suite compares rapid keyboard input and touch input with native Rust. It checks the rendered board, reloads during an active merge, confirms reduced-motion behavior, and exercises all five sound cues, blocked moves, mute, win, continuation, game over, invalid saves and blocked storage. A real M3 run at 23 moves and score 144 restored byte-for-byte.
- Grok identified a dropped first cue when audio activation took more than 250 ms. A 420 ms delayed-unlock test reproduced the failure on the first release. The latest cue now survives unlock, and muting, hiding the page, or restarting discards pending audio. A touch test also withholds the intermediate pointer sample and confirms the final finger position still commits exactly one move. Ordinary swipes continue to commit at the direction threshold.
- The home desktop, Games folder and Olympus guest flight loaded zero puzzle JS, puzzle CSS or WASM assets. The direct puzzle route fetched each expected asset. Native debug and release each passed 12 tests. All 1,164 native/WASM replay inputs matched. Olympus passed 100 tests with one existing skip, and all 24 leaderboard checks passed after correcting two stale test expectations for the six-icon desktop.
- On a 390 × 844 CSS pixel viewport at 2× pixel density, headless Chrome 158 on Windows sampled frame callbacks over 100 replay moves at ten inputs per second. At normal CPU speed the mean was 144.00 callbacks/s, p95 7.2 ms, maximum 7.4 ms (1,469 intervals). At 4× CPU slowdown the mean was 132.63/s, p95 13.9 ms, maximum 27.8 ms (1,353 intervals, one above 25 ms). Physical presentation and speaker response require a phone.
- To repeat, start the production build, make `playwright-core` and Chrome available to the test runner, then run `node scripts/test-2048-browser.mjs http://127.0.0.1:42048 --measure`. The optional `M3_SAVE_FILE` points to a JSON array of the two original localStorage strings (run, best). The test uses disposable browser contexts.
- On a phone, open the deployed game in the same browser used for M3. Check the resumed board and best, swipe twice before the tiles settle, and toggle Sound off and on across refreshes. Refresh immediately after a merge and try another move. Enable the system's Reduce Motion setting and repeat.
- Pre-M4 production rollback target: `dpl_8KLNWTeMDMLXZxJ1zjEhmzPB2Fgj`, source `38be81a05bc0f2a0da95dfd98993d1b0f1731cb3`. From the linked project, run `vercel rollback dpl_8KLNWTeMDMLXZxJ1zjEhmzPB2Fgj`.

## M3 playable build

Open [2048 on the local production server](http://127.0.0.1:42048/games/2048) or launch `2048.exe` from [the Games folder](http://127.0.0.1:42048/games). The board takes keyboard focus on entry. Use arrows, WASD, or a swipe. **Back to Games** returns to the folder. Restarting an active run requires confirmation.

The route creates one WASM engine from a Rust-validated save or a browser-generated 32-bit seed. Every accepted input synchronously commits the snapshot and personal best before React renders the transition. Restart reuses the instance and unmount releases it. Separate storage keys are `portfolio.2048.run.v1` and `portfolio.2048.best.v1`. A damaged run starts fresh and preserves a valid best. If storage is blocked, a notice explains that progress lasts for the visit.

### Production verification

| Check | Result |
| --- | --- |
| Entry and rapid input | Initial keyboard focus worked. A mixed sequence of rapid arrows, WASD, and repeated directions produced the exact native Rust snapshot, including RNG state. Refresh restored it. |
| End states | Played the winning move from the seed-0 fixture, refreshed the pending-win dialog, continued, and matched the next native frame. Played the terminal move from the game-over fixture, refreshed it, and started a new run. |
| Restart and storage | Cancelling preserved the whole run. Confirming generated a fresh seed and retained the best. A malformed save retained a valid best. Gameplay also worked with storage access denied from first load. |
| Mobile and sizing | Four browser-generated touch swipes matched Rust move by move. Tested 320×568, 390×844, 667×320, and 320×300 CSS pixels. The square board fit horizontally. On the short viewport, a swipe on the board moved tiles and a swipe just outside scrolled the page. A ten-digit tile and eleven-digit scores fit at 320 pixels wide. |
| Portfolio integration | Used both Games shortcuts, returned from 2048, and entered the Olympus guest flight canvas. Fresh home, Games, and Olympus visits fetched zero puzzle JS chunks or WASM. The 2048 route loaded the UI, bindings, stylesheet, and binary. |
| Build and regressions | Production Next.js build and TypeScript passed. All three native/WASM replay fixtures passed. Olympus game tests returned 100 passes and one skip. Lint retained the existing Open Graph image warning. |

The [desktop capture](2048/m3-desktop.png) and [mobile capture](2048/m3-mobile.png) show the same played run at score 660 after 83 moves. Mobile verification used Chromium touch emulation. Physical device feel and advanced merge timing remain for M4. Verification stayed local.

| Production asset | Bytes on disk | Local gzip bytes |
| --- | ---: | ---: |
| Playable route JS | 8,113 | 3,007 |
| WASM binding JS chunk | 5,321 | 1,964 |
| Game stylesheet | 6,707 | 1,989 |
| Rust WASM | 104,525 | 45,320 |
| Shortcut and title-bar icon | 395 | 233 |

These measurements exclude shared Next.js runtime, portfolio CSS, and fonts.

## Engine and replay contract

Rules v1 use a row-major array of 16 tile values. Rust consumes equal neighbours in pairs, starting at the edge toward which the player moved. A move result contains the original coordinates and value of each moving tile, the two original sources and resulting value of every merge, the single spawn, score delta, and final status. Coordinates range from 0 to 15. Moving merge participants appear in both event lists. A blocked input returns empty events and preserves the entire snapshot.

New games take an unsigned 32-bit seed. Rust draws an empty-cell index in row-major order, then draws the value (one of ten equiprobable outcomes gives a 4). It uses a full-period counter, a fixed 32-bit mixer and rejection sampling. Starting a game performs this placement twice. Replaying directions automatically acknowledges a pending win immediately before the next input. Acknowledging can reveal game over if the winning spawn exhausted all moves.

The generated TypeScript bindings expose `new Engine(seed)`, `step(Direction)`, `status`, `acknowledgeWin()`, `restart(seed)`, `snapshot()`, `Engine.restore(json)`, and `free()`. Use `JSON.stringify(engine.snapshot())` for persistence. The adapter exposes detached records and leaves all rules in native-testable Rust.

Snapshot v1 stores its format and rules versions, seed, RNG state, board, accepted move count, score, and win acknowledgement. Restore checks types, size, board shape, powers of two, tile mass, score, initial seed state, and win consistency. Score validation uses the fact that every merge raises the sum of `tile × (log2(tile) − 1)` by the merged value, while each spawned four contributes four unearned points. Tile/move/score overflow aborts the move before any mutation. Valid board mass bounds score and move count within JavaScript's exact integer range.

Snapshots support local recovery. A future score validator must replay the seed and inputs under the recorded rules version to establish provenance.

## M2 verification

| Fixture | Seed | Attempted inputs | Accepted moves | Restore after input | Final score |
| --- | ---: | ---: | ---: | ---: | ---: |
| Delivery | 2048 | 4 | 4 | 2 | 8 |
| Blocked moves and game over | 4294967295 | 207 | 173 | 27 | 1,712 |
| Reach 2048 and continue | 0 | 953 | 953 | 948 (win pending) | 20,232 |

The [fixtures](../crates/game-2048/fixtures/replay-v1.json) freeze inputs, final snapshots, and SHA-256 digests of complete native traces. The production-server check compared all 1,164 WASM move results and snapshots with native frames after restoring mid-run in each fixture. A browser run against the same served binary reproduced all three trace digests.

All 12 Rust tests passed in debug and release builds. Randomized checks cover 128 seeded runs, reconstruct each pre-spawn board from animation events, and verify mass, scoring, valid tile values, and unique merge sources. Spawn tests sampled 20,000 initial tiles over 10,000 seeds. The production build, TypeScript, and native Clippy passed. ESLint reported one existing Open Graph image warning.

| Artifact (bytes before compression) | M1 | M2 |
| --- | ---: | ---: |
| WASM binary | 912 | 104,525 |
| Generated JavaScript | 3,247 | 11,930 |
| Production binding chunk | 1,409 | 4,945 |
| TypeScript declarations | 1,229 | 2,705 |

The M2 binary includes the rules and JSON snapshot codec. A local gzip measurement was 45,320 bytes. A clean target-directory rebuild reproduced all three generated files. WASM SHA-256 was `be8bd25bab051993e071c043e114da250db99ac8c11c254883944a23f88cf707`. Direct visits to the homepage, Games folder, and Olympus fetched zero puzzle assets. The route fetched its binding chunk and the v2 binary. The v1 asset remains available for M1 clients. Vercel preview stays deferred pending evidence of Neon isolation.

## M1 implementation at the checkpoint

The crate under `crates/game-2048` exposes one pure integer function to both native Rust and WASM. The probe demonstrates deterministic input/output across the boundary. M2 will define the versioned RNG, move format, and replay fixtures. Invalid moves must preserve the RNG state.

The route imports the JS bindings in a client effect, then initializes them with the explicit binary URL. The generated pair ships in Git, so ordinary Next.js builds only need the existing npm dependencies. Use a new public asset version when changing the binary interface so an older client can still fetch its matching binary.

## Reproduce locally

1. Install npm dependencies with `npm ci`. For a Rust rebuild, enter `crates/game-2048` so rustup reads the local toolchain pin. Install the matching CLI with `cargo install wasm-bindgen-cli --version 0.2.105 --locked`, then run `cargo test --locked --all-targets`. Repeat with `--release` for optimized arithmetic checks.
2. From the repository root, run `npm run wasm:2048 -- --check` to rebuild and compare all three generated files byte for byte. To refresh them after a source change, run `npm run wasm:2048`. The script accepts `WASM_BINDGEN` for an explicit CLI executable and `CARGO_TARGET_DIR` for a fresh build directory.
3. Run `npm run build`, then `npm run start -- --hostname 127.0.0.1 --port 42048`. Open `/games/2048` and move immediately or resume the saved run. In another shell run `npm run test:2048:replay`. This fetches the binary over HTTP, checks its MIME type, and compares events and snapshots against the native runner and frozen fixtures.
4. Identify the JS binding chunk by searching built JS for `engine_acknowledgeWin`. On fresh visits to `/`, `/games`, and `/games/olympus`, inspect requests for that chunk and the binary. Both counts should be zero.

## M1 evidence

Verified on Windows x64 using rustc and Cargo **1.97.1**, target `wasm32-unknown-unknown`, wasm-bindgen crate and CLI **0.2.105**, Node **20.17.0**, npm **10.8.2**, and Next.js **16.2.9** with Turbopack.

| Artifact | Bytes on disk |
| --- | ---: |
| `public/wasm/2048/v1/engine_bg.wasm` | 912 |
| `src/lib/games/2048/generated/engine.js` | 3,247 |
| `src/lib/games/2048/generated/engine.d.ts` (build-time types) | 1,229 |
| Production JS chunk containing the bindings, before HTTP compression | 1,409 |

- Two builds using separate Cargo target directories produced identical artifacts. Binary SHA-256 was `02e05c10657cf865a00d793ef0952717bbf5e9b6f3e5bd4e04db71500715eb51`.
- All three seed vectors passed natively and against the served binary. The production browser rendered the expected result on direct navigation and on return to the route. The binary and binding chunk appeared only on the proof route. The legacy Olympus URL returned HTTP 308.
- Production build and TypeScript checks passed. Lint passed with one existing image warning in `src/app/opengraph-image.tsx`. Olympus game tests returned 100 passes and one skip.
- The existing in-memory Olympus leaderboard suite failed on the unmodified starting branch at `scripts/leaderboard-test.mjs:100`. The haul-cap assertion expected 37,000 and received 36,850.
- Verification stopped at the local production server. Vercel runs `npm run db:migrate` before building, and this checkout provided no evidence that preview credentials target a separate Neon branch. No deployment or remote migration ran.
