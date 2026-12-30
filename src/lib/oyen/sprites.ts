/**
 * Oyen, Buddy's cat. Every pixel is drawn here from scratch, with no image files.
 * The desktop and all three games use these frames, so he looks the same everywhere.
 *
 * Each frame is painted on a 48 × 44 grid. (0,0) is the ground between his paws
 * and negative y is up. Use `oyenFrame` to get one, and `OYEN` to place it.
 */

type Point = [number, number];
type Mask = Uint8Array;
/** `head` is the middle of the top row of his head, for a hand to rest on. */
type Pixels = (string | 0)[] & { head?: Point };
type Pattern = (x: number, y: number, top: number, bottom: number) => string | null | undefined;
type Paint = { base?: string; light?: string; dark?: string; crease?: string | null; pattern?: Pattern; shade?: number };
type Ears = "up" | "perk" | "flat" | "wind";
type Eyes = "open" | "half" | "wide" | "angry" | "shut" | "line" | "happy" | "tight" | "peep";
type Mouth = "shut" | "smug" | "flat" | "small" | "yawn";
type Face = {
  ears?: Ears; eyes?: Eyes; mouth?: Mouth; gx?: number; gy?: number; fx?: number; fy?: number;
  back?: boolean; lean?: number; blush?: boolean; tongue?: boolean;
};
type Paw = { side: number; x: number; y: number; sx: number; sy: number; behind?: boolean };
/** `busy`: the side of the front leg that is not under him. */
type Sit = { tail?: number | Point[]; face?: Face; paw?: Paw | null; busy?: number; dip?: number; lean?: number };
type Rig = {
  hip: Point; chest: Point; head: Point; legs: Point[]; tail: [number, number, number][];
  face?: Face; shake?: number; arch?: number; low?: boolean;
};
type Away = { up: number; st: number; feet: Point[]; sway?: number; sole?: number; arms?: number; shake?: number };
type Toward = { up: number; front: Point[]; hind: Point[] };

/** The drawn directions. Mirror a frame for the three that face left. */
export type Heading = "E" | "SE" | "S" | "NE" | "N";
export type OyenMove = "run" | "crouch" | "pounce" | "skid";
export type OyenPose = "sit" | "blink" | "notice" | "proud" | "yawn" | "wash" | "bat" | "love" | "petted" | "huff" | "sleep" | "ride" | "lean" | "elbow" | "flat";

const GW = 48, GH = 44, OX = 24, OY = 40;
/** Grid size, and the grid point that stands on the ground. */
export const OYEN = { width: GW, height: GH, footX: OX + 0.5, footY: OY + 1 } as const;
/** How many frames each action has. */
export const OYEN_FRAMES: Record<OyenMove | OyenPose, number> = {
  run: 6, crouch: 2, pounce: 2, skid: 2, sleep: 2, yawn: 3, wash: 6, bat: 2, sit: 4, blink: 4, notice: 1, proud: 4, love: 4, petted: 2, huff: 2, ride: 11, lean: 10, elbow: 3, flat: 5,
};

const P = { line: '#3d1604', crease: '#a34608', base: '#f58a1f', light: '#ffab45', dark: '#d96c10', mark: '#b9500a',
  soft: '#ffe9c9', softDark: '#e9bf8d', pink: '#ff8f8f', ear: '#ffb3a0', iris: '#d2e650', pupil: '#1c0d04', shine: '#ffffff', mouth: '#8c1f1f' };
const HEAD_IN = [5, 3, 1, 1, 0, 0, 0, 0, 0, 0, 1, 3], HEAD_WIDTH = 19, HEAD_LIFT = 11, EYE_X = 5, EYE_Y = 6;

/* ---- brushes ---- */
const idx = (x: number, y: number) => y * GW + x;
const newMask = () => new Uint8Array(GW * GH);
const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH;

function ell(m: Mask, x: number, y: number, rx: number, ry = rx) {
  const cx = OX + x, cy = OY + y;
  for (let j = Math.floor(cy - ry) - 1; j <= cy + ry + 1; j++)
    for (let i = Math.floor(cx - rx) - 1; i <= cx + rx + 1; i++) {
      const dx = (i - cx) / (rx + 0.25), dy = (j - cy) / (ry + 0.25);
      if (inGrid(i, j) && dx * dx + dy * dy <= 1) m[idx(i, j)] = 1;
    }
  return m;
}
function box(m: Mask, x0: number, y0: number, x1: number, y1: number) {
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (inGrid(OX + i, OY + j)) m[idx(OX + i, OY + j)] = 1;
  return m;
}
function limb(m: Mask, x1: number, y1: number, x2: number, y2: number, r1 = 1, r2 = r1) {
  const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)) * 2;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    ell(m, Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t), r1 + (r2 - r1) * t);
  }
  return m;
}
/** Smooth curve through points, for tails. */
function curve(points: Point[], steps = 7) {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i], p1 = points[i], p2 = points[i + 1], p3 = points[i + 2] || p2;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)) as Point);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Paints one body part, with a crease where it overlaps what is already there. */
function paint(px: Pixels, m: Mask, { base = P.base, light = P.light, dark = P.dark, crease = P.crease, pattern, shade = 1 }: Paint = {}) {
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = idx(x, y);
    if (m[i] || !px[i]) continue;
    if ((x && m[i - 1]) || (x < GW - 1 && m[i + 1]) || (y && m[i - GW])) if (crease) px[i] = crease;
  }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = idx(x, y);
    if (!m[i]) continue;
    let top = 0, bot = 0;
    while (top < 9 && y - top - 1 >= 0 && m[i - GW * (top + 1)]) top++;
    while (bot < 9 && y + bot + 1 < GH && m[i + GW * (bot + 1)]) bot++;
    let c = base;
    if (shade) {
      if (bot < shade) c = dark;
      else if (top < 1) c = light;
    }
    if (pattern) c = pattern(x - OX, y - OY, top, bot) || c;
    px[i] = c;
  }
}
function outline(px: Pixels, colour: string) {
  const add: number[] = [];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = idx(x, y);
    if (px[i]) continue;
    if ((x && px[i - 1]) || (x < GW - 1 && px[i + 1]) || (y && px[i - GW]) || (y < GH - 1 && px[i + GW])) add.push(i);
  }
  for (const i of add) px[i] = colour;
}
const dot = (px: Pixels, x: number, y: number, c: string) => { if (c && inGrid(OX + x, OY + y)) px[idx(OX + x, OY + y)] = c; };


