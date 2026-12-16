import { useCallback, useEffect, useState } from "react";
import type { buddy, Enquiry } from "@/config/buddy";
import { watchVisitor } from "./visitor";

const KEY = "isyraf98:buddy";
type Rest = "idle" | "away";
export type Appearance = "summoning" | "called" | "greeting" | "chat" | "idle";
export type Step = "hello" | "website" | Enquiry | keyof typeof buddy.goodbye;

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
  // Games temporarily unmount the sprite. Keep the visitor's place on the desktop.
  const [step, setStep] = useState<Step>("hello");
  const [disturbed, setDisturbed] = useState(false);

  useEffect(() => {
    if (!enabled || mode !== "waiting") return;
    const saved = preference();
    if (saved) {
      const frame = requestAnimationFrame(() => setMode(saved));
      return () => cancelAnimationFrame(frame);
    }
    return watchVisitor(() => setMode("ready"));
  }, [enabled, mode]);

  // Wait for a phone window, the Start menu or an enquiry to finish.
  useEffect(() => {
    if (mode !== "ready" || !enabled || defer) return;
    let frame: number;
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.hidden || document.querySelector(".start-menu")) return;
        // The visitor might already have met Buddy in another tab.
        const saved = preference();
        if (!saved) remember("idle");
        setMode(saved ?? "summoning");
      });
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("click", schedule, true);
    document.addEventListener("keydown", schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("click", schedule, true);
      document.removeEventListener("keydown", schedule, true);
    };
  }, [mode, enabled, defer]);

  function summon() {
    if (mode === "greeting" || mode === "chat") return;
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

  function close() {
    remember("away");
    setMode("away");
    setDisturbed(false);
    setStep("hello");
  }

  function disturb() {
    // Keep the seven-second entrance intact, even if someone finds the
    // secret before the chip lands. An idle Buddy can answer immediately.
    setDisturbed(true);
    if (mode === "idle") setMode("chat");
  }

  function wake() {
    if (step === "later" || step === "browse") setStep("hello");
    setMode("chat");
  }

  const appearance = !enabled || mode === "waiting" || mode === "ready" || mode === "away" ||
    (mode === "idle" && defer) ? null : mode;
  const arriving = appearance === "summoning" || appearance === "called";
  return {
    appearance, arriving, summon, land, wake, close, step, setStep,
    disturb: enabled && !defer && mode !== "away" ? disturb : undefined,
    disturbed, resume: () => setDisturbed(false),
  };
}
