export type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Rect = Point & Size;

export function keepInside(point: Point, icon: Size, area: Size): Point {
  return {
    x: Math.max(0, Math.min(Math.round(point.x), area.width - icon.width)),
    y: Math.max(0, Math.min(Math.round(point.y), area.height - icon.height)),
  };
}

/** Keep the exact drop point when possible. Otherwise try the edges of
 * nearby icons, including corners formed by two different icons. */
export function placeIcon(point: Point, icon: Size, area: Size, occupied: Rect[]): Point {
  const target = keepInside(point, icon, area);
  const fits = ({ x, y }: Point) => occupied.every((other) =>
    x + icon.width <= other.x || x >= other.x + other.width ||
    y + icon.height <= other.y || y >= other.y + other.height
  );
  if (fits(target)) return target;

  const xs = [target.x];
  const ys = [target.y];
  for (const r of occupied) {
    xs.push(r.x - icon.width, r.x + r.width);
    ys.push(r.y - icon.height, r.y + r.height);
  }
  let best = target;
  let distance = Infinity;
  for (const x of xs) {
    for (const y of ys) {
      const candidate = keepInside({ x, y }, icon, area);
      const d = Math.hypot(candidate.x - target.x, candidate.y - target.y);
      if (d < distance && fits(candidate)) {
        best = candidate;
        distance = d;
      }
    }
  }
  return best;
}
