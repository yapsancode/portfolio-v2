/**
 * Buddy: a small marble man leaning on the lump that broke off the big statue's shoulder.
 * His right hand can leave with Oyen, so it is a drawing of its own.
 *
 * Every pixel is placed by hand, on pixels of the same size as Oyen's. One letter is one pixel:
 * w l m d k go from near-white marble to a deep seam, g and b are the gold of the mend.
 * The light comes from the top left. Nothing is ever rotated or scaled: a new angle is a new drawing.
 *
 * (0,0) is the ground between his feet and negative y is up.
 */

/** What his head and the arm he leans on do. */
export type Body = "lean" | "off" | "drop" | "bow" | "up" | "sky" | "right" | "you" | "talk";
export type Look = "cat" | "away" | "shut" | "wrist" | "left" | "right" | "up" | "upleft" | "upright" | "you";
export type Say = "flat" | "small" | "open";
/** His right arm: `rest` to `up` are for patting, `back` is a little too short, `low` is on Oyen's belly, `rock` lies beside him. */
export type Arm = "rest" | "press" | "slide" | "back" | "up" | "low" | "half" | "rock";
export type HandView = "flat" | "tap" | "up" | "side" | "behind" | "over" | "hang";
export type Pose = {
  body: Body; look: Look; say: Say; arm: Arm;
  /** Null while it is out with Oyen. */
  hand: HandView | null;
  /** Moves the whole arm up by a pixel. */
  lift: number;
};
/** One colour for each cell of the grid, or 0 where nothing is drawn. */
export type Pixels = (string | 0)[];
type Point = [number, number];
type Part = { x: number; y: number; rows: string[] };
type Dot = (x: number, y: number, colour: string) => void;
type Head = {
  /** Dark ellipses under the curls: middle and radius. */
  caps: [number, number, number, number][];
  face: Part;
  curls: [string[], number, number][];
  eyes: (on: Dot, look: Look) => void;
};

const GW = 88, GH = 84, OX = 50, OY = 74;
/** Grid size, and the cell that stands on the ground. */
export const BUDDY = { width: GW, height: GH, footX: OX, footY: OY } as const;
export const MARBLE = { w: "#fdfbf5", l: "#d6d8e1", m: "#a0a3b5", d: "#696c80", k: "#383a50", o: "#17171f", g: "#ffc23d", b: "#a8660f" } as const;
/** Pupils and the open mouth. */
export const INK = "#15131f";
const P = MARBLE;

/* ---- brushes ---- */
const newPixels = (): Pixels => new Array(GW * GH).fill(0);
function dot(px: Pixels, x: number, y: number, colour: string) {
  const i = x + OX, j = y + OY;
  if (i >= 0 && j >= 0 && i < GW && j < GH) px[j * GW + i] = colour;
}
/** Paints rows of letters with their top left corner on (x, y). */
function stamp(px: Pixels, rows: string[], x: number, y: number, flip = false) {
  rows.forEach((row, j) => [...row].forEach((letter, i) => {
    if (letter !== ".") dot(px, x + (flip ? row.length - 1 - i : i), y + j, P[letter as keyof typeof P]);
  }));
}
const put = (px: Pixels, part: Part) => stamp(px, part.rows, part.x, part.y);
function ellipse(px: Pixels, cx: number, cy: number, rx: number, ry: number, colour: string) {
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++)
    if (((x - cx) / (rx + 0.25)) ** 2 + ((y - cy) / (ry + 0.25)) ** 2 <= 1) dot(px, x, y, colour);
}
/** One dark pixel all the way round. Not under the soles, or he floats. */
function outline(px: Pixels, floats = false) {
  const edge: number[] = [], rows = floats ? GH : OY + 1;
  for (let y = 0; y < rows; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x;
    if (!px[i] && ((x && px[i - 1]) || (x < GW - 1 && px[i + 1]) || (y && px[i - GW]) || (y < GH - 1 && px[i + GW]))) edge.push(i);
  }
  for (const i of edge) px[i] = P.o;
}