/* ---- ears: drawn by hand, left one here, right one is mirrored ---- */
const EARS: Record<Ears, string[]> = {
  up: ['.o....', '.oo...', '.oao..', 'oaaoo.', 'oooooo'],
  perk: ['.o....', '.oo...', '.oao..', '.oaao.', 'oaaaoo', 'oooooo'],
  flat: ['......', 'oo....', 'oaaoo.', '.oaaoo', '..oooo'],
  wind: ['ooo......', '.oaooo...', '..oaaaoo.', '...ooooo.'], // blown back, both the same way
};

/* ---- the head: the part that has to be cute ---- */
function drawHead(px: Pixels, x: number, top: number, o: Face = {}) {
  const hw = (HEAD_WIDTH - 1) / 2, H = HEAD_IN.length;
  const { ears = 'up', eyes = 'open', gx = 0, gy = 0, fx = 0, fy = 0, mouth = 'shut', back = false, lean = 0, blush = false, tongue = false } = o;
  x = Math.round(x); top = Math.round(top);
  px.head = [x, top];

  // ears
  const stamp = EARS[ears], eh = stamp.length, wind = ears === 'wind';
  for (const side of [-1, 1]) for (let r = 0; r < eh; r++) for (let c = 0; c < stamp[r].length; c++) {
    const ch = stamp[r][c];
    if (ch === '.') continue;
    const out = ears === 'flat' ? 2 : wind ? 7 : 0;
    let ex = -hw + 1 + c - out;
    if (side > 0) ex = wind ? ex + 7 : -ex;
    const ey = top - eh + 2 + r + (ears === 'flat' ? 1 : wind ? (side < 0 ? 3 : -1) : 0);
    const slide = Math.round(lean * (eh - 1 - r) / 2);
    if (side < 0 && ears !== 'flat' && !wind && r === eh - 4 && c === 1) continue; // his torn ear
    dot(px, x + ex + slide + Math.sign(fx) * (Math.abs(fx) > 1 ? 1 : 0), ey, ch === 'a' && !back ? P.ear : back && ch === 'a' ? P.dark : P.base);
  }

  // skull
  const m = newMask();
  for (let r = 0; r < H; r++) box(m, x - hw + HEAD_IN[r], top + r, x + hw - HEAD_IN[r], top + r);
  paint(px, m, { shade: 1 });
  const on = (dx: number, dy: number, c: string) => { const X = x + dx, Y = top + dy; if (inGrid(OX + X, OY + Y) && m[idx(OX + X, OY + Y)]) dot(px, X, Y, c); };

  // coat
  const f1 = back ? 0 : Math.round(fx * 0.7);
  for (const [sx, len] of [[-3, 2], [0, 4], [3, 2]]) for (let r = 0; r < len; r++) on(sx + f1, r, P.mark);
  for (const s of [-1, 1]) for (const [r, len] of back ? [[6, 2]] : [[6, 2], [8, 3]]) for (let k = 0; k < len; k++) on(s * (hw - k), r, P.mark);
  if (!back) {
    // muzzle
    const my = EYE_Y + 3 + fy;
    for (let k = -3; k <= 3; k++) { on(k + fx, my - 1, P.soft); on(k + fx, my, P.soft); }
    for (let k = -4; k <= 4; k++) on(k + fx, my + 1, P.soft);
    for (let k = -3; k <= 3; k++) on(k + fx, my + 2, P.soft);
    if (mouth === 'yawn') for (let r = 2; r <= 4; r++) for (let k = -3; k <= 3; k++) on(k + fx, my + r, P.soft);
    if (blush) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) on(s * (EYE_X + 1 + k) + fx, my, P.pink);

    // nose and mouth
    const ny = my - 1;
    for (let k = -1; k <= 1; k++) on(k + fx, ny, P.pink);
    const mc = P.mark;
    if (mouth === 'shut') { on(fx, ny + 1, mc); on(fx - 1, ny + 2, mc); on(fx + 1, ny + 2, mc); on(fx + 2, ny + 1, mc); }
    if (mouth === 'smug') { on(fx, ny + 1, mc); on(fx - 1, ny + 2, mc); on(fx + 1, ny + 2, mc); on(fx + 2, ny + 2, mc); on(fx + 3, ny + 1, mc); }
    if (mouth === 'flat') { for (let k = -1; k <= 1; k++) on(fx + k, ny + 2, mc); }
    if (mouth === 'small') { for (let r = 1; r <= 2; r++) for (let k = -1; k <= 1; k++) on(fx + k, ny + r, P.mouth); }
    if (mouth === 'yawn') {
      for (let r = 1; r <= 4; r++) { const w = r === 1 || r === 4 ? 1 : 2; for (let k = -w; k <= w; k++) on(fx + k, ny + r, P.mouth); }
      for (let k = -1; k <= 1; k++) on(fx + k, ny + 4, '#ff7d8a');
      on(fx - 1, ny + 1, '#ffffff'); on(fx + 1, ny + 1, '#ffffff');
    }
    if (tongue) { on(fx, ny + 2, '#ff7d8a'); on(fx + 1, ny + 2, '#ff7d8a'); }

    // eyes
    for (const s of [-1, 1]) drawEye(on, s * EYE_X + fx - (fx * s > 1 ? Math.sign(fx) * (Math.abs(fx) - 1) : 0), EYE_Y + fy, s, eyes, gx, gy);
  }
  return m;
}

