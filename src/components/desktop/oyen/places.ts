/** Boxes and places on the desktop, in CSS pixels. `s` is the number of CSS pixels for each drawn pixel. */
export type Box = { l: number; t: number; r: number; b: number };
export type Spot = { x: number; y: number };
export type Edge = "top" | "right" | "bottom" | "left";
/** A place on the edge of a window. */
export type Lookout = Spot & { edge: Edge };

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export const hit = (a: Box, b: Box, pad = 0) => a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad;

/** How much of a box can be seen, from 0 to 1, with these windows in front of it. */
export function showing(box: Box, windows: Box[]) {
  const across = 12, down = 4;
  let free = 0;
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) {
    const x = box.l + ((i + 0.5) / across) * (box.r - box.l), y = box.t + ((j + 0.5) / down) * (box.b - box.t);
    if (!windows.some((w) => x > w.l && x < w.r && y > w.t && y < w.b)) free++;
  }
  return free / (across * down);
}

/** Where he can look out from behind a window: over the top, as near to the X as possible, or round a side if there is no room above it. */
export function lookout(win: Box, others: Box[], width: number, s: number): Lookout | null {
  const free = (b: Box) => b.l >= 0 && b.t >= 0 && b.r <= width && !others.some((o) => hit(b, o));
  for (let x = win.r - 26 * s; x >= win.l + 14 * s; x -= 6 * s) {
    if (free({ l: x - 12 * s, t: win.t - 15 * s, r: x + 12 * s, b: win.t - 1 })) return { edge: "top", x, y: win.t };
  }
  for (const edge of ["right", "left"] as const) for (let y = win.t + 46 * s; y <= win.b - 4 * s; y += 8 * s) {
    const [l, r, x] = edge === "right" ? [win.r + 1, win.r + 14 * s, win.r] : [win.l - 14 * s, win.l - 1, win.l];
    if (free({ l, t: y - 30 * s, r, b: y })) return { edge, x, y };
  }
  return null;
}
/** His paws when he is `deep` drawn pixels behind that edge. */
export function behind({ edge, x, y }: Lookout, deep: number, s: number): Spot {
  if (edge === "top") return { x, y: y + deep * s };
  return { x: x + (edge === "right" ? 16 - deep : deep - 16) * s, y }; // sideways, the same depth shows one eye
}

/** What he covers when he lies flat, with his head to the left, or to the right if he is flipped. */
export const flatBox = ({ x, y }: Spot, flip: boolean, s: number): Box => ({ l: x - (flip ? 24 : 22) * s, t: y - 14 * s, r: x + (flip ? 22 : 24) * s, b: y });
/** Where his paws can be when he lies completely behind a window. */
const inside = (win: Box, s: number): Box => ({ l: win.l + 25 * s, t: win.t + 15 * s, r: win.r - 25 * s, b: win.b - 2 });
/** The nearest place where a window hides him when he lies flat. */
export function under(win: Box, { x, y }: Spot, s: number): Spot {
  const { l, t, r, b } = inside(win, s);
  return { x: clamp(x, Math.min(l, r), r), y: clamp(y, Math.min(t, b), b) };
}
/** Behind a window that moves away over this edge: right there, so it uncovers him first, but not behind another window. */
export function hideout(win: Box, edge: Edge, from: Spot, others: Box[], s: number): Spot {
  const area = inside(win, s), side = edge === "left" || edge === "right", line = area[({ left: "l", right: "r", top: "t", bottom: "b" } as const)[edge]];
  const at = (along: number): Spot => under(win, side ? { x: line, y: along } : { x: along, y: line }, s);
  const [a, b] = side ? [area.t, area.b] : [area.l, area.r];
  const spots = [at(side ? from.y : from.x), ...Array.from({ length: 13 }, (_, i) => at(a + ((b - a) * i) / 12))];
  const free = (high: number) => spots.filter((spot) => showing({ ...flatBox(spot, edge === "left", s), t: spot.y - high * s }, others) > 0.9);
  const seen = [free(40), free(14), spots].find((some) => some.length)!; // if possible, with room for the hand and for when he sits up
  return seen.reduce((best, spot) => (apart(spot, from) < apart(best, from) ? spot : best));
}
