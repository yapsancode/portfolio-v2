import { useLayoutEffect, useRef, useState } from "react";
import { buddy, buddyWhatsApp } from "@/config/buddy";
import { projects } from "@/config/site";
import { TASKBAR_HEIGHT } from "../Taskbar";
import type { Appearance, Step } from "./useBuddy";
import type { Hand } from "../oyen/roam";
import MarbleBuddy from "./MarbleBuddy";
import styles from "./Buddy.module.css";

type Dialogue = {
  step: Step;
  setStep: (next: Step) => void;
  disturbed: boolean;
  onReturn: () => void;
  onClose: () => void;
  onWork: () => void;
};

type Props = Dialogue & {
  appearance: Appearance;
  /** Oyen is beside him, so his hand is on the cat. */
  hand: Hand | null;
  onLand: () => void;
  onWake: () => void;
};

type ConversationProps = Dialogue & {
  automatic: boolean;
  calls: number;
};

function Conversation({ automatic, calls, step, setStep, disturbed, onReturn, onClose, onWork }: ConversationProps) {
  const panel = useRef<HTMLDivElement>(null);
  const interacted = useRef(false);
  const goodbye = step === "browse" || step === "later";

  useLayoutEffect(() => {
    const el = panel.current!;
    el.scrollTop = 0;
    // An unsolicited greeting must never move focus away from the desktop.
    if (interacted.current || !automatic || disturbed) {
      el.querySelector<HTMLElement>(goodbye && !disturbed ? "p" : "[data-answers] > *")?.focus({ preventScroll: true });
    }
  }, [step, automatic, goodbye, disturbed]);

  const reply = step === "hello" || step === "website" || goodbye ? null : buddy.replies[step];
  const example = reply && "example" in reply ? reply.example : null;
  const exampleUrl = example && projects.find((p) => p.slug === example.slug)?.liveUrl;
  const hello = automatic ? buddy.greeting : buddy.called[calls % buddy.called.length];
  const line = step === "hello" ? hello
    : step === "website" ? buddy.website
    : goodbye ? buddy.goodbye[step] : buddy.replies[step].line;
  const back = buddy.topics.some(([, topic]) => topic === step) ? "website" : "hello";

  return (
    <div className={styles.balloon} data-buddy-balloon lang="ms" role="region" aria-label="buddy.exe">
      <div ref={panel} className={`${styles.panel} win-scroll`}>
        <div className={styles.header}>
          <span className={styles.star} aria-hidden="true" />
          buddy.exe
          <button
            type="button" className={styles.close} aria-label="Tutup Buddy"
            title="Tutup Buddy" onClick={onClose}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="m2 2 8 8M2 10l8-8" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
        </div>
        <p tabIndex={-1} aria-live="polite" aria-atomic="true">
          {disturbed ? buddy.disturbed : line}
          {!disturbed && (step === "hello" || step === "business") && (
            <span className={styles.studio}>
              {buddy.studio.invite}{" "}
              <a href={`https://${buddy.studio.domain}`} target="_blank" rel="noopener noreferrer">
                {buddy.studio.domain}
              </a>.
            </span>
          )}
        </p>
        <div
          key={disturbed ? "disturbed" : step} className={styles.answers} data-answers
          onClickCapture={() => { interacted.current = true; }}
        >
          {disturbed ? (
            <button className={styles.back} type="button" onClick={onReturn}>Kembali</button>
          ) : step === "hello" || step === "website" ? (
            (step === "hello" ? buddy.choices : buddy.topics).map(([label, next]) => (
              <button key={next} type="button" onClick={() => setStep(next)}>{label}</button>
            ))
          ) : !goodbye && (
            <>
              <a href={buddyWhatsApp(step)} target="_blank" rel="noopener noreferrer">{buddy.whatsapp}</a>
              {exampleUrl && example ? (
                <a href={exampleUrl} target="_blank" rel="noopener noreferrer">{example.label}</a>
              ) : (
                <button type="button" onClick={onWork}>{buddy.work}</button>
              )}
              <button type="button" onClick={() => setStep("later")}>{buddy.later}</button>
            </>
          )}
          {!disturbed && step !== "hello" && (
            <button className={styles.back} type="button" onClick={() => setStep(back)}>Kembali</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Buddy({ appearance, hand, onWake, onLand, ...dialogue }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const actor = useRef<HTMLButtonElement>(null);
  const [calls, setCalls] = useState(0);
  const arriving = appearance === "summoning" || appearance === "called";
  const open = appearance !== "idle";
  const talking = open && !arriving;
  const mood = !talking ? "rest" : dialogue.disturbed ? "worried"
    : dialogue.step === "price" ? "curious" : dialogue.step === "later" ? "deadpan" : "happy";

  useLayoutEffect(() => {
    if (!arriving) return;
    const origin = document.querySelector("[data-buddy-origin]")!;
    const button = actor.current!;
    const style = root.current!.style;
    function position() {
      const start = origin.getBoundingClientRect();
      const end = button.getBoundingClientRect();
      style.setProperty("--jump-x", `${start.x + start.width / 2 - end.x - end.width / 2}px`);
      style.setProperty("--jump-y", `${start.y + start.height / 2 - end.y - end.height / 2}px`);
    }
    position();
    window.addEventListener("resize", position);
    // No jump animation in reduced-motion mode. A cancelled jump (e.g.
    // changing the motion preference) should still reveal the conversation.
    const jump = button.firstElementChild!.getAnimations?.()[0];
    let cancelled = false;
    const finish = () => { if (!cancelled) onLand(); };
    (jump?.finished ?? Promise.resolve()).then(finish, finish);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", position);
    };
  }, [arriving, onLand]);

  return (
    <div
      ref={root}
      className={styles.buddy}
      style={{ bottom: `calc(${TASKBAR_HEIGHT}px + env(safe-area-inset-bottom))` }}
      data-state={open ? "open" : "idle"}
      data-mood={mood}
      data-hand={(!arriving && hand) || undefined}
      onKeyDown={(event) => {
        // Escape inside Buddy shouldn't close a desktop window underneath it.
        if (event.key === "Escape") event.stopPropagation();
      }}
    >
      <button
        type="button"
        ref={actor}
        className={styles.actor}
        data-buddy
        aria-label="buddy.exe"
        title="buddy.exe"
        aria-expanded={talking}
        disabled={arriving}
        onClick={() => {
          if (arriving || dialogue.disturbed) return;
          setCalls((n) => n + 1);
          onWake();
        }}
      >
        <span className={arriving ? styles.jump : undefined}>
          <span className={arriving ? styles.flight : undefined}>
            {arriving && (
              <svg className={styles.chip} viewBox="0 0 26 28" aria-hidden="true">
                <path fill="#a7a8c6" d="M1 9L12 1 24 5 22 19 14 27 4 22Z" />
                <path fill="#fffdf3" d="M1 9L12 1 24 5 15 11Z" />
                <path fill="#e0e5f5" d="M1 9L15 11 14 27 4 22Z" />
                <path fill="#727593" d="M15 11L24 5 22 19Z" />
                <path stroke="#ffc153" strokeWidth="2" fill="none" d="M2 14L9 11 11 14 17 13 23 15" />
              </svg>
            )}
            <MarbleBuddy mood={hand === "stroke" && mood === "rest" ? "happy" : mood} />
          </span>
        </span>
      </button>
      {talking && (
        <Conversation automatic={appearance === "greeting"} calls={calls} {...dialogue} />
      )}
    </div>
  );
}
