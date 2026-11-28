import Image from "next/image";
import { useEffect, useRef } from "react";
import { site } from "@/config/site";
import styles from "./PilotNotes.module.css";

const guide = site.olympus.guide;

export default function PilotNotes({ onBack, onPlay }: { onBack: () => void; onPlay: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return (
    <section className={styles.guide} aria-label={guide.label} onKeyDown={(event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onBack();
      }
    }}>
      <div className={styles.paper} tabIndex={0} role="region" aria-label={guide.title}>
        <div className={styles.sheet}>
          <header className={styles.header}>
            <h1 ref={heading} tabIndex={-1}>{guide.title}</h1>
            <p>{guide.story}</p>
          </header>
          <ol className={styles.notes}>
            {guide.steps.map((step) => (
              <li key={step.image}>
                <div className={styles.print}>
                  <Image src={`/images/olympus-guide/${step.image}.webp`} alt={step.alt}
                    width={418} height={226} unoptimized />
                </div>
                <h2><span>{step.title}</span></h2>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <footer className={styles.footer}>
        <button type="button" className="bevel-out" onClick={onBack}>{guide.back}</button>
        <button type="button" className={`bevel-out ${styles.play}`} onClick={onPlay}>{guide.play}</button>
      </footer>
    </section>
  );
}
