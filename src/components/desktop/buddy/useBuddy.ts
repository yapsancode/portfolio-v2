import { useCallback, useState } from "react";
import type { buddy, Enquiry } from "@/config/buddy";

export type Step = "hello" | "website" | Enquiry | keyof typeof buddy.goodbye;

/** The chat with Buddy. It never opens by itself: the visitor presses him, his note or buddy.exe. */
export function useBuddy() {
  const [talking, setTalking] = useState(false);
  const [step, setStep] = useState<Step>("hello");
  // Somebody knocked on the big statue.
  const [disturbed, setDisturbed] = useState(false);
  // How often the chat was opened, so he doesn't always start with the same words.
  const [calls, setCalls] = useState(0);

  function open() {
    if (talking) return;
    setTalking(true);
    setCalls((n) => n + 1);
    setStep("hello");
    setDisturbed(false);
  }

  const close = useCallback(() => setTalking(false), []);

  return {
    talking, open, close, calls, step, setStep,
    disturbed, disturb: () => { open(); setDisturbed(true); }, resume: () => setDisturbed(false),
  };
}