/* ---- his body ---- */
/** What is left of his father's shoulder: a few flat facets with chisel marks. On the right is the ledge he leans on. */
const ROCK: Part = { x: -19, y: -22, rows: [
  "............................lllllllllllgl.....",
  "...........................llllllllllllglll...",
  "..........................lllllllllllllglll...",
  ".........ll................mddddddddddgdddd...",
  ".......llmml...............mdddddddddgddd.....",
  ".......mmmmml............l.dmddddddddgddd.....",
  "......mmmmmmll..........lldddmddddkddbdddd....",
  ".....mmmmmmmmll.........lddddmdddkdddbdddd....",
  ".....mmmmmmmmmlll...ll.llddddmddkddddddbddd...",
  ".....mmmmmmmmmldlllllllldddddmdddddddddbdddd..",
  ".....mmmmdmmmmmldddddddddkddddmddddddkbddddd..",
  ".....mmmdmmmmmmldddddddddkddddmddddkkkbkkkkk..",
  ".....mmdmmmdmmmldddddkddddddddmdkkkkkkkkkkkk..",
  ".....mmmmmdmmmmlddddkddddddddmkkkkkkkkkkkkk...",
  "......mmmdmmmmmmlddkdddkddddmkkkkkkkkkkkkkk...",
  "......mmdmmmmmmmldddddkdddddmkkkkkkkkkdkkk....",
  "....mmmmmmmmmmmmlddddkdddddmkkkkkdkkkdkkkk....",
  "...mmmmmdmmmmmmmddddkddddddmkkkkdkkkdkkkkkk...",
  ".mmmmmmdmmmmmmmmdddddddddddmkkkdkkkkkkkkkkkm..",
  ".mmmmmdmmmmmmmmddddddddddddmkkkkkkkkkdkkkkkk..",
  ".mmmmmmmmmmmmmmdddddddddddmkkkkkkkkkdkkkkkkk..",
  "..mmmmmmmmmmmmddddddddddddmkkkkkkkkkkkkkkkk...",
  "..mmmmmmmmmmmmdddddddddddmkkkkkkkkkkkkkkkkkk.."] };
/** Leaning: the elbow pushes the left shoulder up, the right one hangs. */
const CHEST_LEAN: Part = { x: -11, y: -30, rows: [
  "...............dkk............",
  "...........mmdddkk............",
  ".......lwwllmmmddm............",
  "....lwwwwwllllmmmml...........",
  "...lwwwwwwwwllllmmll..........",
  "...wwwwwwwwwlllllmllmm........",
  "...wwwwwwwwllllllmmlmmmd......",
  "...lwwwwwwlllllllmmmmmdddd....",
  "....llwwllmlllllmmmmddddddk...",
  ".....mmmmddmmmmmmddddddkkkk...",
  ".....lwlllmmlllllmmdd.........",
  "......wwlllmllllmmmd..........",
  "......wwlllmlllmmmdd..........",
  "......lwlllmlllmmmd...........",
  "......mllllmlllmmdd...........",
  "......lmlllmllmmdd............",
  ".......mmllmllmmd.............",
  "........mmmmmmdd.............."] };
/** Sitting up: the shoulders are level and the neck is long again. */
const CHEST_UP: Part = { x: -11, y: -32, rows: [
  "........mddkkkkkd..........",
  "........lmddkkkdd..........",
  "........lllmddddm..........",
  ".....lwwwllllmmmmmmll......",
  "...lwwwwwwwlllmmmlllllmm...",
  "..lwwwwwwwwwllllmmllllmmd..",
  "..wwwwwwwwwwlllllmllllmmd..",
  "..wwwwwwwwwlllllllmllmmdd..",
  "..wwwwwwwwwlllllllmmmmdd...",
  "...lwwwwwllllllllmmmmddd...",
  "....llllmmllllllmmmdddd....",
  "....mmmmmddmmmmmddddd......",
  ".....wlllmmllllmmdd........",
  ".....wwlllmllllmmd.........",
  ".....lwlllmlllmmdd.........",
  "......llllmlllmmd..........",
  "......mlllmlllmdd..........",
  "......lmllmllmmd...........",
  ".......mmlmllmmd...........",
  "........mmmmmdd............"] };
