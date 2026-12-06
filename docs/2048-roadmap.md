# 2048 roadmap and verification

| Milestone | Status | Acceptance |
| --- | --- | --- |
| M1 · WASM delivery | Verified locally, ready for review | A production browser route executes a pinned Rust build. The homepage, Games folder, and Olympus load zero puzzle assets. |
| M2 · Rules and replay | Pending | Native and WASM fixtures agree for the same rules version, initial seed, and ordered moves. Test four directions, consecutive merges, scoring, spawning, invalid moves, win/continue, game over, and snapshot restoration. |
| M3 · Playable portfolio route | Pending | Replace the delivery probe with the board. Add the `2048.exe` Games shortcut, scoped keyboard/swipe input, animation, restart confirmation, autosave, and personal best. |
| M4 · Release checks | Pending | Exercise short screens, reduced motion, rapid input, reloads, and Olympus regressions. Verify a Vercel preview when its database isolation is established. |

## M1 implementation

The crate under `crates/game-2048` exposes one pure integer function to both native Rust and WASM. The probe demonstrates deterministic input/output across the boundary. M2 will define the versioned RNG, move format, and replay fixtures. Invalid moves must preserve the RNG state.

The route imports the JS bindings in a client effect, then initializes them with the explicit binary URL. The generated pair ships in Git, so ordinary Next.js builds only need the existing npm dependencies. Use a new public asset version when changing the binary interface so an older client can still fetch its matching binary.

## Reproduce locally

1. Install npm dependencies with `npm ci`. For a Rust rebuild, enter `crates/game-2048` so rustup reads the local toolchain pin. Install the matching CLI with `cargo install wasm-bindgen-cli --version 0.2.105 --locked`, then run `cargo test --locked`.
2. From the repository root, run `npm run wasm:2048 -- --check` to rebuild and compare all three generated files byte for byte. To refresh them after a source change, run `npm run wasm:2048`. The script accepts `WASM_BINDGEN` for an explicit CLI executable and `CARGO_TARGET_DIR` for a fresh build directory.
3. Run `npm run build`, then `npm run start -- --hostname 127.0.0.1 --port 42048`. Open `/games/2048`. Expect **Rust returned 262145 for seed 2048.** In the browser Network panel, confirm the binary returns HTTP 200 with `application/wasm`.
4. Identify the JS binding chunk by searching built JS for `seed_probe` and `instantiateStreaming` in the same file. On fresh visits to `/`, `/games`, and `/games/olympus`, inspect requests for that chunk and the binary. Both counts should be zero. Check that `/olympus` redirects to `/games/olympus`.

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
