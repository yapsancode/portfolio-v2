import { useId } from "react";
import type { Skin } from "@/lib/games/olympus/profile";
import { PLANE_PATHS, EXHAUST_PATHS } from "./ship-art";

// A seven-letter arcade marquee drawn on a 64 × 10 pixel grid.
const logo = [
  "M1 0h6v1h1v8H7v1H1V9H0V1h1zm2 2v6h2V2z",
  "M9 0h3v8h4v2H9z",
  "M16 0h3v4h2V0h3v5h-1v1h-1v4h-4V6h-1V5h-1z",
  "M25 0h3v1h1v2h1V1h1V0h3v10h-3V5h-1v2h-1V5h-1v5h-3z",
  "M35 0h7v1h1v5h-1v1h-4v3h-3zm3 2v3h2V2z",
  "M44 0h3v8h2V0h3v9h-1v1h-6V9h-1z",
  "M54 0h7v2h-5v2h4v1h1v4h-1v1h-7V8h5V6h-4V5h-1V1h1z",
].join("");

export function Wordmark() {
  const id = useId();
  return <svg viewBox="-1 -0.5 65 13" fillRule="evenodd" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#fffadd" />
        <stop offset=".47" stopColor="#ffdc74" />
        <stop offset=".48" stopColor="#ffb12a" />
        <stop offset="1" stopColor="#ffdd59" />
      </linearGradient>
    </defs>
    <g transform="translate(2 0) skewX(-10)">
      <path d={logo} transform="translate(0 1.6)" fill="#4a2034" stroke="#150c2d" strokeWidth=".65" />
      <path d={logo} transform="translate(0 .86)" fill="#cf5227" />
      <path d={logo} fill={`url(#${id})`} />
    </g>
  </svg>;
}

export function Ship({ skin }: { skin: Skin }) {
  return <svg viewBox="-31 -39 62 90" aria-hidden="true">
    {EXHAUST_PATHS.map(({ d }, i) => <path key={d} d={d} fill={i ? skin.core : skin.trail} />)}
    {PLANE_PATHS.map(({ d }, i) => <path key={d} d={d} fill={[skin.body, skin.shadow, skin.fold][i]}
      stroke={i ? "none" : skin.outline} strokeWidth="2" />)}
  </svg>;
}

const icons = {
  collection: <>
    <path fill="#ae69dd" d="M1 5h14v9H1zM3 3h10v2H3z" />
    <path fill="#e5baff" d="M1 5h14v2H1zM3 3h10v1H3z" />
    <path fill="#622a92" d="M1 9h14v1H1zM3 10h1v4H3zm9 0h1v4h-1z" />
    <path fill="#ffda67" d="M6 8h4v3H6z" />
  </>,
  achievements: <>
    <path fill="#ef7b50" d="M2 1h4l3 6H5zm8 0h4l-3 6H7z" />
    <path fill="#ffc347" d="M5 6h6v1h1v1h1v5h-2v2H5v-2H3V8h1V7h1z" />
    <path fill="#fff397" d="M7 7h2v2h2v2H9v2H7v-2H5V9h2z" />
  </>,
  stats: <>
    <path fill="#7ae8bc" d="M1 14v-4h3v4zm5 0V7h3v7zm5 0V2h3v12z" />
    <path fill="#d0ffef" d="M1 10h3v1H1zm5-3h3v1H6zm5-5h3v1h-3z" />
  </>,
  scores: <>
    <path fill="#d99939" d="M1 3h14v4h-1v1h-2v1H4V8H2V7H1zm1 1v2h1v1h10V6h1V4z" fillRule="evenodd" />
    <path fill="#ffcb50" d="M4 2h8v6h-1v2H9v3h3v2H4v-2h3v-3H5V8H4z" />
    <path fill="#fff6b6" d="M4 2h8v1H4zm1 2h1v4H5zm0 9h6v1H5z" />
  </>,
  guide: <>
    <path fill="#80bcff" d="M1 3h6v1h2V3h6v11H9v1H7v-1H1z" />
    <path fill="#d0eeff" d="M2 2h5v1h2V2h5v10H9v1H7v-1H2z" />
    <path fill="#6498d9" d="M7 4h2v9H7zM3 5h3v1H3zm0 3h3v1H3zm7-3h3v1h-3zm0 3h3v1h-3z" />
  </>,
  daily: <>
    <path fill="#ff9267" d="M2 3h12v11H2zM4 1h2v3H4zm6 0h2v3h-2z" />
    <path fill="#ffe7c6" d="M2 6h12v8H2z" />
    <path fill="#a83d48" d="M4 7h2v2H4zm3 0h2v2H7zm3 0h2v2h-2zm-6 3h2v2H4zm3 0h2v2H7z" />
  </>,
  marble: <>
    <path fill="#a09bb7" d="M1 7l4-5 6 1 4 4-5 7H5z" />
    <path fill="#e4dfef" d="M1 7l4-5 6 1 4 4H8l-3 4z" />
    <path fill="white" d="M5 2l6 1-4 3-5 1z" />
  </>,
};

export function ArcadeIcon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 16 16" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true">
    {icons[name]}
  </svg>;
}
