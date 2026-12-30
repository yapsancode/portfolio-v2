import { useLayoutEffect, useRef, useState } from "react";
import { buddy, buddyWhatsApp } from "@/config/buddy";
import { projects } from "@/config/site";
import type { Step } from "./useBuddy";
import styles from "./Chat.module.css";

export type ChatProps = {
  /** His right hand is away with Oyen. */
  handOut: boolean;
  /** How often the chat has been opened. */
  calls: number;
  step: Step;
  setStep: (next: Step) => void;
  /** Somebody knocked on the big statue. */
  disturbed: boolean;
  onResume: () => void;
  onClose: () => void;
  onWork: () => void;
};

export default function Chat({ handOut, calls, step, setStep, disturbed, onResume, onClose, onWork }: ChatProps) {
  const panel = useRef<HTMLDivElement>(null);
  // He says hello once. It stays the same while the chat is open.
  const [hello] = useState(handOut ? buddy.handOut : buddy.hello[(calls - 1) % buddy.hello.length]);
  const goodbye = !disturbed && (step === "browse" || step === "later");

  useLayoutEffect(() => {
    const el = panel.current!;
    el.scrollTop = 0;
    el.querySelector<HTMLElement>(goodbye ? "p" : "[data-answers] > *")!.focus({ preventScroll: true });
  }, [step, disturbed, goodbye]);

  const reply = step in buddy.replies ? buddy.replies[step as keyof typeof buddy.replies] : null;
  const example = reply && "example" in reply ? reply.example : null;
  const exampleUrl = example && projects.find((p) => p.slug === example.slug)?.liveUrl;
  const line = disturbed ? buddy.disturbed
    : step === "hello" ? hello
    : step === "website" ? buddy.website
    : step === "browse" || step === "later" ? buddy.goodbye[step] : buddy.replies[step].line;
  const back = buddy.topics.some(([, topic]) => topic === step) ? "website" : "hello";

  return (
    <section className={styles.chat} data-buddy-chat lang="ms" aria-label="buddy.exe">
      <div ref={panel} className={`${styles.panel} win-scroll`}>
        <p tabIndex={-1} aria-live="polite" aria-atomic="true">
          {line}
          {!disturbed && (step === "hello" || step === "business") && (
            <span className={styles.studio}>
              {buddy.studio.invite}{" "}
              <a href={`https://${buddy.studio.domain}`} target="_blank" rel="noopener noreferrer">
                {buddy.studio.domain}
              </a>.
            </span>
          )}
        </p>
        <button type="button" className={styles.shut} aria-label="Tutup" onClick={onClose}>x</button>
        <div key={disturbed ? "disturbed" : step} className={styles.answers} data-answers>
          {disturbed ? (
            <button type="button" className={styles.wide} onClick={onResume}>Kembali</button>
          ) : (
            <>
              {(step === "hello" ? buddy.choices : step === "website" ? buddy.topics : []).map(([label, next]) => (
                <button key={next} type="button" onClick={() => setStep(next)}>{label}</button>
              ))}
              {reply && (
                <>
                  <a className={styles.wide} href={buddyWhatsApp(step as keyof typeof buddy.replies)} target="_blank" rel="noopener noreferrer">
                    {buddy.whatsapp}
                    <small>{buddy.whoAnswers}</small>
                  </a>
                  {exampleUrl && example ? (
                    <a className={styles.wide} href={exampleUrl} target="_blank" rel="noopener noreferrer">{example.label}</a>
                  ) : (
                    <button type="button" className={styles.wide} onClick={onWork}>{buddy.work}</button>
                  )}
                  <button type="button" onClick={() => setStep("later")}>{buddy.later}</button>
                </>
              )}
              {step !== "hello" && (
                <button type="button" className={goodbye ? styles.wide : undefined} onClick={() => setStep(back)}>Kembali</button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