/** The neck while his cheek is on its way up from the fist. */
const NECK: Part = { x: -3, y: -33, rows: ["mddkkkk", "mddkkkkd", "lmddkkkd", ".mddkkd."] };

/* ---- heads ----
   All of them are the family face of the big statue: straight nose, one flat mouth, tight curls.
   What he feels is in his pupils and lids. He never smiles. */
const c3 = ["lwm", "wkd", ".dd"], c4 = ["lwl.", "wkmm", "lmkd", ".mdd"];
const c5 = [".lwl.", "lwwlm", "lwkmd", "lmkdd", ".mdd."], c5f = [".lww.", "lwllm", "wlkkm", "lmkdm", ".mmd."];
const c6 = [".lwwl.", "lwwllm", "wwkkmd", "wlmkkd", "lmmkdd", ".mddd."], c6f = [".lwww.", "lwlllm", "wlkkmm", "llkmkd", "lmmmdd", ".mddd."];
/** The family face with its cheek on a fist. The head leans to the right, so the near eye sits one lower than the far one. */
const LEANING: Head = {
  caps: [[12, 6, 9, 7], [15, 9, 6, 6]], face: { x: 2, y: 5, rows: [
  "....lwwwwwwllm.....",
  "...wwwwwwwwwllm....",
  "...wwwwwwwwwllm....",
  "..lwwwllllllllm....",
  "..kkwwmlllllllm....",
  "..wwwwmkkkkklll....",
  "..wwwwmwwwwwlll....",
  "..mwwwmwwwwwlll....",
  ".wwwwmddmmmmllm....",
  "wwwwwmdwwlllllm....",
  "wwwwmmdllllllmm....",
  ".dddddlllllllmm....",
  ".wwllllllllllm.....",
  ".lkkkkkkllllmm.....",
  ".wwwlllllllmm......",
  ".wllllllllmmd......",
  "..llllllmmdd.......",
  "...mmmmddd........."] },
  curls: [[c5, 14, 14], [c5f, 16, 10], [c5, 18, 6], [c6, 14, 1], [c6f, 9, -1], [c5, 5, 0], [c5f, 2, 3], [c5, 7, 3], [c5f, 11, 4], [c4, 15, 6]],
  /** Bored: lids half down, looking at the cat or away from it. */
  eyes(on, look) {
    const white = look === "shut" ? P.k : P.w, pupil = look === "cat" ? 9 : look === "away" ? 12 : 0;
    for (const i of [4, 5]) { on(i, 10, P.l); on(i, 11, white); }
    for (let i = 9; i <= 13; i++) { on(i, 11, P.l); on(i, 12, white); }
    if (pupil) { on(pupil > 10 ? 5 : 4, 11, INK); on(pupil, 12, INK); on(pupil + 1, 12, INK); }
  },
};
/** Three quarters to the left, with a level chin. */
const TURNED: Head = {
  caps: [[10, 7, 9, 7], [13, 10, 6, 6]], face: { x: 1, y: 6, rows: [
  "...lwwwwwwllm.....",
  "..wwwwwwwwwllm....",
  "..wwwwwwwwwllm....",
  "..lwwwllllllll....",
  "..kkwwmkkkkkll....",
  "..wwwwmwwwwwll....",
  "..wwwwmwwwwwll....",
  "..mwwwmdmmmmll....",
  "..wwwwmdwwllll....",
  ".wwwwwmdwllllm....",
  ".wwwwmmdllllllm...",
  "..dddddllllllmm...",
  "..wwlllllllllm....",
  "..lkkkkkkllllm....",
  "...wwwlllllmm.....",
  "...wllllllmmd.....",
  "....lllmmmdd......",
  ".....mmddd........"] },
  curls: [[c5, 13, 15], [c5f, 15, 11], [c5, 16, 7], [c6, 12, 2], [c6f, 7, 0], [c5, 3, 1], [c5f, 0, 4], [c5, 5, 4], [c5f, 9, 5], [c4, 13, 7]],
  eyes(on, look) {
    const [near, far] = look === "you" ? [10, 4] : [8, 3];
    for (const j of [11, 12]) {
      for (const i of [3, 4, 8, 9, 10, 11, 12]) on(i, j, P.w);
      if (j === 11 || look !== "upleft") for (const i of [near, near + 1, far]) on(i, j, INK);
    }
  },
};
/** The same face straight on, for looking at the visitor. */
const FACING: Head = {
  caps: [[11, 6, 8, 6], [11, 9, 8, 4]], face: { x: 4, y: 6, rows: [
  "..lwwwwwwwwll.",
  ".lwwwwwwwwwlll",
  ".wwwwwwwwwwllm",
  ".llwwwwwwllllm",
  ".kkkkwwwmkkkkm",
  ".llllwwwmllllm",
  ".wwwwwwwmwwwwm",
  ".mmmlwwwmmmmmm",
  ".wwllwwwmdllmm",
  ".wwlwwwwmdllmm",
  ".lwlwwwwmmdlmm",
  "..lldddddddlmd",
  "..lllllllllmmd",
  "...lkkkkkklmd.",
  "...llwwwllmmd.",
  "....llwllmmd..",
  "....lllllmmd..",
  ".....mmmdd...."] },
  curls: [[c3, 1, 11], [c3, 18, 11], [c4, 0, 7], [c4, 17, 7], [c5, 15, 3], [c6f, 5, 0], [c6, 10, 0], [c5f, 1, 3], [c5, 5, 5], [c5f, 9, 5], [c4, 13, 6]],
  /** Wide open, straight at you. */
  eyes(on) {
    for (const i of [5, 6, 7, 8, 13, 14, 15, 16]) { const c = [6, 7, 14, 15].includes(i) ? INK : P.w; on(i, 11, c); on(i, 12, c); }
  },
};
/** Chin on his chest, looking down at his own wrist. More curls, less face. */
const BOWED: Head = {
  caps: [[10, 8, 10, 7], [13, 11, 7, 6]], face: { x: 1, y: 8, rows: [
  "...lwwwwwwllm.....",
  "..lwwwwwwwwllm....",
  "..lwwwllllllll....",
  "..kkwwmkkkkkll....",
  "..llwwmlllllll....",
  "..wwwwmwwwwwll....",
  "..mwwwmdmmmmll....",
  "..wwwwmdwwllll....",
  ".wwwwwmdwllllm....",
  ".wwwwwmdlllllmm...",
  "..wwwmddllllmmm...",
  "..dddddlllllmm....",
  "..lkkkkkkllmmd....",
  "...llllllmmmd.....",
  "....mmmmmddd......"] },
  curls: [[c5, 13, 16], [c5f, 16, 12], [c5, 17, 8], [c6, 13, 3], [c6f, 7, 0], [c5, 2, 2], [c5f, -1, 5], [c5, 4, 5], [c5f, 9, 6], [c4, 14, 8]],
  /** Lids open, pupils in the lower left corner. */
  eyes(on) { for (const i of [3, 4]) on(i, 13, P.w); for (let i = 8; i <= 12; i++) on(i, 13, P.w); on(3, 13, INK); on(8, 13, INK); on(9, 13, INK); on(8, 14, INK); on(3, 14, INK); },
};
/** Head in his neck, looking at something straight above him. */
const SKYWARD: Head = {
  caps: [[11, 7, 8, 6], [11, 9, 9, 3]], face: { x: 4, y: 5, rows: [
  "..lwwwwwwwwll.",
  ".ddddwwwmddddm",
  ".wwwwwwwmwwwwm",
  ".wwwwwwwmwwwwm",
  ".wwwwwwwmwwwwm",
  ".mmmlwwwmmmmmm",
  ".wwlwwwwwmllmm",
  ".lwlmkddkmdlmm",
  "..llllllllllmd",
  "..llkkkkkklmmd",
  "..llwwwlllllmd",
  "..wwwwwwlllmmd",
  "..lwwwwwlllmmd",
  "..mllllllmmmd.",
  "...mmmmmmmddd.",
  "...kddddddddk.",
  "...kkddddkkkk.",
  "...mkkddkkkkd."] },
  curls: [[c3, 1, 10], [c3, 18, 10], [c4, 0, 6], [c4, 17, 6], [c5, 15, 2], [c6f, 5, -1], [c6, 10, -1], [c5f, 1, 2], [c4, 6, 3], [c4, 11, 3]],
  eyes(on, look) { const by = look === "upright" ? 1 : look === "upleft" ? -1 : 0; for (const i of [6, 7, 14, 15]) on(i + by, 7, INK); },
};
/** Three quarters to the right. The light still comes from the left, so now it falls on his cheek. */
const RIGHTWARD: Head = {
  caps: [[10, 7, 8, 7], [8, 10, 6, 6]], face: { x: 3, y: 6, rows: [
  "....lwwwwwlllm....",
  "...lwwwwwwwlllm...",
  "...lwwwwwwwlllm...",
  "...llwwwwwwwllm...",
  "...llkkkkkwwmkk...",
  "...llwwwwwwwmww...",
  "...llwwwwwwwmww...",
  "...lllmmmwwwdmm...",
  "...llwwwlwwwwdm...",
  "...mllllwwwwwld...",
  "..mmllllmwwwwld...",
  "..mmlllllddddd....",
  "...mmlllllllll....",
  "...mmllkkkkkkm....",
  "....mmlllllll.....",
  "....dmmlllllm.....",
  ".....ddmmmmm......",
  ".......dddm......."] },
  curls: [[c5f, 4, 15], [c5, 2, 11], [c5f, 1, 7], [c6f, 4, 2], [c6, 9, 0], [c5f, 14, 1], [c5, 17, 4], [c5f, 12, 4], [c5, 8, 5], [c4, 5, 7]],
  eyes(on, look) { const up = look === "upright"; for (const j of up ? [11] : [11, 12]) { on(12, j, INK); on(11, j, INK); on(17, j, INK); } },
};
/** A head with its top left corner on (x, y): a dark cap, the face, the eyes, then the curls. */
function head(px: Pixels, { caps, face, curls, eyes }: Head, x: number, y: number, look: Look) {
  for (const [cx, cy, rx, ry] of caps) ellipse(px, x + cx, y + cy, rx, ry, P.k);
  stamp(px, face.rows, x + face.x, y + face.y);
  eyes((i, j, colour) => dot(px, x + i, y + j, colour), look);
  for (const [curl, cx, cy] of curls) stamp(px, curl, x + cx, y + cy);
}
/** Straight on, with a mouth that can move. */
function faceYou(px: Pixels, look: Look, say: Say) {
  const x = -11, y = -55, line = (from: number, to: number, j: number, colour: string) => { for (let i = from; i <= to; i++) dot(px, x + i, y + j, colour); };
  head(px, FACING, x, y, look);
  if (say === "open") { line(8, 12, 19, INK); line(8, 12, 20, INK); line(9, 11, 21, P.m); }
  if (say === "small") { line(7, 13, 19, P.l); line(9, 10, 19, INK); line(9, 10, 20, INK); }
}

