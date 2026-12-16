import type { ReactNode } from "react";

/**
 * Hand-drawn pixel icons on a 16x16 grid. shape-rendering: crispEdges
 * turns the diagonal fills into staircases, which is exactly the
 * pixel-art look we want — no image assets needed.
 *
 * Used at 48px on the desktop, 32px in the Start menu, and 16px in title
 * bars and taskbar buttons. Keep sizes to whole multiples of 16 so every
 * drawn pixel stays square.
 */
const ICONS = {
  person: (
    <>
      <rect x="5" y="1" width="6" height="2" fill="#5b3a1e" />
      <rect x="5" y="3" width="6" height="4" fill="#ffcf9e" />
      <rect x="6" y="4" width="1" height="1" fill="#000" />
      <rect x="9" y="4" width="1" height="1" fill="#000" />
      <rect x="7" y="7" width="2" height="1" fill="#ffcf9e" />
      <rect x="4" y="8" width="8" height="6" fill="#000080" />
      <rect x="7" y="8" width="2" height="1" fill="#fff" />
      <rect x="3" y="9" width="1" height="4" fill="#000080" />
      <rect x="12" y="9" width="1" height="4" fill="#000080" />
      <rect x="3" y="13" width="1" height="1" fill="#ffcf9e" />
      <rect x="12" y="13" width="1" height="1" fill="#ffcf9e" />
    </>
  ),
  briefcase: (
    <>
      <rect x="6" y="2" width="4" height="1" fill="#4a2f16" />
      <rect x="6" y="3" width="1" height="2" fill="#4a2f16" />
      <rect x="9" y="3" width="1" height="2" fill="#4a2f16" />
      <rect x="2" y="5" width="12" height="9" fill="#a0662c" />
      <rect x="2" y="5" width="12" height="1" fill="#c98d4b" />
      <rect x="2" y="13" width="12" height="1" fill="#4a2f16" />
      <rect x="2" y="5" width="1" height="9" fill="#4a2f16" />
      <rect x="13" y="5" width="1" height="9" fill="#4a2f16" />
      <rect x="2" y="9" width="12" height="1" fill="#4a2f16" />
      <rect x="7" y="8" width="2" height="2" fill="#ffd800" />
    </>
  ),
  envelope: (
    <>
      <rect x="2" y="4" width="12" height="9" fill="#fff" />
      <rect x="2" y="4" width="12" height="1" fill="#808080" />
      <rect x="2" y="12" width="12" height="1" fill="#808080" />
      <rect x="2" y="4" width="1" height="9" fill="#808080" />
      <rect x="13" y="4" width="1" height="9" fill="#808080" />
      <path d="M3 5 L8 9 L13 5 L13 6 L8 10 L3 6 Z" fill="#808080" />
      <rect x="11" y="5" width="2" height="2" fill="#e04040" />
    </>
  ),
  smiley: (
    <>
      <rect x="5" y="2" width="6" height="1" fill="#ffd800" />
      <rect x="4" y="3" width="8" height="1" fill="#ffd800" />
      <rect x="3" y="4" width="10" height="8" fill="#ffd800" />
      <rect x="4" y="12" width="8" height="1" fill="#ffd800" />
      <rect x="5" y="13" width="6" height="1" fill="#ffd800" />
      <rect x="5" y="6" width="2" height="2" fill="#000" />
      <rect x="9" y="6" width="2" height="2" fill="#000" />
      <rect x="4" y="10" width="1" height="1" fill="#000" />
      <rect x="11" y="10" width="1" height="1" fill="#000" />
      <rect x="5" y="11" width="6" height="1" fill="#000" />
    </>
  ),
  terminal: (
    <>
      <rect x="1" y="2" width="14" height="12" fill="#000" />
      <rect x="1" y="2" width="14" height="1" fill="#c0c0c0" />
      <rect x="1" y="2" width="1" height="12" fill="#c0c0c0" />
      <rect x="14" y="2" width="1" height="12" fill="#808080" />
      <rect x="1" y="13" width="14" height="1" fill="#808080" />
      <rect x="3" y="5" width="2" height="1" fill="#00ff00" />
      <rect x="6" y="5" width="6" height="1" fill="#00ff00" />
      <rect x="3" y="7" width="4" height="1" fill="#00ff00" />
      <rect x="8" y="7" width="4" height="1" fill="#00ff00" />
      <rect x="3" y="9" width="7" height="1" fill="#00ff00" />
      <rect x="11" y="9" width="1" height="1" fill="#00ff00" />
      <rect x="3" y="11" width="5" height="1" fill="#00ff00" />
    </>
  ),
  folder: (
    <>
      <rect x="2" y="3" width="6" height="2" fill="#9b6a00" />
      <rect x="1" y="5" width="14" height="9" fill="#805000" />
      <rect x="2" y="4" width="6" height="2" fill="#ffd84a" />
      <rect x="2" y="6" width="13" height="7" fill="#ffd84a" />
      <rect x="2" y="6" width="13" height="1" fill="#fff0a0" />
      <rect x="2" y="12" width="13" height="1" fill="#d9a315" />
    </>
  ),
  /** Compact disc — the music player. */
  cd: (
    <>
      <rect x="5" y="1" width="6" height="14" fill="#606060" />
      <rect x="3" y="2" width="10" height="12" fill="#606060" />
      <rect x="2" y="3" width="12" height="10" fill="#606060" />
      <rect x="1" y="5" width="14" height="6" fill="#606060" />
      <rect x="5" y="2" width="6" height="12" fill="#e8e8e8" />
      <rect x="3" y="3" width="10" height="10" fill="#e8e8e8" />
      <rect x="2" y="5" width="12" height="6" fill="#e8e8e8" />
      <rect x="9" y="3" width="2" height="1" fill="#40c0e0" />
      <rect x="10" y="4" width="2" height="1" fill="#40c040" />
      <rect x="11" y="5" width="2" height="1" fill="#ffd800" />
      <rect x="3" y="10" width="2" height="1" fill="#e04040" />
      <rect x="4" y="11" width="2" height="1" fill="#c040c0" />
      <rect x="5" y="12" width="2" height="1" fill="#4040e0" />
      <rect x="6" y="6" width="4" height="4" fill="#a0a0a0" />
      <rect x="7" y="7" width="2" height="2" fill="#202020" />
    </>
  ),
  /** Power button — Shut Down in the Start menu. */
  power: (
    <>
      <rect x="3" y="2" width="10" height="12" fill="#c02020" />
      <rect x="2" y="3" width="12" height="10" fill="#c02020" />
      <rect x="7" y="3" width="2" height="5" fill="#fff" />
      <rect x="5" y="5" width="1" height="1" fill="#fff" />
      <rect x="4" y="6" width="1" height="4" fill="#fff" />
      <rect x="5" y="10" width="1" height="1" fill="#fff" />
      <rect x="6" y="11" width="4" height="1" fill="#fff" />
      <rect x="10" y="10" width="1" height="1" fill="#fff" />
      <rect x="11" y="6" width="1" height="4" fill="#fff" />
      <rect x="10" y="5" width="1" height="1" fill="#fff" />
    </>
  ),
  /** Buddy's curls and laurel wreath, in miniature for the Start menu. */
  buddy: (
    <>
      <path fill="#25253f" d="M5 1h6v1h2v2h2v6h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2zM4 13h8v1h1v2H3v-2h1z" />
      <path fill="#a3a7c0" d="M5 2h6v1h2v2h1v4h-2v2h-2v1H5v-1H4V9H2V5h1V3h2zM5 13h6v1h1v1H4v-1h1z" />
      <path fill="white" d="M5 2h3v2H6v1H3V4h2zM9 3h2v1h1v1H9zM5 6h2V5h1v1h3v4H9v1H5zM6 13h3v1H6z" />
      <path fill="#25253f" d="M5 7h1v2H5zM9 7h1v2H9zM7 10h2v1H7z" />
      <path fill="#a55d10" d="M1 5h2v2H1zM11 7h2V5h2v3h-4zM9 13h2v2H9z" />
      <path fill="#ffdf4d" d="M1 4h2v2H1zM11 6h2V4h2v2h-2v1h-2zM9 13h1v1H9z" />
    </>
  ),
  /** Olympus: a marble bust in profile, its eye already glowing red. */
  olympus: (
    <>
      <rect x="6" y="1" width="5" height="1" fill="#dcdcdc" />
      <rect x="5" y="2" width="7" height="1" fill="#dcdcdc" />
      <rect x="4" y="3" width="8" height="1" fill="#dcdcdc" />
      <rect x="6" y="3" width="1" height="1" fill="#a8a8a8" />
      <rect x="9" y="3" width="1" height="1" fill="#a8a8a8" />
      <rect x="4" y="4" width="8" height="1" fill="#dcdcdc" />
      <rect x="5" y="4" width="1" height="1" fill="#a8a8a8" />
      <rect x="8" y="4" width="1" height="1" fill="#a8a8a8" />
      <rect x="11" y="4" width="1" height="1" fill="#a8a8a8" />
      <rect x="4" y="5" width="4" height="1" fill="#f0f0f0" />
      <rect x="8" y="5" width="4" height="1" fill="#dcdcdc" />
      <rect x="10" y="5" width="1" height="1" fill="#a8a8a8" />
      <rect x="4" y="6" width="5" height="1" fill="#f0f0f0" />
      <rect x="5" y="6" width="1" height="1" fill="#e04040" />
      <rect x="9" y="6" width="3" height="1" fill="#dcdcdc" />
      <rect x="3" y="7" width="6" height="1" fill="#f0f0f0" />
      <rect x="9" y="7" width="1" height="1" fill="#9a9a9a" />
      <rect x="10" y="7" width="2" height="1" fill="#a8a8a8" />
      <rect x="4" y="8" width="6" height="1" fill="#f0f0f0" />
      <rect x="10" y="8" width="1" height="1" fill="#a8a8a8" />
      <rect x="4" y="9" width="1" height="1" fill="#9a9a9a" />
      <rect x="5" y="9" width="5" height="1" fill="#f0f0f0" />
      <rect x="5" y="10" width="5" height="1" fill="#f0f0f0" />
      <rect x="9" y="10" width="1" height="1" fill="#9a9a9a" />
      <rect x="7" y="11" width="4" height="1" fill="#f0f0f0" />
      <rect x="10" y="11" width="1" height="1" fill="#9a9a9a" />
      <rect x="7" y="12" width="4" height="1" fill="#f0f0f0" />
      <rect x="10" y="12" width="1" height="1" fill="#9a9a9a" />
      <rect x="4" y="13" width="9" height="1" fill="#f0f0f0" />
      <rect x="11" y="13" width="2" height="1" fill="#9a9a9a" />
      <rect x="3" y="14" width="11" height="1" fill="#f0f0f0" />
      <rect x="11" y="14" width="3" height="1" fill="#9a9a9a" />
      <rect x="3" y="15" width="11" height="1" fill="#9a9a9a" />
    </>
  ),
  /** Four-pane logo — the Start button and the boot screen. */
  logo: (
    <>
      <rect x="2" y="3" width="5" height="5" fill="#e04040" />
      <rect x="8" y="2" width="5" height="5" fill="#40c040" />
      <rect x="2" y="9" width="5" height="5" fill="#4040e0" />
      <rect x="8" y="8" width="5" height="5" fill="#ffd800" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type PixelIconName = keyof typeof ICONS;

export type PixelIconProps = {
  name: PixelIconName;
  /** Width and height in CSS pixels. A class can override it. */
  size?: number;
  className?: string;
};

export default function PixelIcon({ name, size = 16, className }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
