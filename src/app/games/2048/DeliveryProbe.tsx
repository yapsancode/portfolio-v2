"use client";

import { useEffect, useState } from "react";

export default function DeliveryProbe() {
  const [status, setStatus] = useState("Loading WebAssembly…");

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const { default: init, Engine, Direction } = await import("@/lib/games/2048/generated/engine");
        await init({ module_or_path: "/wasm/2048/v2/engine_bg.wasm" });
        const game = new Engine(2048);
        try {
          for (const direction of [Direction.Left, Direction.Up, Direction.Right, Direction.Down]) {
            game.step(direction);
          }
          const { moves, score } = game.snapshot();
          if (active) setStatus(`Seed 2048 · ${moves} moves · score ${score}`);
        } finally {
          game.free();
        }
      } catch {
        if (active) setStatus("The WebAssembly check failed. Reload to try again.");
      }
    }
    void run();
    return () => { active = false; };
  }, []);

  return <p role="status">{status}</p>;
}
