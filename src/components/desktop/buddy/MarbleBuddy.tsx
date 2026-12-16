import styles from "./Buddy.module.css";

// A 32 × 36 sprite, built in layers so the hand and eyes move independently.
const ink = "#1a1934";
const shade = "#636580";
const stone = "#a3a8c3";
const light = "#dfe4f3";
const white = "#fffef8";
const bronze = "#965014";
const gold = "#ffbe26";
const sun = "#fff58b";

const mouths = {
  rest: "M12 17h3v1h-3z",
  happy: "M11 17h5v1h-1v1h-3v-1h-1z",
  curious: "M11 18h4v-1h2v1h-2v1h-4z",
  deadpan: "M11 17h5v1h-5z",
  worried: "M12 17h3v2h-3z",
};

export default function MarbleBuddy({ mood }: { mood: keyof typeof mouths }) {
  const worried = mood === "worried";
  const deadpan = mood === "deadpan";
  return (
    <svg className={styles.sprite} viewBox="0 0 32 36" shapeRendering="crispEdges" aria-hidden="true">
      {/* Feet and sandals */}
      <path fill={ink} d="M10 29h13v3h2v3h-1v1h-7v-1h-1v-3h-1v3h-1v1H7v-1H6v-3h2v-1h2z" />
      <path fill={stone} d="M10 31h4v3H7v-1h2v-1h1zM17 31h5v2h2v1h-7z" />
      <path fill={white} d="M9 32h3v1H9zM7 33h3v1H7zM18 32h3v1h-3z" />
      <path fill={bronze} d="M8 34h6v1H8zM17 34h6v1h-6z" />
      <path fill={gold} d="M8 34h4v1H8zM18 34h3v1h-3z" />

      {/* Raised hand */}
      <g className={styles.hand}>
        <path fill={ink} d="M2 17h2v1h1v2h1v-1h2v4h4v5H6v-1H4v-2H2v-2H1v-2H0v-3h2z" />
        <path fill={stone} d="M2 19h2v3h2v-1h1v3h4v3H6v-1H5v-2H3v-2H2z" />
        <path fill={white} d="M1 19h1v2H1zM2 18h1v2H2zM3 20h1v2h2v1H3zM6 20h1v2H6zM6 24h4v1H6z" />
        <path fill={shade} d="M6 26h4v1H6zM8 25h2v1H8z" />
        <path fill={gold} d="M4 24h1v-1h2v1H6v1H4z" />
      </g>

      {/* Draped tunic, elbow and gold clasp */}
      <path fill={ink} d="M11 20h11v1h2v2h2v5h-1v1h-2v1h1v2h-3v1h-9v-1H8v-3h1v-7h2z" />
      <path fill={shade} d="M12 21h10v1h1v2h2v3h-1v1h-2v-1h-1v2h1v2h-3v1h-7v-1H9v-1h1v-7h2z" />
      <path fill={stone} d="M11 22h10v3h-1v3h1v2h-2v1h-9v-3h1zM23 24h1v3h-2v-2h1z" />
      <path fill={light} d="M11 23h4v1h2v1h-2v1h-2v1h-3v-2h1zM10 28h4v-1h2v-1h2v-1h1v2h-2v1h-2v1h-2v2h-3zM16 29h2v2h-2zM22 23h1v1h1v1h-2z" />
      <path fill={white} d="M11 24h2v1h2v1h-3v-1h-1zM10 28h3v1h-3zM13 27h2v1h-2zM15 26h2v1h-2zM11 29h1v2h-1z" />
      <path fill={bronze} d="M18 22h3v1h1v2h-1v1h-3v-1h-1v-2h1z" />
      <path fill={gold} d="M18 22h2v1h1v2h-3z" />
      <path fill={sun} d="M18 23h2v1h-2z" />

      {/* Carved curls */}
      <path fill={ink} d="M12 0h6v1h4v1h3v2h2v2h2v3h1v5h-2v3h-2v2h-3v2h-3v1h-9v-1H8v-2H6v-2H5v-4H3V7h2V4h2V2h5z" />
      <path fill={shade} d="M12 1h6v1h4v1h3v2h2v3h1v2h1v3h-2v4h-2v1h-3v2h-4v1h-7v-1H9v-2H7v-3H6v-3H4V8h2V5h2V3h4z" />
      <path fill={stone} d="M12 1h5v1h3v1h4v2h2v3h2v4h-2v3h-3v2H10v-2H7v-4H5V7h2V4h2V3h3z" />
      <path fill={light} d="M12 1h5v1h2v2h-2v2h-3v1h-2v2H9v1H6V7h1V5h2V3h3zM20 3h3v1h2v3h-1v1h-3V6h-2V4h1zM14 8h2V6h3v1h2v3h-5V9h-2zM26 8h1v2h-2V9h1z" />
      <path fill={white} d="M12 2h4v1h-3v1h-1v1h-2V4h1V3h1zM7 6h3v1H8v2H6V7h1zM16 6h3v1h-2v1h-2V7h1zM20 3h2v1h2v2h-1V5h-2V4h-1z" />
      <path fill={shade} d="M9 8h2V6h2v2h-1v1H9zM14 4h2V3h1v2h-3zM21 6h1v2h2v1h-3zM16 9h3V8h1v2h-4z" />

      {/* Face and ear */}
      <path fill={stone} d="M8 10h5V9h2v1h4v1h3v3h2v-1h2v3h-2v1h-2v2h-2v1h-2v1h-7v-1H9v-2H7v-3H6v-3h2z" />
      <path fill={light} d="M8 10h4V9h3v1h2v1h3v2h1v4h-1v1h-2v2h-7v-1H9v-2H7v-5h1zM24 13h2v2h-1v1h-2v-2h1z" />
      <path fill={white} d="M8 11h4v-1h3v1h2v1h2v4h-1v2h-2v1h-5v-1H9v-2H7v-3h1z" />
      {!deadpan && <path fill="#dfae9f" d="M7 16h3v1H7zM17 16h3v1h-3z" />}
      <path fill={shade} d="M24 15h1v1h-1z" />
      <path fill={mood === "curious" || worried ? ink : shade} d={
        worried ? "M8 12h2v-1h2v1h-2v1H8zM15 11h2v1h2v1h-2v-1h-2z"
          : mood === "curious" ? "M8 11h1v-1h3v1H9v1H8zM15 12h4v1h-4z"
          : "M8 11h3v1H8zM16 11h3v1h-3z"
      } />
      <g className={styles.eyes} fill={ink}>
        <path d={deadpan ? "M8 14h4v1H8zM15 14h4v1h-4z" : "M9 13h2v3H9zM16 13h2v3h-2z"} />
        {!deadpan && <path fill={white} d="M10 13h1v1h-1zM17 13h1v1h-1z" />}
      </g>
      <path fill={ink} d={mouths[mood]} />

      {/* Laurel */}
      <path fill={bronze} d="M2 6h2v2h2v2h1v3H4v-1H3V9H2zM20 11h3V9h3V7h2V5h3v4h-2v2h2v2h-3v1h-6v-1h-2z" />
      <path fill={gold} d="M2 6h1v1h2v3H3V9H2zM4 10h2v2H4zM20 10h1v1h3v2h-2v-1h-2zM24 7h2v4h-2zM27 7h1V6h1V5h2v2h-1v1h-1v1h-2zM26 11h3v-1h2v2h-2v1h-4v-1h1z" />
      <path fill={sun} d="M3 7h1v2H3zM21 11h2v1h-2zM24 7h1v2h-1zM28 7h1V6h1v1h-1v1h-1zM27 11h3v1h-3z" />
      {worried && (
        <g>
          <path fill={ink} d="M24 10h2v2h1v2h1v4h-1v1h-4v-1h-1v-4h1v-2h1z" />
          <path fill="#6bcaff" d="M24 13h2v2h1v2h-1v1h-2v-1h-1v-2h1z" />
          <path fill={white} d="M24 15h1v2h-1z" />
        </g>
      )}
    </svg>
  );
}
