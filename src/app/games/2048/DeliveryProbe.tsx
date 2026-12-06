"use client";

import { useEffect, useState } from "react";

export default function DeliveryProbe() {
  const [status, setStatus] = useState("Loading WebAssembly…");

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const { default: init, seed_probe } = await import("@/lib/games/2048/generated/engine");
        await init({ module_or_path: "/wasm/2048/v1/engine_bg.wasm" });
        const result = seed_probe(2048);
        if (result !== 262145) throw new Error("Unexpected seed probe result");
        if (active) setStatus(`Rust returned ${result} for seed 2048.`);
      } catch {
        if (active) setStatus("The WebAssembly check failed. Reload to try again.");
      }
    }
    void run();
    return () => { active = false; };
  }, []);

  return <p role="status">{status}</p>;
}
