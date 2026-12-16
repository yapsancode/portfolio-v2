import { useState } from "react";
import { statueVeins } from "../../statueVeins";
import { statueKnocks } from "./visitor";
import styles from "./Guardian.module.css";

function Knock({ onDisturb }: { onDisturb: () => void }) {
  const [knock] = useState(statueKnocks);
  return (
    <button
      type="button"
      lang="ms"
      aria-label="Ketuk patung tiga kali"
      className={styles.stone}
      onClick={() => { if (knock(performance.now())) onDisturb(); }}
    />
  );
}

type Props = { arriving: boolean; onDisturb?: () => void };

/** Light and tap target share the wallpaper's crop, behind open windows. */
export default function Guardian({ arriving, onDisturb }: Props) {
  return (
    <>
      {onDisturb && <Knock onDisturb={onDisturb} />}
      {arriving && (
        <svg
          viewBox="0 0 736 800" aria-hidden="true"
          className={styles.light}
        >
          <g className={styles.eye}>
            <path d="M233 211Q243 204 255 210Q242 218 233 211Z" fill="#fff9c7" />
            <path d="M195 212L243 210 291 211 243 213Z" fill="#fff5b7" />
          </g>
          <g className={styles.veins}>
            {statueVeins.map(({ at, d }) => (
              <path key={at} d={d} pathLength={1} style={{ animationDelay: `${1000 + at}ms` }} />
            ))}
          </g>
          <g className={styles.spark}>
            <circle data-buddy-origin cx="530" cy="356" r="10" fill="#fffbdc" />
            <path d="M530 292L535 350 580 356 535 361 530 420 525 361 480 356 525 350Z" fill="#fff8ae" />
          </g>
          <g className={styles.flakes}>
            <path d="M523 355l9 -6 2 11 -7 2Z" fill="#fff3c8" />
            <path d="M530 354l8 -4 -3 9Z" fill="#ebedff" />
            <path d="M528 351l7 3 -6 5Z" fill="#ffc34e" />
          </g>
        </svg>
      )}
    </>
  );
}