/* ---- arms and hands ---- */
/** The left arm. `cheek`: elbow on the ledge, fist under his cheekbone. `folded`: lying on the ledge, fingers over the edge. `out`: held out to the visitor. */
const LEFT: Record<"cheek" | "folded" | "out", Part> = {
  cheek: { x: 6, y: -37, rows: [
    "..lwlwl.........",
    ".wwdwwdl........",
    "lwwdwwdwl.......",
    "wwwwwdwwm.......",
    "lwwwwwwlm.......",
    ".lwwwlllmd......",
    "...lwwllmd......",
    "....lwwlmd......",
    ".....lwwlmd.....",
    "......lwwlmd....",
    ".......lwwlmd...",
    "........lwwlmd..",
    ".........lwwlmd.",
    ".........lwwllmd",
    "..........lwwlmd",
    "..........lwwlmd",
    "...........lwlmd"] },
  folded: { x: 6, y: -28, rows: [
    "....lll...........",
    "....lwwll.........",
    "....mlwwwll.......",
    ".....mmlwwwll.....",
    ".......mmlwwwlm...",
    ".....lwwwwwwwwlm..",
    "...lwwwwwwwwwwlm..",
    "...wwwwwwlllllmm..",
    "..lwwwwwlmmmmmd...",
    "..wwdwwdwwl.......",
    "..wwdwwdwwl.......",
    "..wwdwwdwl........",
    "..wl.wl.l........."] },
  out: { x: 6, y: -29, rows: [
    "...............ww......",
    "..............lwl......",
    ".............lwwl..wwl.",
    ".ll........lwwwwlwwwl..",
    "wwwll....lwwwwwwwwwwwwl",
    "wwwwwwlwwwwwwwwwwll....",
    "lwwwwwwwwwwlllwwwwwwwl.",
    ".mlwwwwwwllmmmllwwl....",
    "..mmllllmmd..dmmm......",
    "....mmmdd.............."] },
};
/** The right arm, up to the wrist. The shoulder stays, the elbow and the wrist move. `half`: halfway between Oyen and the rock. */
const ARM: Record<Arm, { y: number; rows: string[] }> = {
  rest: { y: -28, rows: [
    ".lww........lwwl.",
    "wwwwl.....lwwwwl.",
    "wwwwwl....wwwwwl.",
    "wwwwwwl..lwwwwll.",
    "wwwwwwwl.wwwwwlm.",
    "mlwwwwwwlwwwwllm.",
    ".mlwwwwwwwwwwlm..",
    "...mlwwwwwwwllm..",
    ".....mlwwwwllm...",
    ".......mlllmm....",
    ".........mmd....."] },
  press: { y: -28, rows: [
    "............lwwl.",
    "..........lwwwwl.",
    "lwwl......wwwwwl.",
    "wwwwwl...lwwwwll.",
    "wwwwwwwl.wwwwwlm.",
    "wwwwwwwwlwwwwllm.",
    "mlwwwwwwwwwwwlm..",
    ".mmlwwwwwwwwllm..",
    "....mmlwwwwllm...",
    "......mmlllmm....",
    ".........mmd....."] },
  slide: { y: -28, rows: [
    "............lwwl.",
    "..........lwwwwl.",
    "..lwwl....wwwwwl.",
    "..wwwwwl.lwwwwll.",
    "..wwwwwwlwwwwwlm.",
    "..wwwwwwwwwwwllm.",
    "..mlwwwwwwwwwlm..",
    "...mmlwwwwwwllm..",
    ".....mmlwwwllm...",
    ".......mlllmm....",
    ".........mmd....."] },
  back: { y: -28, rows: [
    "............lwwl.",
    "..........lwwwwl.",
    "....lwwl..wwwwwl.",
    "....wwwwllwwwwll.",
    "....wwwwwwwwwwlm.",
    "....wwwwwwwwwllm.",
    "....mlwwwwwwwlm..",
    ".....mlwwwwwllm..",
    ".......mlwwllm...",
    "........mllmm....",
    ".........mmd....."] },
  up: { y: -29, rows: [
    ".lwl.............",
    "wwwwl.......lwwl.",
    "wwwwwl....lwwwwl.",
    "wwwwwwl...wwwwwl.",
    "wwwwwwwl.lwwwwll.",
    "mlwwwwwwlwwwwwlm.",
    ".mlwwwwwwwwwwllm.",
    "...mlwwwwwwwwlm..",
    ".....mlwwwwwllm..",
    ".......mlllllm...",
    ".........mmmd...."] },
  low: { y: -28, rows: [
    "............lwwl.",
    "..........lwwwwl.",
    "..........wwwwwl.",
    ".........lwwwwll.",
    ".........wwwwwlm.",
    "........lwwwwllm.",
    "........wwwwwlm..",
    ".......lwwwwllm..",
    ".......wwwwwlm...",
    "......lwwwwllm...",
    "......wwwwwlm....",
    "......wwwwllm....",
    ".....lwwwwlm.....",
    ".....wwwwllm.....",
    ".....mwwwlm......",
    "......mmmm......."] },
  half: { y: -28, rows: [
    "............lwwl.",
    "..........lwwwwl.",
    "..........wwwwwl.",
    "..........wwwwwlm",
    "..........wwwwwlm",
    "..........wwwwwlm",
    "..........lwwwllm",
    "..........mlwwlm.",
    "...........mllm..",
    "............mm..."] },
  rock: { y: -28, rows: [
    "............lwwl........",
    "..........lwwwwl........",
    "..........wwwwwl........",
    "..........wwwwll........",
    "..........wwwwlm........",
    ".........lwwwllm........",
    ".........wwwwllm........",
    ".........wwwwlm.........",
    "........lwwwwlmlwwl.....",
    "........wwwwwwwwwwwwl...",
    "........lwwwwwwwwwwwl...",
    "........mlwwwwwllllmm...",
    ".........mmmmmmmmdd....."] },
};
/** The right hand, about as long as his face is high, like a real one. (0, 0) is between Oyen's ears, on the top row of his head.
    Raised or seen from behind it is often alone out there, so its fingers are spread: small as it is, it must read as a hand at once. */
