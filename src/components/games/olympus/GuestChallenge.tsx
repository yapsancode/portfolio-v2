"use client";

import { useState } from "react";
import type { Flight } from "@/lib/games/olympus/arcade";
import type { RunStats } from "@/lib/games/olympus/profile";
import { guestInvitation } from "@/lib/games/olympus/sharing";
import styles from "./FlightPanels.module.css";

export default function GuestChallenge({ result, flight }: { result: RunStats; flight: Flight }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const [sharing, setSharing] = useState(false);
  const supportsShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const label = result.score ? "guest challenge" : "result";

  async function send(native: boolean) {
    const { text, path } = guestInvitation(result, flight);
    const url = new URL(path, location.origin).href;
    const message = `${text}\n${url}`;
    setManual("");
    setCopied(false);
    try {
      if (native) {
        setSharing(true);
        await navigator.share({ title: "Olympus · Guest flight", text, url });
      } else {
        await navigator.clipboard.writeText(message);
        setCopied(true);
      }
    } catch (error) {
      if (native && error instanceof Error && error.name === "AbortError") return;
      setManual(message);
    } finally {
      setSharing(false);
    }
  }

  return <>
    {supportsShare && <button type="button" className={styles.link} onClick={() => send(true)} disabled={sharing}>
      {sharing ? "Sharing…" : "Share result"}
    </button>}
    <button type="button" className={styles.link} onClick={() => send(false)} aria-live="polite">
      {copied ? "Copied!" : `Copy ${label}`}
    </button>
    {manual && <textarea aria-label="Copy your guest result" className="olympus-share-copy" value={manual}
      readOnly autoFocus onFocus={event => event.target.select()} />}
  </>;
}