function drawEye(on: (x: number, y: number, c: string) => void, x: number, y: number, s: number, state: Eyes, gx: number, gy: number) {
  const put = (rows: string[], ox: number, oy: number) => rows.forEach((row, r) => [...row].forEach((ch, k) => { if (ch === 'k') on(x + ox + k, y + oy + r, P.pupil); }));
  if (state === 'shut') return put(['k..k', '.kk.'], s < 0 ? -2 : -1, 0);
  if (state === 'line' || (state === 'peep' && s < 0)) return put(['kkk'], -1, 1);
  if (state === 'happy') return put(['.kk.', 'k..k'], s < 0 ? -2 : -1, 0);
  if (state === 'tight') return put(s < 0 ? ['k..', '.kk', 'k..'] : ['..k', 'kk.', '..k'], -1, -1);
  // Heavy lids. He has seen everything.
  const wide = state === 'wide', angry = state === 'angry', half = state === 'half' || angry;
  const fill = (x0: number, y0: number, w: number, h: number, c: string) => { for (let r = 0; r < h; r++) for (let k = 0; k < w; k++) on(x0 + k, y0 + r, c); };
  const x0 = s < 0 ? x - 2 : x - 1, h = wide ? 4 : half ? 2 : 3, y0 = half ? y : wide ? y - 2 : y - 1;
  fill(x0, y0, 4, h, P.iris);
  fill(x0 + 1 + gx, y0 + (wide && gy > 0 ? 1 : 0), 2, wide ? 3 : h, P.pupil);
  if (!half) on(x0 + 1 + gx, y0 + (wide && gy > 0 ? 1 : 0), P.shine);
  fill(x0, y0 - 1, 4, 1, P.line);
  if (angry) on(s < 0 ? x0 + 3 : x0, y0, P.line);
}

/** Tabby stripes that follow the body. */
function coat(ax: number, ay: number, bx: number, by: number) {
  const L = Math.hypot(bx - ax, by - ay) || 1, vx = (bx - ax) / L, vy = (by - ay) / L;
  const flat = Math.abs(vx) > 0.5;
  return (x: number, y: number, top: number) => {
    const u = Math.round((x - ax) * vx + (y - ay) * vy) + 20;
    const v = Math.abs((x - ax) * -vy + (y - ay) * vx);
    return (flat ? top < 4 && u % 4 === 0 : u % 3 === 0 && v > 0.6) ? P.mark : null;
  };
}

/* ---- tails ---- */
function drawTail(px: Pixels, pts: Point[], seed = 0) {
  const c = curve(pts), m = newMask(), n = c.length;
  c.forEach(([x, y]) => ell(m, Math.round(x), Math.round(y), 1.05));
  const near = (x: number, y: number) => { let b = 0, d = 1e9; c.forEach(([a, e], i) => { const q = (a - x) ** 2 + (e - y) ** 2; if (q < d) { d = q; b = i; } }); return b / n; };
  paint(px, m, {
    pattern: (x, y) => {
      const t = near(x, y);
      return t > 0.86 || Math.floor(t * n + seed) % 6 < 2 ? P.mark : null;
    },
  });
}

/* ---- front-facing poses. His tail is short and kinked, and never still. ---- */
const SIT_TAILS: Point[][] = [ // short and kinked, never still
  [[6, -1], [10, -1], [12, -4], [11, -7], [14, -9]],
  [[6, -1], [10, -1], [13, -4], [13, -7], [16, -8]],
  [[6, -1], [10, -1], [12, -4], [10, -7], [11, -10]],
  [[6, -1], [10, -1], [13, -2], [15, -4], [18, -4]],
];