const HAND: Record<HandView, Part> = {
  flat: { x: -8, y: -6, rows: [
    ".....lwwwl....",
    "..lwwwwwwwwgl.",
    ".wwwwwwwwwwgm.",
    ".mddlwwwwwlgm.",
    "wwwwwwwwwllbm.",
    "mlllwwwwllmb..",
    ".mddlwwllm....",
    ".lwwwwllm.....",
    "..mm.wwl......",
    ".....llm......"] },
  tap: { x: -8, y: -8, rows: [
    "......lwwl....",
    "...lwwwwwwwgl.",
    "..wwwwwwwwwgm.",
    ".wwldwwwwwlgm.",
    ".wldwwwwwllbm.",
    "wwdwwlwwllmb..",
    "ld.wwdwllm....",
    "...wldwwl.....",
    "...l.wwm......",
    ".....lm......."] },
  up: { x: -8, y: -11, rows: [
    "....lw........",
    "....ww.lw.....",
    "lw..ww.ww.....",
    "ww..ww.ww.lw..",
    ".ww.wwlwwlww..",
    "..wwwwwwwwwl..",
    "...wwwwwwwwg..",
    "wl.lwwwwwwwggl",
    "wwwwwwwwwwlgbm",
    ".mlwwwwwllbbm.",
    "....llllmm...."] },
  side: { x: -8, y: -7, rows: [
    "..lw..........",
    "..lwwl.lwwl...",
    "lw..wwwwwwwgl.",
    "wwwlwwwwwwwgm.",
    ".mdlwwwwwwlgm.",
    "wwwwwwwwwllbm.",
    "lllwwwwwllmb..",
    "...mlwwwlm....",
    "....wwwlm.....",
    "....wwl.......",
    "....lm........"] },
  behind: { x: -8, y: -9, rows: [
    ".....lw.......",
    ".lw..ww.lw....",
    ".ww..ww.ww....",
    "..ww.wwwww....",
    "..lwwwwwww....",
    "lw.lwwwwwwl...",
    "wwwwwwwwwwwg..",
    ".lwwwwwwwwggl.",
    "...lwwwwwlgbm.",
    "....wwwllgbbm.",
    "...ww..mmbm...",
    "...l.........."] },
  over: { x: -8, y: -6, rows: [
    ".....lwwwl....",
    ".lwwwwwwwwwgl.",
    "lwwwwwwwwwwwgm",
    "wwdddlwwwwwlgm",
    "wwwwwwwwwwllbm",
    "mddddwwwwllmb.",
    ".wwwwwwwllm...",
    ".llllwwllm....",
    "...mm.mmm....."] },
  hang: { x: -1, y: -1, rows: [
    ".gl.......",
    "lgwwwl....",
    "mgwwwwwl..",
    "mbwwwwwwl.",
    ".blwwwwwwm",
    "...wwlwwlm",
    "...wwmwwm.",
    "...wl.wl..",
    "...l..l..."] },
};
/** Where the hand sits at the end of each arm, and where the flat break shows when it is somewhere else. */
export const WRIST: Record<Arm, { hand: Point; cut: Point }> = {
  rest: { hand: [-25, -22], cut: [-22, -28] }, press: { hand: [-25, -20], cut: [-22, -26] }, slide: { hand: [-23, -20], cut: [-20, -26] }, back: { hand: [-21, -20], cut: [-18, -26] },
  up: { hand: [-25, -26], cut: [-22, -30] }, low: { hand: [-18, -11], cut: [-14, -16] }, half: { hand: [-15, -19], cut: [-12, -25] }, rock: { hand: [0, -20], cut: [0, -21] },
};
/** The break: flat, clean, one tone darker, with the gold pin that held the hand. */
const CUT = [".mmd", "mmmd", "mggd", "mggd", "mmmd", ".ddd"];

