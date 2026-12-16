import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { buddy, buddyWhatsApp, type Enquiry } from "@/config/buddy";
import { projects } from "@/config/site";
import { TASKBAR_HEIGHT } from "../Taskbar";
import type { Appearance } from "./useBuddy";
import MarbleBuddy from "./MarbleBuddy";
import styles from "./Buddy.module.css";

type Step = "hello" | "website" | Enquiry | keyof typeof buddy.goodbye;
type Props = {
  appearance: Appearance;
  onLand: () => void;
  onWake: () => void;
  onRest: (preference?: "idle" | "away") => void;
  onWork: () => void;
};

/** Inside the wallpaper so the light stays behind any open windows. */
export function Summon() {
  return (
    <>
      <span className={styles.eye} />
      <span className={styles.portal} data-buddy-portal />
    </>
  );
}

type ConversationProps = Pick<Props, "onRest" | "onWork"> & {
  automatic: boolean;
  calls: number;
};

function Conversation({ automatic, calls, onRest, onWork }: ConversationProps) {
  const [step, setStep] = useState<Step>("hello");
  const panel = useRef<HTMLDivElement>(null);
  const interacted = useRef(false);
  const goodbye = step === "browse" || step === "later";

  useLayoutEffect(() => {
    const el = panel.current!;
    el.scrollTop = 0;
    // An unsolicited greeting must never move focus away from the desktop.
    if (interacted.current || !automatic) {
      el.querySelector<HTMLElement>(goodbye ? "p" : "[data-answers] > *")?.focus({ preventScroll: true });
    }
  }, [step, automatic, goodbye]);

  useEffect(() => {
    if (!goodbye) return;
    const timer = window.setTimeout(() => onRest(), 6000);
    return () => window.clearTimeout(timer);
  }, [goodbye, onRest]);

  const reply = step === "hello" || step === "website" || goodbye ? null : buddy.replies[step];
  const example = reply && "example" in reply ? reply.example : null;
  const exampleUrl = example && projects.find((p) => p.slug === example.slug)?.liveUrl;
  const hello = automatic ? buddy.greeting : buddy.called[calls % buddy.called.length];
  const line = step === "hello" ? hello
    : step === "website" ? buddy.website
    : goodbye ? buddy.goodbye[step] : buddy.replies[step].line;
  const back = buddy.topics.some(([, topic]) => topic === step) ? "website" : "hello";

  return (
    <div className={styles.balloon} lang="ms" role="region" aria-label="buddy.exe">
      <div ref={panel} className={`${styles.panel} win-scroll`}>
        <div className={styles.header}>
          <span className={styles.star} aria-hidden="true" />
          buddy.exe
          <button
            type="button" className={styles.close} aria-label="Tutup Buddy"
            title="Tutup Buddy" onClick={() => onRest("away")}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="m2 2 8 8M2 10l8-8" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
        </div>
        <p tabIndex={-1} aria-live="polite" aria-atomic="true">
          {line}
          {(step === "hello" || step === "business") && (
            <span className={styles.studio}>
              {buddy.studio.invite}{" "}
              <a href={`https://${buddy.studio.domain}`} target="_blank" rel="noopener noreferrer">
                {buddy.studio.domain}
              </a>.
            </span>
          )}
        </p>
        {!goodbye && (
          <div
            key={step} className={styles.answers} data-answers
            onClickCapture={() => { interacted.current = true; }}
          >
            {step === "hello" || step === "website" ? (
              (step === "hello" ? buddy.choices : buddy.topics).map(([label, next]) => (
                <button key={next} type="button" onClick={() => setStep(next)}>{label}</button>
              ))
            ) : (
              <>
                <a href={buddyWhatsApp(step)} target="_blank" rel="noopener noreferrer">{buddy.whatsapp}</a>
                {exampleUrl && example ? (
                  <a href={exampleUrl} target="_blank" rel="noopener noreferrer">{example.label}</a>
                ) : (
                  <button type="button" onClick={() => { onRest(); onWork(); }}>{buddy.work}</button>
                )}
                <button type="button" onClick={() => setStep("later")}>{buddy.later}</button>
              </>
            )}
            {step !== "hello" && (
              <button className={styles.back} type="button" onClick={() => setStep(back)}>Kembali</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Buddy({ appearance, onWake, onLand, onRest, onWork }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const actor = useRef<HTMLButtonElement>(null);
  const [calls, setCalls] = useState(0);
  const arriving = appearance === "summoning" || appearance === "called";
  const open = appearance !== "idle";
  const talking = open && !arriving;

  useLayoutEffect(() => {
    if (!arriving) return;
    const portal = document.querySelector("[data-buddy-portal]")!.getBoundingClientRect();
    const end = actor.current!.getBoundingClientRect();
    const style = root.current!.style;
    style.setProperty("--jump-x", `${portal.x + portal.width / 2 - end.x - end.width / 2}px`);
    style.setProperty("--jump-y", `${portal.y + portal.height / 2 - end.y - end.height / 2}px`);
    // No jump animation in reduced-motion mode. A cancelled jump (e.g.
    // changing the motion preference) should still reveal the conversation.
    const jump = actor.current!.firstElementChild!.getAnimations?.()[0];
    let cancelled = false;
    const finish = () => { if (!cancelled) onLand(); };
    (jump?.finished ?? Promise.resolve()).then(finish, finish);
    return () => { cancelled = true; };
  }, [arriving, onLand]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent | FocusEvent) {
      if (!root.current?.contains(event.target as Node)) onRest();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector(".start-menu")) return;
      event.stopPropagation();
      if (root.current?.contains(document.activeElement)) actor.current?.focus();
      onRest();
    }
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open, onRest]);

  return (
    <div
      ref={root}
      className={styles.buddy}
      style={{ bottom: `calc(${TASKBAR_HEIGHT}px + env(safe-area-inset-bottom))` }}
      data-state={open ? "open" : "idle"}
    >
      <button
        type="button"
        ref={actor}
        className={styles.actor}
        aria-label="buddy.exe"
        title="buddy.exe"
        aria-expanded={talking}
        onClick={() => {
          if (open) return onRest();
          setCalls((n) => n + 1);
          onWake();
        }}
      >
        <span className={arriving ? styles.jump : undefined}>
          <MarbleBuddy smiling={open} />
        </span>
      </button>
      {talking && (
        <Conversation automatic={appearance === "greeting"} calls={calls} onRest={onRest} onWork={onWork} />
      )}
    </div>
  );
}