function drawSit(px: Pixels, o: Sit = {}) {
  const { tail = 0, face = {}, paw = null, busy = paw?.side, dip = 0, lean = 0 } = o;
  const T = 6, top = -(HEAD_LIFT - 1);
  drawTail(px, typeof tail === 'number' ? SIT_TAILS[tail] : tail);
  // back and haunches
  const body = newMask();
  ell(body, 0, -4.5, T + 0.5, 4.5);
  ell(body, 0, top / 2 - 2.5, T - 1, Math.abs(top) / 2);
  const chest = newMask();
  ell(chest, lean, top + 3.5, 3, 3.6);
  paint(px, body, { pattern: (x, y) => {
    if (inGrid(OX + x, OY + y) && chest[idx(OX + x, OY + y)]) return P.soft;
    if (Math.abs(x) > 3 && (y === -8 || y === -5)) return P.mark;
  } });
  for (const s of [-1, 1]) {
    const h = ell(newMask(), s * (T - 0.5), -2.5, 3.4, 2.6);
    paint(px, h, { pattern: (x, y) => (y === -4 && Math.abs(x) > T ? P.mark : null) });
    const foot = box(newMask(), s > 0 ? T - 1 | 0 : -(T + 2 | 0), 0, s > 0 ? T + 2 | 0 : -(T - 1 | 0), 0);
    paint(px, foot, { base: P.soft, light: P.soft, dark: P.softDark, crease: null, shade: 0 });
  }
  // front legs
  for (const s of [-1, 1]) {
    if (busy === s) continue;
    const g = 2, l = newMask();
    box(l, s * g - 1, top + 6, s * g + 1, 0);
    paint(px, l, { shade: 0, light: P.base, pattern: (x, y) => (y >= -1 ? (y === 0 ? P.softDark : P.soft) : null) });
  }
  const headTop = -(HEAD_LIFT + HEAD_IN.length) + 1 + dip;
  if (paw && paw.behind) drawPaw(px, paw);
  drawHead(px, lean, headTop, face);
  if (paw && !paw.behind) drawPaw(px, paw);
}
function drawPaw(px: Pixels, { x, y, sx, sy }: Paw) {
  const m = newMask();
  limb(m, sx, sy, x, y, 1, 1);
  ell(m, x, y, 1.5, 1.3);
  paint(px, m, { shade: 0, pattern: (a, b) => ((a - x) ** 2 + (b - y) ** 2 < 5 ? P.soft : null) });
}

/** Flat on his back, belly out, no shame. */
function drawSleep(px: Pixels, f: number) {
  const b = f % 2;
  drawTail(px, [[10, -2], [13, -1], [16, 0], [19, -1 - b]]);
  const m = ell(ell(newMask(), 3, -5 - b * 0.5, 9.5, 5 + b * 0.5), 9, -4, 5, 4);
  const belly = ell(newMask(), 5, -7 - b, 8, 4);
  paint(px, m, { pattern: (x, y, t, bo) => (belly[idx(OX + x, OY + y)] ? P.soft : bo < 4 && (x + 40) % 4 === 0 ? P.mark : null) });
  for (const [x0, x1, lift] of [[3, 2, 0], [7, 7, 1], [12, 15, 0]]) {
    const l = limb(newMask(), x0, -9 - b, x1, -12 - (lift ? b : 0) - lift, 1);
    paint(px, l, { shade: 0, pattern: (x, y) => (y < -11 - lift ? P.soft : null) });
    dot(px, x1, -12 - lift - (lift ? b : 0), P.pink);
  }
  drawHead(px, -9, -11, { ears: 'flat', eyes: 'happy', mouth: b ? 'small' : 'shut', fy: -1, fx: 1 });
}

/* ---- in a folder, or behind any other icon, which hides the lower half of him. Or beside it, with one arm on it. His tail is at the back. ---- */
const BACK_TAILS = SIT_TAILS.map((tail) => tail.map(([x, y]): Point => [-x, y - 1]));
const IN_THE_WIND: Point[][] = [[[-4, -5], [-9, -6], [-13, -5], [-18, -6]], [[-4, -5], [-9, -5], [-13, -7], [-18, -5]]];
const RIDE: (Face & { tail: Point[] | null })[] = [
  ...BACK_TAILS.map((tail) => ({ tail })), // parked, with his tail going
  { tail: BACK_TAILS[0], eyes: 'line' },
  ...IN_THE_WIND.map((tail) => ({ tail, ears: 'wind' as const, eyes: 'shut' as const })), // the best part
  { tail: [[-5, -4], [-9, -5], [-10, -10], [-10, -15]], ears: 'perk', eyes: 'wide', mouth: 'small', fx: 0, gx: 0 }, // somebody opens it
  ...[0, 1].map((f) => ({ tail: BACK_TAILS[f], eyes: 'happy' as const, mouth: 'shut' as const, blush: true })), // stroked
  { tail: null }, // on his way up: only his head, or the rest would hang out below
];
function drawRide(px: Pixels, f: number, beside: boolean) {
  const { tail, ...look } = RIDE[f], face: Face = { eyes: 'half', mouth: 'smug', fx: 3, gx: 1, ...look };
  if (beside && tail) drawSit(px, { tail, face, busy: 1 });
  else {
    if (tail) {
      const bib = ell(newMask(), 1, -8, 3, 4);
      drawTail(px, tail);
      paint(px, ell(newMask(), 0, -6, 5, 6), { pattern: (x, y) => (inGrid(OX + x, OY + y) && bib[idx(OX + x, OY + y)] ? P.soft : null) });
    }
    drawHead(px, 0, -HEAD_LIFT - HEAD_IN.length + 1, face);
  }
  if (face.ears === 'wind') px.head = [px.head![0] - 3, px.head![1]]; // behind the ear that lies on his head
}
/** One arm over the side, like a man who has a driver. The edge it lies on is ELBOW_UP above the ground, because it hangs down from there. */
export const ELBOW_UP = 10;
const ELBOW = [
  ['.olo..', 'oollo.', 'oommo.', '.oooo.', '.oooo.', '.ommo.', '.oooo.', '.ssss.', '.ssss.', '.SsSs.'], // hanging
  ['.olo...', 'oollo..', 'oommoo.', '.ooooo.', '..oomoo', '...ooss', '....sss', '....SsS'], // lifted, for a tap
  ['...olo', '..ollo', '.oommo', '.oooo.', 'oooo..', 'ommo..', 'ooo...', 'sss...', 'SsS...'], // in the wind
];
const LETTERS: Record<string, string> = { o: P.base, l: P.light, d: P.dark, m: P.mark, s: P.soft, S: P.softDark, p: P.pink };
function stamp(px: Pixels, rows: string[], x: number, y: number) {
  rows.forEach((row, r) => [...row].forEach((letter, c) => { if (letter !== '.') dot(px, x + c, y + r, LETTERS[letter]); }));
}