const BODIES: Record<Body, (px: Pixels, look: Look, say: Say) => void> = {
  lean(px, look) { put(px, CHEST_LEAN); put(px, ROCK); head(px, LEANING, -8, -52, look); put(px, LEFT.cheek); },
  off(px, look) { put(px, NECK); put(px, CHEST_LEAN); put(px, ROCK); head(px, LEANING, -10, -54, look); put(px, LEFT.cheek); },
  drop(px, look) { put(px, CHEST_LEAN); put(px, ROCK); head(px, LEANING, -9, -50, look); put(px, LEFT.out); },
  bow(px, look) { put(px, CHEST_LEAN); put(px, ROCK); head(px, BOWED, -13, -51, look); put(px, LEFT.folded); },
  up(px, look) { put(px, CHEST_UP); put(px, ROCK); head(px, TURNED, -10, -55, look); put(px, LEFT.folded); },
  sky(px, look) { put(px, CHEST_UP); put(px, ROCK); head(px, SKYWARD, -11, -55, look); put(px, LEFT.folded); },
  right(px, look) { put(px, CHEST_UP); put(px, ROCK); head(px, RIGHTWARD, -11, -55, look); put(px, LEFT.folded); },
  you(px, look, say) { put(px, CHEST_UP); put(px, ROCK); faceYou(px, look, say); put(px, LEFT.folded); },
  talk(px, look, say) { put(px, CHEST_UP); put(px, ROCK); faceYou(px, look, say); put(px, LEFT.out); },
};
/** Where his right arm lies on his own body, its black outline becomes a soft seam. */
const SEAM: Record<string, string> = { [P.w]: P.m, [P.l]: P.d, [P.m]: P.d, [P.d]: P.k, [P.k]: P.o };

