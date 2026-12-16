import { useCallback, useEffect, useState } from "react";
import { watchVisitor } from "./visitor";

const KEY = "isyraf98:buddy";
type Rest = "idle" | "away";
export type Appearance = "summoning" | "called" | "greeting" | "chat" | "idle";

function preference() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "idle" || saved === "away") return saved;
  } catch {
    // A first visit works without storage too.
  }
}

function remember(preference: Rest) {
  try {
    localStorage.setItem(KEY, preference);
  } catch {
    // Private browsing can disable storage. Keep the choice for this visit.
  }
}

export function useBuddy(enabled: boolean, defer: boolean) {
  const [mode, setMode] = useState<Appearance | "waiting" | "ready" | "away">("waiting");

  useEffect(() => {
    if (!enabled || mode !== "waiting") return;
    const saved = preference();
    if (saved) {
      const frame = requestAnimationFrame(() => setMode(saved));
      return () => cancelAnimationFrame(frame);
    }
    return watchVisitor(() => setMode("ready"));
  }, [enabled, mode]);

  // Wait for a phone window to close or an enquiry to finish. Let the
  // current interaction finish before starting the entrance.
  useEffect(() => {
    if (mode !== "ready" || !enabled || defer) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.hidden || document.querySelector(".start-menu")) return;
        // The visitor might already have met Buddy in another tab.
        const saved = preference();
        if (!saved) remember("idle");
        setMode(saved ?? "summoning");
      }, 650);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("click", schedule, true);
    document.addEventListener("keydown", schedule, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("click", schedule, true);
      document.removeEventListener("keydown", schedule, true);
    };
  }, [mode, enabled, defer]);

  function summon() {
    remember("idle");
    setMode("called");
  }

  const land = useCallback(() => {
    setMode((current) => {
      if (current === "summoning") return "greeting";
      if (current === "called") return "chat";
      return current;
    });
  }, []);

  const rest = useCallback((preference: Rest = "idle") => {
    remember(preference);
    setMode(preference);
  }, []);

  const appearance = !enabled || mode === "waiting" || mode === "ready" || mode === "away" ||
    (mode === "idle" && defer) ? null : mode;
  const arriving = appearance === "summoning" || appearance === "called";
  return { appearance, arriving, summon, land, wake: () => setMode("chat"), rest };
}