/** Flat on the floor, chin down. If he can't see you, you can't see him. */
function drawFlat(px: Pixels, f: number) {
  const pull = f === 4 ? 1 : 0, crawl = f > 2;
  drawTail(px, [[12, -2], [15, -1], [18, -1], [20, -1]]);
  const hind = (x: number, lift: number) => paint(px, limb(newMask(), x, -2, x + 5, -lift, 1.6, 1), { shade: 0, pattern: (a) => (a > x + 3 ? P.soft : null) });
  hind(10 - pull, 0);
  const m = ell(newMask(), 4, -3, 10, 3.2);
  paint(px, m, { pattern: (x, y, top) => (top < 4 && (x + 40) % 4 === 0 ? P.mark : null) });
  const paw = (x0: number, x1: number) => paint(px, limb(newMask(), x0, -1, x1, 0, 1, 1), { shade: 0, pattern: (a) => (Math.abs(a - x1) < 2 ? P.soft : null) });
  paw(-14, crawl ? -21 + pull * 3 : -19);
  drawHead(px, -8, -11, { ears: 'flat', eyes: (['wide', 'line', 'peep', 'line', 'line'] as const)[f], mouth: f ? 'flat' : 'small', gx: 0, fy: 1 });
  paw(1, crawl ? 6 - pull * 3 : 5);
}

/* ---- moving poses: a tiny 3D skeleton, so one run works in every direction ----
   f = forward, s = sideways, u = up. */
const HEADINGS: Record<Heading, number> = { E: 0, SE: 45, S: 90, NE: -45, N: -90 };

function drawRig(px: Pixels, dir: Heading, p: Rig) {
  const a = HEADINGS[dir] * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  const at = (f: number, s: number, u: number): Point => [f * cos - s * sin, (f * sin + s * cos) * 0.55 - u];
  const depth = (f: number, s: number) => f * sin + s * cos;
  const { legs, face = {}, shake = 0 } = p;
  let { hip, chest, head, tail } = p;
  if (sin < -0.5) { // seen from behind: less stretch, tail in the air
    const mid = (hip[1] + chest[1]) / 2, sq = (u: number) => mid + (u - mid) * 0.4;
    head = [head[0] - 2, sq(chest[1]) + (head[1] - chest[1]) * 0.8]; hip = [hip[0], sq(hip[1])]; chest = [chest[0] - 1, sq(chest[1])];
    const sway = Math.round((p.tail[3] ? p.tail[3][2] : 0) / 4) + shake;
    tail = dir === 'N' ? [[0, -1, 1], [0, -7, 2], [-1, -12, 6], [0, -12 - sway * 0.6, 14]] : [[0, -1, 1], [0, -5, 4], [-1, -7, 8], [0, -6 - sway * 0.6, 13]];
  }
  if (sin > 0.5 && !p.low) head = [head[0] - 1, head[1] + (sin > 0.9 ? 3 : 1)]; // coming at you: show some chest
  const base = { E: -1, SE: -2, S: -2, NE: -3, N: -4 }[dir];
  const G = (v: Point): Point => [v[0], v[1] + base];
  const items: { d: number; draw: () => void }[] = [];
  const hipP = G(at(hip[0], shake, hip[1])), chP = G(at(chest[0], 0, chest[1]));
  legs.forEach(([swing, lift], i) => {
    const front = i < 2, side = i % 2 ? 1 : -1, jf = front ? chest[0] - 1 : hip[0] + 1;
    const gap = front ? 2.2 : 2.6, sh = front ? 0 : shake;
    const [x1, y1] = G(at(jf, side * gap + sh, Math.max(3, (front ? chest[1] : hip[1]) - 3)));
    const [x2, y2] = G(at(jf + swing, side * gap + sh, lift));
    items.push({ d: sin < -0.5 && !front ? -1 : depth(jf, side * gap) + (sin > 0.9 && front ? 1 : 0), draw() {
      const m = limb(newMask(), Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2), front ? 1 : 1.5, 1);
      const far = cos > 0.5 && side < 0;
      paint(px, m, { shade: 0, base: far ? P.dark : P.base, light: far ? P.dark : P.base,
        pattern: (x, y) => ((x - x2) ** 2 + (y - y2) ** 2 < 2.6 ? (far ? P.softDark : P.soft) : null) });
    } });
  });
  items.push({ d: depth((hip[0] + chest[0]) / 2, 0) + 0.5, draw() {
    const m = newMask(), r1 = 4.6 + (sin < -0.9 ? 1 : 0), r2 = 4.2;
    limb(m, ...hipP, ...chP, r1, r2);
    const mid = [(hipP[0] + chP[0]) / 2, (hipP[1] + chP[1]) / 2 - (p.arch || 0)];
    ell(m, mid[0], mid[1], (r1 + r2) / 2);
    const bib = sin > 0.5 ? ell(newMask(), chP[0], chP[1] + 1, 2.6, 3) : null;
    const c = coat(...hipP, ...chP);
    paint(px, m, { pattern: (x, y, t) => (bib && bib[idx(OX + x, OY + y)] ? P.soft : c(x, y, t)) });
  } });
  const tp = tail.map(([f, s, u]) => G(at(hip[0] + f, s + shake, hip[1] + u)));
  items.push({ d: sin < -0.5 ? 99 : depth(hip[0], 0) - 1, draw: () => drawTail(px, tp) });
  const [hx, hy] = G(at(head[0], 0, head[1]));
  const back = sin < -0.5;
  items.push({ d: back ? -98 : 99, draw: () => drawHead(px, hx, hy - HEAD_IN.length / 2, {
    back, fx: dir === 'E' ? 3 : dir === 'SE' ? 2 : 0, fy: sin > 0.5 ? 1 : 0, lean: dir === 'S' || dir === 'N' ? 0 : -0.6, gx: dir === 'S' ? 0 : 1, ...face }) });
  items.sort((q, r) => q.d - r.d).forEach((i) => i.draw());
}