/** Mirrored round Oyen's middle, so the hand stays between his ears. */
function placeHand(px: Pixels, view: HandView, x: number, y: number, mirror = false) {
  const { rows, ...at } = HAND[view];
  stamp(px, rows, mirror ? x - at.x - rows[0].length + 1 : x + at.x, y + at.y, mirror);
}

/** Two drawings: what is behind Oyen, and what is in front of him. That is the right arm, but only with its hand. */
export function drawBuddy({ body, look, say, arm, hand, lift }: Pose): { back: Pixels; front: Pixels } {
  const back = newPixels(), front = newPixels(), { hand: [hx, hy], cut: [cx, cy] } = WRIST[arm];
  BODIES[body](back, look, say);
  outline(back);
  stamp(front, ARM[arm].rows, -20, ARM[arm].y - lift);
  if (hand) placeHand(front, hand, hx, hy - lift);
  else stamp(front, CUT, cx, cy - lift, arm === "rock");
  outline(front);
  front.forEach((colour, i) => { if (colour === P.o) front[i] = SEAM[back[i]] ?? colour; });
  if (hand) return { back, front };
  return { back: back.map((colour, i) => front[i] || colour), front: newPixels() };
}
/** The hand by itself, on a cat's head. (0,0) is between the ears. */
export function drawHand(view: HandView, mirror: boolean): Pixels {
  const px = newPixels();
  placeHand(px, view, 0, 0, mirror);
  outline(px, true);
  return px;
}

/** Puts a drawing on a canvas, with (0,0) standing on (x, y) and `unit` screen pixels to each drawn pixel. */
export function paintBuddy(g: CanvasRenderingContext2D, px: Pixels, x: number, y: number, unit: number, flip = false) {
  const left = x - Math.round(unit / 2);
  px.forEach((colour, i) => {
    if (!colour) return;
    const across = (i % GW) - OX;
    g.fillStyle = colour;
    g.fillRect(left + (flip ? -across : across) * unit, y + (Math.floor(i / GW) - OY - 1) * unit, unit, unit);
  });
}
