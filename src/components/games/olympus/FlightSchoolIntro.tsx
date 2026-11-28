import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import styles from "./FlightSchoolIntro.module.css";

const lessons = [
  {
    title: "Turn your ship",
    keyboard: "Press A or D, or use the left and right arrows to turn.",
    touch: "Drag the joystick left or right. Your ship faces the way you steer.",
  },
  {
    title: "Fly forward",
    keyboard: "Hold W or the up arrow to thrust in the direction you’re facing.",
    touch: "Push the joystick in the direction you want to fly. Release it to stop.",
  },
  {
    title: "Fire and collect",
    keyboard: "Hold Space to shoot marble fragments.",
    touch: "Hold FIRE to blast marble fragments and collect marble.",
  },
  { title: "You woke the wallpaper." },
] as const;

function AwakenedStatue() {
  return (
    <svg className={styles.statue} viewBox="0 248 222 252" aria-hidden="true">
      <image className={styles.marble} href="/images/greek-male-sculpture.png" width="250" height="500" />
      <circle className={styles.eye} cx="80" cy="299" r="1.15" fill="#ff6536" />
      <g className={styles.cursor}>
        <path d="M13 350v12l3-3 2.5 4 2-1-2.5-4h5z" fill="#fff9e8" stroke="#151525" strokeWidth=".7" />
      </g>
      <path className={styles.tracer} d="m24 355 19-1-3 2z" fill="#fff5c0" />
      <g className={styles.impact}>
        <path d="m47 355-5-2 5 .3-1-6 3 5 4-4-2 6 5 1-6 1-2 5z" fill="#ffc56a" />
        <path d="m44 344-2-2 2-3 3 2-1 3z M39 349l-2-2 1-2 2 1z M43 360l-3 1-1-2 3-1z M49 338l-2-2 2-2 2 2z" fill="#d6d4cc" />
      </g>
    </svg>
  );
}

function Ship() {
  return (
    <g strokeLinejoin="round">
      <path d="M0 -33 L19 24 L3 17 L-4 30 L-10 14 L-23 19 Z" fill="#fff" stroke="#fff" strokeWidth="3" />
      <path d="M0 -26 L2 12 L15 19 L2 15 L-4 25 L-7 12 Z" fill="#bfc6ce" />
      <path d="M0 -24 L-7 12 L-18 16 Z" fill="#eceff2" />
    </g>
  );
}

function FlightDiagram({ step }: { step: number }) {
  return (
    <svg viewBox="0 0 260 110" className={styles.diagram} aria-hidden="true">
      {step === 0 && <>
        <g fill="none" stroke="#ffe071" strokeWidth="4" strokeLinejoin="miter">
          <path d="M104 24 Q69 35 66 72 M58 60 L66 74 L79 64" />
          <path d="M156 24 Q191 35 194 72 M181 64 L194 74 L202 60" />
        </g>
        <g transform="translate(130 55)"><g className={styles.turn}><Ship /></g></g>
      </>}
      {step === 1 && <>
        <g stroke="#8b909b" strokeWidth="2">
          <path d="M82 78 l15 -15 M94 85 l13 -13 M155 46 l13 -13" />
        </g>
        <g transform="translate(131 50) rotate(37)">
          <g className={styles.flame}>
            <path d="M-10 22 L-7 57 L1 42 L7 47 L6 21 Z" fill="#ff9e32" />
            <path d="M-6 22 L-5 43 L1 33 L4 35 L3 21 Z" fill="#fff1a0" />
          </g>
          <Ship />
        </g>
      </>}
      {step === 2 && <>
        <g transform="translate(49 61) rotate(80)"><Ship /></g>
        <path className={styles.shot} d="M100 51 l17 -3 M134 45 l20 -3" stroke="#fff2ae" strokeWidth="4" />
        <path d="M175 35 l-9 -12 M172 42 l-16 -2 M174 49 l-11 10" fill="none" stroke="#ffd85a" strokeWidth="3" />
        <path d="M181 32 l16 -12 23 5 12 16 -9 20 -20 8 -20 -11 -7 -14 Z" fill="#e6e4dc" stroke="#fffdf4" strokeWidth="2" />
        <path d="M181 32 l21 5 18 -12 -11 17 14 19 -20 8 -7 -16 -13 5 9 -17 Z" fill="#bec0bf" />
        <path d="M196 21 l7 15 -5 9 8 9 M214 56 l-5 -12 10 -6" stroke="#8e9598" fill="none" />
        <g fill="#e6e4dc"><path d="M181 14 l8 -5 3 8 -8 2 Z M183 70 l7 3 -4 8 -6 -4 Z M233 21 l6 3 -3 5 -5 -3 Z" /></g>
      </>}
    </svg>
  );
}

function Controls({ step, touch }: { step: number; touch: boolean }) {
  if (touch && step < 2) {
    return <span className={styles.stick} aria-hidden="true"><span className={step === 0 ? styles.steer : styles.push} /></span>;
  }
  if (touch) return <span aria-hidden="true" className={styles.fire}>FIRE</span>;
  const groups = [[["A", "D"], ["←", "→"]], [["W"], ["↑"]], [["Space"]]][step];
  return (
    <div className={styles.keys} aria-hidden="true">
      {groups.map((keys, i) => (
        <div key={keys[0]} className={styles.keyGroup}>
          {i > 0 && <span className={styles.or}>or</span>}
          {keys.map(key => <kbd key={key}>{key}</kbd>)}
        </div>
      ))}
    </div>
  );
}

export default function FlightSchoolIntro({ touch, onStart }: {
  touch: boolean;
  onStart: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const [step, setStep] = useState(0);
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const lesson = lessons[step];
  const poster = !("keyboard" in lesson);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  return (
    <section aria-labelledby={id} className={styles.window}>
      <div className={poster ? styles.posterBar : styles.bar}>
        <span id={id}>Olympus Flight School</span>
        <span> {step + 1} / {lessons.length}</span>
      </div>
      {poster ? (
        <div className={styles.poster}>
          <div className={styles.artwork}><AwakenedStatue /></div>
          <div className={styles.posterText}>
            <h2 ref={heading} tabIndex={-1} aria-describedby={`${id}-copy`}>
              <span className="sr-only">Lesson {step + 1} of {lessons.length}. </span>
              You woke<br />the<br />wallpaper.
            </h2>
            <p id={`${id}-copy`}>When ANGER fills, the statue wakes.<br />Fire at its body to chip away its health.</p>
          </div>
        </div>
      ) : <div className={styles.body}>
        <h2 ref={heading} tabIndex={-1} aria-describedby={`${id}-copy`}>
          <span className="sr-only">Lesson {step + 1} of {lessons.length}. </span>{lesson.title}
        </h2>
        <div id={`${id}-copy`} className={styles.copy}>
          <p>{touch ? lesson.touch : lesson.keyboard}</p>
          {step === 2 && <p className={styles.tip}>Save your marble for future ship upgrades.</p>}
        </div>
        <div className={styles.visual}>
          <FlightDiagram step={step} />
          <Controls step={step} touch={touch} />
        </div>
      </div>}
      <div className={`${styles.footer} ${poster ? styles.posterFooter : ""}`}>
        {!poster && <button type="button" className={styles.skip} onClick={onStart}>Skip tutorial</button>}
        <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        <button type="button" className={styles.primary} onClick={step === lessons.length - 1 ? onStart : () => setStep(step + 1)}>
          {step === lessons.length - 1 ? "Start game" : "Next"}
        </button>
      </div>
    </section>
  );
}