/* ---- seen from behind, and running at you, placed by hand ----
   From behind a cat is two ears, a round bottom, two hind feet and a tail standing clear of it all. */
const AWAY: Record<OyenMove, Away[]> = { // rump height, stretch from rump to head, hind feet, front paws showing, tail sway
  run: [
    { up: 7, st: 0, feet: [[-4, 0], [4, 1]], sway: 0 },
    { up: 8, st: 2, feet: [[-3, 1], [4, 0]], sway: 1 },
    { up: 10, st: 4, feet: [[-3, 1], [3, 0]], sole: 1, arms: 1, sway: 2 },
    { up: 11, st: 4, feet: [[-3, -1], [3, 0]], sole: 1, arms: 1, sway: 1 },
    { up: 11, st: 2, feet: [[-3, -2], [3, -3]], sole: 1, sway: 0 },
    { up: 9, st: 0, feet: [[-4, -2], [4, -1]], sway: -1 },
  ],
  crouch: [{ up: 7, st: -2, feet: [[-5, 0], [5, 0]], shake: -1.4, sway: -2 }, { up: 7, st: -2, feet: [[-5, 0], [5, 0]], shake: 1.4, sway: 3 }],
  pounce: [{ up: 10, st: 5, feet: [[-3, 2], [3, 1]], sole: 1, arms: 2, sway: 1 }, { up: 12, st: 0, feet: [[-4, -4], [4, -3]], sole: 1, sway: -1 }],
  skid: [{ up: 6, st: 1, feet: [[-6, 0], [6, 0]], sway: 3 }, { up: 6, st: 2, feet: [[-6, 0], [6, 0]], sway: 1 }],
};
function drawAway(px: Pixels, dir: Heading, p: Away) {
  const side = dir === 'NE' ? 1 : 0, shake = p.shake || 0;
  const st = side ? p.st : p.st * 0.5, ry = side ? -p.up : -Math.min(9, p.up); // straight up the screen he looks shorter
  const rx = Math.round(-4 * side + shake), cx = 2 * side, cy = ry - 5 - st, hx = cx + 3 * side, hy = cy - 4;
  const paw = (x1: number, y1: number, x2: number, y2: number, r: number) => {
    const m = limb(newMask(), Math.round(x1), Math.round(y1), x2, y2, r, 1);
    ell(m, x2, y2, 1.4, 1);
    paint(px, m, { shade: 0, light: P.base, pattern: (x, y) => ((x - x2) ** 2 + (y - y2) ** 2 < 4 ? P.soft : null) });
  };
  if (p.arms && side) paw(cx + 3, cy + 2, cx + 9, cy + 6 - p.arms * 2, 1); // a front paw reaching ahead
  drawHead(px, hx, hy - HEAD_IN.length / 2, { back: true, ears: 'perk' });
  const body = limb(newMask(), rx, ry, cx, cy, side ? 5.6 : 6, side ? 4.6 : 5);
  paint(px, body, { shade: 0, pattern: (x, y) => {
    const k = (y - ry) / (cy - ry || 1), off = Math.abs(x - (rx + (cx - rx) * k));
    return off > 2.6 && (y === ry - 4 || y === ry - 7) ? P.mark : null;
  } });
  p.feet.forEach(([fx, fy], i) => {
    const k = i ? 1 : -1, x = rx - Math.round(shake) + fx - side * (p.st > 2 ? 2 : 0);
    paw(rx + k * 3.6, ry + 2, x, fy, 1.6);
    if (p.sole) dot(px, x, fy, P.pink);
  });
  for (const k of [-1, 1]) {
    const m = ell(newMask(), rx + k * 3.4, ry + 1, 3.2, 3.4);
    paint(px, m, { shade: 1, crease: null, light: P.base, pattern: (x, y) => (y === ry && Math.abs(x - rx) > 4 ? P.mark : null) });
  }
  const sw = p.sway || 0;
  drawTail(px, side ? [[rx, ry - 2], [rx - 6, ry - 1], [rx - 10, ry - 4], [rx - 11 - sw * 0.4, ry - 10], [rx - 11 + sw, ry - 16]]
    : [[rx - 3, ry - 1], [rx - 9, ry - 1], [-14, ry - 5], [-15, ry - 11], [-15 + sw * 0.5, ry - 17]]); // out to the side, then straight up
}

