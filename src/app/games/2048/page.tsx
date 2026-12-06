import type { Metadata } from "next";
import DeliveryProbe from "./DeliveryProbe";

export const metadata: Metadata = {
  title: "2048",
  description: "2048 WebAssembly delivery preview.",
  alternates: { canonical: "/games/2048" },
};

export default function PuzzlePage() {
  return (
    <main className="grid h-dvh overflow-auto bg-black p-4 font-content">
      <section className="win-window bevel-out m-auto w-full max-w-sm">
        <h1 className="win-titlebar">2048.exe</h1>
        <div className="space-y-3 p-3 text-sm">
          <h2 className="font-pixel text-xl">WebAssembly delivery check</h2>
          <DeliveryProbe />
          <a className="inline-block text-win-navy underline" href="/games">Back to Games</a>
        </div>
      </section>
    </main>
  );
}
