import { useEffect, useRef, useState } from "react";
import { buddy } from "@/config/buddy";
import Chat, { type ChatProps } from "./Chat";
import { createStage, type Stage } from "./stage";
import styles from "./Buddy.module.css";

type Props = Omit<ChatProps, "handOut"> & {
  talking: boolean;
  phone: boolean;
  /** A window covers the whole desktop, so nobody can see him. */
  hidden: boolean;
  /** The window in which the visitor has just opened something. A new object every time. */
  opened: { window: string } | null;
  onTalk: () => void;
};

/** Buddy on the taskbar, his cat on the wallpaper, and the chat. Screen readers only meet the button and the chat. */
export default function Buddy({ talking, phone, hidden, opened, onTalk, onClose, ...chat }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const actor = useRef<HTMLButtonElement>(null);
  const stage = useRef<Stage>(null);
  const [handOut, setHandOut] = useState(false);

  useEffect(() => {
    const made = createStage(root.current!, setHandOut);
    stage.current = made;
    return () => made.stop();
  }, []);
  useEffect(() => stage.current!.setPhone(phone), [phone]);
  useEffect(() => { if (hidden) stage.current!.pause(); else stage.current!.play(); }, [hidden]);
  useEffect(() => { if (opened) stage.current!.opened(opened.window); }, [opened]);
  // His mouth moves with every new line. When the chat opens, `talk` comes last and gives him his hello.
  useEffect(() => stage.current!.pair.answer(), [chat.step, chat.disturbed]);
  useEffect(() => stage.current!.pair.talk(talking), [talking]);

  const hover = (on: boolean) => stage.current?.pair.hover(on);
  function close() {
    actor.current!.focus({ preventScroll: true });
    onClose();
  }

  return (
    <div ref={root} className={styles.pair} data-talking={talking || undefined}>
      <canvas data-part="back" className={styles.layer} aria-hidden="true" />
      <canvas data-part="oyen" className={`${styles.layer} ${styles.oyen}`} aria-hidden="true" />
      <canvas data-part="front" className={styles.layer} aria-hidden="true" />
      <canvas data-part="paw" className={`${styles.layer} ${styles.paw}`} aria-hidden="true" />
      <div
        className={styles.stand}
        // The icons need a double-click, so people try that here too. The second click would press whatever comes next.
        onClickCapture={(e) => { if (e.detail > 1) { e.preventDefault(); e.stopPropagation(); } }}
        onKeyDown={(e) => {
          // Escape in here shouldn't also close a window underneath. One that hides the chat comes first.
          if (e.key !== "Escape" || !talking || hidden) return;
          e.stopPropagation();
          close();
        }}
      >
        <button
          ref={actor}
          type="button"
          data-part="actor"
          data-buddy
          className={styles.actor}
          title="buddy.exe"
          aria-expanded={talking}
          onPointerEnter={(e) => { if (e.pointerType !== "touch") hover(true); }}
          onPointerLeave={(e) => { if (e.pointerType !== "touch") hover(false); }}
          onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) hover(true); }}
          onBlur={() => hover(false)}
          onClick={talking ? onClose : onTalk}
        >
          <span data-part="word" className={`${styles.word} ${styles.his}`} lang="ms" aria-hidden="true" hidden>{buddy.word}</span>
        </button>
        {talking && <Chat {...chat} handOut={handOut} onClose={close} />}
      </div>
      <div data-part="meow" className={`${styles.word} ${styles.meow}`} lang="ms" aria-hidden="true" />
      <div data-part="dot" className={styles.dot} hidden />
    </div>
  );
}