const TOWARD: Toward[] = [
  { up: 0, front: [[-2, -2], [3, -3]], hind: [[-7, 0], [7, -1]] },
  { up: 2, front: [[-3, -4], [2, -3]], hind: [[-7, -1], [7, 0]] },
  { up: 3, front: [[-3, -1], [2, -2]], hind: [[-6, -5], [6, -4]] },
  { up: 2, front: [[-3, 1], [2, 0]], hind: [[-6, -6], [6, -5]] },
  { up: 0, front: [[-2, 1], [2, 1]], hind: [[-6, -4], [6, -5]] },
  { up: -1, front: [[-2, 0], [2, -1]], hind: [[-7, -2], [7, -3]] },
];
function drawToward(px: Pixels, p: Toward, tail: number, face: Face) {
  const cy = -9 - p.up, top = cy - HEAD_IN.length;
  drawTail(px, [[0, cy - 4], [1, top - 1], [1 + tail, top - 5], [2 + tail * 2, top - 9]]);
  p.hind.forEach(([x, y], i) => { // haunches and hind feet, half hidden behind the chest
    const k = i ? 1 : -1, m = ell(newMask(), k * 5, cy + 2, 3, 3.4);
    limb(m, k * 6, cy + 4, x, y, 1.4, 1);
    paint(px, m, { base: P.dark, light: P.dark, shade: 0, pattern: (a, b) => ((a - x) ** 2 + (b - y) ** 2 < 2.6 ? P.softDark : null) });
  });
  const bib = ell(newMask(), 0, cy + 2, 2.8, 3);
  paint(px, ell(newMask(), 0, cy + 1, 4.6, 4.4), { shade: 1, pattern: (x, y) => (bib[idx(OX + x, OY + y)] ? P.soft : null) });
  p.front.forEach(([x, y], i) => {
    const m = limb(newMask(), i ? 2 : -2, cy + 3, x, y, 1, 1);
    paint(px, m, { shade: 0, pattern: (a, b) => ((a - x) ** 2 + (b - y) ** 2 < 2.6 ? P.soft : null) });
  });
  drawHead(px, 0, top, { fy: 1, gx: 0, ...face });
}

/** Flat-out gallop, tail like a flag. Legs: front left, front right, hind left, hind right, as [swing, lift]. */
const GALLOP: Rig[] = [ // flat-out gallop, tail like a flag
  { hip: [-4, 8], chest: [4, 7], arch: 2, legs: [[-2, 1], [-3, 0], [5, 0], [4, 1]], head: [8, 12], tail: [[-2, 0, 1], [-6, 0, 3], [-8, 0, 6], [-11, 0, 6]] },
  { hip: [-5, 7], chest: [4, 9], arch: 1, legs: [[2, 3], [1, 4], [1, 0], [0, 0]], head: [8, 14], tail: [[-2, 0, 1], [-6, 0, 2], [-8, 0, 4], [-11, 0, 3]] },
  { hip: [-6, 8], chest: [5, 10], arch: 0, legs: [[6, 4], [5, 5], [-4, 1], [-5, 2]], head: [9, 15], tail: [[-2, 0, 0], [-5, 0, 1], [-8, 0, 1], [-11, 0, 0]] },
  { hip: [-6, 10], chest: [5, 9], arch: 0, legs: [[6, 1], [5, 3], [-5, 4], [-6, 5]], head: [9, 14], tail: [[-2, 0, 0], [-5, 0, 0], [-8, 0, 1], [-11, 0, 0]] },
  { hip: [-5, 10], chest: [4, 7], arch: 0, legs: [[2, 0], [3, 0], [-2, 5], [-3, 5]], head: [8, 12], tail: [[-2, 0, 1], [-5, 0, 3], [-7, 0, 5], [-10, 0, 6]] },
  { hip: [-4, 9], chest: [4, 6], arch: 1, legs: [[-1, 0], [0, 0], [3, 3], [2, 4]], head: [8, 11], tail: [[-2, 0, 1], [-5, 0, 4], [-7, 0, 7], [-10, 0, 8]] },
];

function drawMove(px: Pixels, name: OyenMove, f: number, dir: Heading) {
  const face: Face = { ears: 'flat', eyes: 'wide', mouth: 'smug' };
  if (dir === 'N' || dir === 'NE') return drawAway(px, dir, AWAY[name][f]);
  if (name === 'run') return dir === 'S' ? drawToward(px, TOWARD[f], f % 3 - 1, face) : drawRig(px, dir, { ...GALLOP[f], face });
  if (name === 'crouch') { // chest down, bottom up, wiggle
    const w = f % 2 ? 1.6 : -1.6;
    return drawRig(px, dir, { low: true, hip: [-5, 8], chest: [3, 4], shake: w, legs: [[4, 0], [4, 0], [2, 0], [2, 0]], head: [7, 8],
      tail: [[-2, 0, 2], [-4, w, 5], [-5, w * 2, 8], [-6, w * 2.5, 10]], face: { ...face, lean: 0 } });
  }
  if (name === 'pounce') return drawRig(px, dir, f
    ? { hip: [-5, 11], chest: [5, 7], arch: 1, legs: [[4, 1], [5, 0], [-3, 6], [-4, 7]], head: [9, 11], tail: [[-2, 0, 2], [-4, 0, 5], [-4, 0, 9], [-7, 0, 11]], face: { ears: 'flat', eyes: 'wide' } }
    : { hip: [-6, 7], chest: [4, 11], legs: [[5, 9], [4, 8], [-4, 0], [-5, 1]], head: [8, 17], tail: [[-2, 0, -1], [-5, 0, -1], [-7, 0, 1], [-10, 0, 2]], face: { ears: 'perk', eyes: 'wide', mouth: 'small' } });
  // skid: all brakes
  return drawRig(px, dir, { hip: [-5, 5], chest: [3, 8], legs: [[6, 0], [5, 1], [6, 0], [5, 0]], head: [5, 14 + f % 2],
    tail: [[-2, 0, 2], [-3, 0, 6], [-1, 0, 9], [-3, 0, 12]], face: { ears: 'perk', eyes: 'wide', mouth: 'small', lean: dir === 'S' ? 0 : 0.6 } });
}

