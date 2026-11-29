/** Flight School artwork, with the ship's centre at the origin and its nose pointing up. */
export const PLANE_NOSE = 33;
export const PLANE_OUTLINE = "#26283c";
export const PLANE_OUTLINE_WIDTH = 1.65;

export const PLANE_PATHS = [
  { d: `M0 -${PLANE_NOSE} 19 24 3 17 -4 30 -10 14 -23 19Z`, fill: "#fff" },
  { d: "M0 -26 2 12 15 19 2 15 -4 25 -7 12Z", fill: "#bfc6ce" },
  { d: "M0 -24 -7 12 -18 16Z", fill: "#eceff2" },
] as const;

export const EXHAUST_PATHS = [
  { d: "M-9 17 -7 48 0 37 5 41 5 17Z", fill: "#ff9e32" },
  { d: "M-6 18 -5 36 0 29 3 31 3 18Z", fill: "#fff1a0" },
] as const;
