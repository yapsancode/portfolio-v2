import Image from "next/image";
import { useEffect, useRef } from "react";
import { site } from "@/config/site";
import type { Flight } from "@/lib/games/olympus/arcade";
import styles from "./PilotNotes.module.css";

const guide = site.olympus.guide;

export default function PilotNotes({ onBack, onPlay, onLearn, season }: {
  onBack: () => void; onPlay: () => void; onLearn: () => void; season: Flight["season"];
}) {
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
          <div className={styles.memo}>
            <p><strong>Flight log.</strong> You get three lives in Endless. Chain five hits for double points and twelve for triple.
              When you’re done, pause and choose End flight &amp; save to keep your haul.</p>
            <p><strong>{season.name} season · {season.months}.</strong> Watch for a rare guardian after your first win.
              {" "}{season.hint} Defeat it for bonus marble and a new ship skin.</p>
            <p><strong>Leaderboard.</strong> Pick a pilot name from the Guest menu before you fly. Guests can share a challenge link, too.</p>
          </div>
        </div>
      </div>
      <footer className={styles.footer}>
        <button type="button" className="bevel-out" onClick={onBack}>{guide.back}</button>
        <button type="button" className="bevel-out" onClick={onLearn}>Flight School</button>
        <button type="button" className={`bevel-out ${styles.play}`} onClick={onPlay}>{guide.play}</button>
      </footer>
    </section>
  );
}