const LOOKS: Record<Exclude<OyenPose, "sleep" | "ride" | "lean" | "elbow" | "flat">, (f: number, gx: number, gy: number) => Sit> = {
  sit: (f, gx, gy) => ({ tail: f % 4, face: { eyes: 'half', mouth: 'smug', gx, gy, fx: gx * 2, fy: gy } }),
  blink: (f, gx, gy) => ({ tail: f % 4, face: { eyes: 'line', mouth: 'smug', fx: gx * 2, fy: gy } }),
  notice: (f, gx, gy) => ({ tail: 2, dip: -1, face: { ears: 'perk', eyes: 'wide', gx, gy, fx: gx * 2, fy: gy } }),
  proud: (f, gx) => ({ tail: f % 4, dip: -1, face: { eyes: 'half', mouth: 'smug', fx: gx, fy: -1, gx } }),
  yawn: (f) => ({ tail: 0, dip: f === 1 ? -1 : 0, face: { ears: f ? 'flat' : 'up', eyes: f ? 'tight' : 'line', mouth: f === 1 ? 'yawn' : 'small', fy: f === 1 ? -2 : -1 } }),
  wash: (f) => {
    const hy = -HEAD_LIFT, up = f % 2;
    return f < 4
      ? { tail: f % 4, dip: 1, paw: { side: 1, sx: 3, sy: hy + 3, x: 3, y: hy - 1 - up }, face: { eyes: 'shut', fx: 2, fy: 1, tongue: !up, mouth: 'shut' } }
      : { tail: 1, dip: 1, paw: { side: 1, sx: 4, sy: hy + 2, x: (HEAD_WIDTH - 1) / 2 - 1 - up, y: hy - 7 + up * 3 }, face: { eyes: 'shut', fx: 1, fy: 1 } };
  },
  bat: (f, gx, gy) => ({ tail: f % 2 ? 1 : 0, face: { ears: 'perk', eyes: 'wide', gx: 1, gy, fx: 2, fy: gy },
    paw: f % 2 ? { side: 1, sx: 4, sy: -6, x: 13, y: -13 } : { side: 1, sx: 4, sy: -6, x: 10, y: -7 } }),
  love: (f) => ({ tail: f % 4, dip: f % 2, face: { eyes: 'happy', blush: true, mouth: 'shut' } }),
  // Under Buddy's hand: ears down, head pressed low, then pushing back up for more.
  petted: (f) => ({ tail: f % 2 ? 2 : 0, dip: f % 2 ? 0 : 2, face: { ears: 'flat', eyes: 'happy', blush: true, mouth: 'smug', fy: f % 2 ? -1 : 0 } }),
  huff: (f) => ({ tail: f % 2 ? 3 : 0, face: { ears: 'flat', eyes: 'angry', mouth: 'flat', fx: -2, gx: 1 } }),
};

const isMove = (name: OyenMove | OyenPose): name is OyenMove => name === "run" || name === "crouch" || name === "pounce" || name === "skid";
const cache = new Map<string, { canvas: HTMLCanvasElement; head: Point }>();

/**
 * One frame of Oyen as a small canvas. Frames are drawn once and kept.
 * `dir` matters for moves only. `gx` and `gy` (-1, 0 or 1) say where he looks when he sits.
 */
export function oyenFrame(name: OyenMove | OyenPose, f = 0, dir: Heading = "S", gx = 0, gy = 0): HTMLCanvasElement {
  return frame(name, f, dir, gx, gy).canvas;
}
/** The middle of the top row of his head in that frame. (0,0) is the ground between his paws. */
export function oyenHead(name: OyenMove | OyenPose, f = 0, dir: Heading = "S", gx = 0, gy = 0): Point {
  return frame(name, f, dir, gx, gy).head;
}
function frame(name: OyenMove | OyenPose, f: number, dir: Heading, gx: number, gy: number) {
  f = ((Math.floor(f) % OYEN_FRAMES[name]) + OYEN_FRAMES[name]) % OYEN_FRAMES[name];
  const key = `${name}|${f}|${dir}|${gx}|${gy}`;
  const ready = cache.get(key);
  if (ready) return ready;
  const px: Pixels = new Array(GW * GH).fill(0);
  if (name === "sleep") drawSleep(px, f);
  else if (name === "flat") drawFlat(px, f);
  else if (name === "ride" || name === "lean") drawRide(px, f, name === "lean");
  else if (name === "elbow") stamp(px, ELBOW[f], 3, -1 - ELBOW_UP);
  else if (isMove(name)) drawMove(px, name, f, dir);
  else drawSit(px, LOOKS[name](f, gx, gy));
  outline(px, P.line);
  const canvas = document.createElement("canvas");
  canvas.width = GW;
  canvas.height = GH;
  const g = canvas.getContext("2d")!;
  px.forEach((colour, i) => {
    if (!colour) return;
    g.fillStyle = colour;
    g.fillRect(i % GW, Math.floor(i / GW), 1, 1);
  });
  const made = { canvas, head: px.head! };
  cache.set(key, made);
  return made;
}

/** Draws a frame with his paws on (x, y), `scale` screen pixels to each drawn pixel. */
export function drawOyen(g: CanvasRenderingContext2D, frame: HTMLCanvasElement, x: number, y: number, scale: number, flip = false) {
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(x, y);
  if (flip) g.scale(-1, 1);
  g.drawImage(frame, -OYEN.footX * scale, -OYEN.footY * scale, GW * scale, GH * scale);
  g.restore();
}
