// What Oyen does with icons and windows, the way the desktop runs him. Run with node --test scripts/errands.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

// His frames are canvases. These only remember their pixels.
globalThis.document = {
  createElement() {
    const cells = [];
    let fill = "";
    return { cells, getContext: () => ({ set fillStyle(colour) { fill = colour; }, fillRect: (x, y) => cells.push([x, y, fill]) }) };
  },
};
const { createPair } = loadTs("src/components/desktop/buddy/pair.ts");
const { behind, flatBox, hideout, hit, lookout, showing } = loadTs("src/components/desktop/oyen/places.ts");
const { OYEN_FRAMES, oyenFrame } = loadTs("src/lib/oyen/sprites.ts");

const FRAME = 1 / 60, S = 2;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const DESK = { width: 1366, ground: 605, scale: S, x: 1290, windows: [], icons: [], chat: null, calm: false, phone: false };
const ABOUT = { l: 110, t: 50, r: 570, b: 420 }, GAMES = { l: 240, t: 90, r: 660, b: 390 };

/** The desktop with its icons and windows. Like stage.ts, it tells him in every frame where they are. */
function desktop({ seed = 5, windows = { about: ABOUT }, ...more } = {}) {
  const desk = { ...DESK, ...more }, open = { ...windows }, pair = createPair(desk, seeded(seed)), icons = { photos: { x: 60, y: 300 }, games: { x: 60, y: 440 }, about: { x: 85, y: 60, beside: 1 } };
  let t = 0, held = null, wanted = null, watched = null, pressed = false;
  const buddy = { l: desk.x - 24, t: desk.ground - 114, r: desk.x + 44, b: desk.ground };
  const shade = (id) => ({ id, box: open[id] ?? null, others: [buddy, ...Object.entries(open).filter(([other, box]) => other !== id && box).map(([, box]) => box)], held: pressed });
  const seat = (id) => ({ id, x: icons[id].x, y: icons[id].y, edge: icons[id].y - 12, held: held === id, beside: icons[id].beside ?? 0 });
  const d = {
    pair, icons, open, get t() { return t; },
    frame() {
      desk.windows = Object.values(open).filter(Boolean); pair.resize({ ...desk });
      if (held) wanted = held;
      if (wanted) { pair.carry(seat(wanted)); if (pair.errand !== "ride") wanted = null; }
      if (watched) { pair.shade(shade(watched)); if (pair.errand !== "peek") watched = null; }
      pair.step(FRAME); t += FRAME;
      return d.look();
    },
    look: () => { const v = pair.view(); return { t, ...v, cat: v.oyen, errand: pair.errand }; },
    go(seconds, each) { let v = d.look(); for (let n = Math.round(seconds / FRAME); n > 0; n--) { v = d.frame(); each?.(v); } return v; },
    until(what, most = 30) { for (let n = 0; n < most / FRAME; n++) { const v = d.frame(); if (what(v)) return v; } assert.fail(`never happened: ${what}`); },
    grab(id) { held = id; pressed = true; }, drop() { held = null; pressed = false; },
    drag(id, x, y, seconds, each) { const from = { ...icons[id] }; d.grab(id); const n = Math.round(seconds / FRAME); for (let i = 1; i <= n; i++) { icons[id] = { ...from, x: from.x + ((x - from.x) * i) / n, y: from.y + ((y - from.y) * i) / n }; const v = d.frame(); each?.(v); } },
    show(id, box) { open[id] = box; watched = id; pair.opened(shade(id)); },
    close(id) { open[id] = null; },
    slide(id, dx, dy, seconds, each) { const from = open[id], n = Math.round(seconds / FRAME); pressed = true; for (let i = 1; i <= n; i++) { const a = (dx * i) / n, b = (dy * i) / n; open[id] = { l: from.l + a, t: from.t + b, r: from.r + a, b: from.b + b }; const v = d.frame(); each?.(v); } pressed = false; },
    home: ({ cat }) => Math.abs(cat.x - (desk.x - 50)) < 2 && Math.abs(cat.y - desk.ground) < 2,
  };
  return d;
}
const mood = (...names) => ({ cat }) => names.includes(cat.mood);
/** What can be seen of him over the edge of a window: the pixels of his drawing above `edge`. */
const above = ({ cat }, edge) => oyenFrame(cat.name, cat.f, cat.dir, cat.gx, cat.gy).cells.filter(([, j]) => cat.y + (j - 40) * S < edge);
const EYE = "#d2e650", eyes = (view, edge) => above(view, edge).some(([, , c]) => c === EYE);

/* ---- the ride ---- */
test("a dragged icon: his ears are up at once, wherever he is, and then he runs", () => {
  for (const wait of [0.2, 3, 9, 40]) {
    const d = desktop(); d.go(wait); d.grab("photos");
    assert.equal(d.go(0.05).cat.mood, "notice", `after ${wait} s`);
    assert.equal(d.go(0.3).cat.mood, "run", `after ${wait} s`);
  }
});

test("he comes after the drop, climbs in, and hangs his arm out", () => {
  const d = desktop(); d.go(2); d.drag("photos", 700, 400, 0.6); d.drop();
  const start = d.t, sits = d.until(mood("ride"));
  assert.ok(sits.t - start < 4, `${sits.t - start} s`);
  assert.equal(sits.cat.arm, null, "first his head");
  const v = d.go(0.6);
  assert.deepEqual([v.cat.x, v.cat.y], [700, 400]);
  assert.ok(v.cat.arm, "then his arm");
  assert.equal(d.pair.rides, "photos");
});

test("the next drag is his ride: he never leaves his seat, whatever the speed, and is above the windows", () => {
  const d = desktop(); d.go(2); d.drag("photos", 700, 400, 0.6); d.drop(); d.until(mood("ride")); d.go(1.5);
  const seen = new Set();
  for (const [x, y, seconds] of [[1200, 200, 0.4], [300, 300, 0.7], [301, 300, 0.8], [900, 500, 3]]) d.drag("photos", x, y, seconds, (v) => {
    assert.deepEqual([v.cat.x, v.cat.y], [d.icons.photos.x, d.icons.photos.y]);
    assert.ok(v.cat.lifted);
    seen.add(`${v.cat.name}${v.cat.f}`).add(`arm${v.cat.arm.f}`).add(`flip${v.cat.flip}`);
  });
  for (const what of ["ride5", "ride6", "arm0", "arm1", "arm2", "fliptrue", "flipfalse"]) assert.ok(seen.has(what), `${what} is missing: ${[...seen]}`);
  d.drop();
  assert.equal(d.go(0.1).cat.lifted, false);
});

test("nobody drives on: he waits about 8 seconds, climbs out and goes home without a detour", () => {
  const d = desktop(); d.go(2); d.drag("photos", 700, 400, 0.6); d.drop(); d.until(mood("ride"));
  const from = d.t, out = d.until((v) => v.cat.mood !== "ride");
  assert.ok(Math.abs(out.t - from - 8) < 0.5, `${out.t - from} s`);
  d.until(mood("run")); let x = 0;
  d.until((v) => { assert.ok(v.cat.x >= x - 1, "he turned round"); x = v.cat.x; return d.home(v); });
  assert.equal(d.pair.errand, null);
});

test("at the top of the screen he sits lower, so his ears are never cut off", () => {
  const d = desktop(); d.go(1); d.drag("photos", 700, 20, 0.5); d.drop(); d.until(mood("ride"));
  d.go(2, (v) => assert.ok(v.cat.y >= 29 * S));
});

test("another icon is more interesting, and a stroke makes him purr where he sits", () => {
  const d = desktop(); d.go(1); d.drag("photos", 700, 400, 0.5); d.drop(); d.until(mood("ride")); d.go(1);
  assert.ok(d.pair.stroke(700, 370));
  const v = d.go(0.5);
  assert.equal(v.cat.mood, "ride"); assert.ok([8, 9].includes(v.cat.f)); assert.ok(v.cat.bits.some((b) => b.kind === "heart"));
  d.drag("games", 400, 500, 0.5); d.drop();
  assert.equal(d.pair.rides, null);
  d.until(mood("ride"));
  assert.equal(d.pair.rides, "games");
});

test("his ears can be seen from the first moment: the hand is behind them, and there is no sign over his head", () => {
  const starts = { "at home": (d) => d.go(3), "out with the hand": (d) => { d.go(3); d.pair.point(600, 400); d.go(1.6); } };
  for (const [where, start] of Object.entries(starts)) for (const what of ["drag", "open"]) {
    const d = desktop(); start(d); if (what === "drag") d.grab("photos"); else d.show("games", GAMES);
    d.go(0.2, ({ cat, hand, t }) => {
      assert.equal(cat.name, "notice", `${where}, ${what}`); assert.equal(cat.startled, null, `${where}, ${what}: a sign`);
      assert.ok(hand?.behind, `${where}, ${what}: the hand is over his ears at ${t}`);
    });
  }
});

test("he comes up from behind the icon: at first only his head, and nothing hangs out below", () => {
  const d = desktop(); d.go(1); d.drag("photos", 700, 400, 0.5); d.drop(); d.until(mood("ride"));
  let last = Infinity;
  d.go(0.4, ({ cat }) => { const low = Math.max(...oyenFrame(cat.name, cat.f, cat.dir, cat.gx, cat.gy).cells.map(([, j]) => cat.y + (j - 40) * S)); assert.ok(low <= 400 + 10, `${low - 400} px below his seat`); assert.ok(cat.y <= last); last = cat.y; });
});

test("dropped where he doesn't fit, he hops out and leans against the icon, and the other way round", () => {
  const d = desktop(); d.go(1); d.drag("photos", 700, 400, 0.5); d.drop(); d.until(mood("ride")); d.go(1);
  for (const [beside, name] of [[1, "lean"], [0, "ride"], [-1, "lean"]]) {
    Object.assign(d.icons.photos, { x: d.icons.photos.x + 40, beside }); const from = d.look().cat; let last = from;
    const v = d.until(({ cat }) => { if (cat.mood === "ride") return true; assert.equal(cat.mood, "pounce"); assert.ok(Math.hypot(cat.x - last.x, cat.y - last.y) < 8, "he jumps"); last = cat; }, 1);
    assert.ok(v.cat.name === name && v.cat.x === d.icons.photos.x, `${beside}: ${v.cat.name}`); d.go(1);
    assert.equal(d.look().cat.flip, beside ? beside > 0 : d.icons.photos.x > DESK.width / 2); d.go(1);
  }
});

test("nobody drags in a straight line: straight up, he keeps looking to one side", () => {
  for (const [hz, shake] of [[60, 1], [60, 2], [144, 1]]) {
    const d = desktop(); d.go(1); d.drag("photos", 900, 520, 0.5); d.drop(); d.until(mood("ride")); d.go(1); d.grab("photos");
    let turns = 0, flip = d.look().cat.flip;
    for (let t = 0; t < 0.8; t += FRAME) { d.icons.photos = { x: Math.round(900 + shake * Math.sin(t * 2 * Math.PI * (hz === 60 ? 9 : 20))), y: 520 - 380 * (t / 0.8) }; const { cat } = d.frame(); if (cat.flip !== flip) turns++; flip = cat.flip; }
    assert.ok(turns < 2, `${turns} turns at ${hz} Hz with ${shake} px`);
  }
});

test("next to an icon there is wind only when he is pulled along, never from behind and never after a stop", () => {
  const d = desktop(); d.go(1); d.drag("about", 500, 300, 0.5); d.drop(); d.until(mood("ride")); d.go(1);
  const windy = ({ cat }) => cat.name === "lean" && (cat.f === 5 || cat.f === 6); let pulled = 0;
  d.drag("about", 900, 300, 0.7, (v) => assert.ok(!windy(v), "from behind")); d.go(1, (v) => assert.ok(!windy(v), "after a stop"));
  d.drag("about", 400, 300, 0.7, (v) => { if (windy(v)) pulled++; }); assert.ok(pulled > 15, `${pulled} frames`);
  d.go(0.35); d.go(1, (v) => assert.ok(!windy(v), "it goes on"));
});

/* ---- behind the window ---- */
test("something is opened: first his ears, then his eyes, and never more", () => {
  const d = desktop(); d.go(2); d.show("games", GAMES);
  const first = d.until((v) => mood("peek")(v) && above(v, GAMES.t).length > 0);
  assert.ok(first.t < 6, `${first.t} s`);
  let ears = 0; const looked = d.until((v) => { if (!eyes(v, GAMES.t)) ears += FRAME; return eyes(v, GAMES.t); });
  assert.ok(ears > 0.35 && ears < 0.8, `only ears for ${ears} s`);
  assert.ok(looked.cat.y > GAMES.t + 14 * S);
  let watched = 0; d.until((v) => { watched += FRAME; assert.ok(v.cat.y >= GAMES.t + 15 * S - 1, "half a mouth can be seen"); return v.cat.mood === "hide"; });
  assert.ok(watched > 2.5 && watched < 4, `he looks for ${watched} s`);
  d.go(0.2); d.go(3, (v) => { assert.ok(!eyes(v, GAMES.t), "his eyes can still be seen"); assert.ok(above(v, GAMES.t).length > 10, "his ears are gone"); });
});

test("pointing at him: he ducks at once, but the hand goes on patting above the window, and he looks again later", () => {
  const d = desktop(); d.go(2); d.show("games", GAMES); d.until((v) => v.cat.mood === "peek" && v.cat.t > 1.5);
  const { cat } = d.look();
  d.pair.ignore(cat.x + 30, GAMES.t + 12); // on the title bar
  assert.equal(d.go(0.1).cat.mood, "hide");
  const views = new Set(); let high = 0;
  d.go(3.4, (v) => { assert.equal(v.cat.mood, "hide"); views.add(v.hand.view); if (v.hand.behind) high++; });
  assert.ok(views.has("up") && views.has("flat") && views.has("tap"), [...views].join());
  assert.ok(high > 60);
  d.pair.ignore(300, 300);
  d.until(mood("peek"), 1.5); d.until(mood("hide"), 3);
});

test("a click on his ears stays with him, and he only ducks", () => {
  for (const wait of [1.5, 6]) {
    const d = desktop(); d.go(2); d.show("games", GAMES); d.until(mood("peek")); d.go(wait); const { cat } = d.look();
    assert.ok(d.pair.stroke(cat.x + 10, GAMES.t - 6), "or the statue behind him gets it");
    const v = d.go(0.1); assert.equal(v.cat.mood, "hide"); assert.equal(v.errand, "peek"); assert.equal(v.cat.say, "");
    d.until(mood("peek"), 2);
  }
});

test("called away in the middle of a leap, he doesn't drop out of the air", () => {
  const d = desktop(); d.go(1); d.drag("photos", 700, 400, 0.5); d.drop(); let high = 0; d.until((v) => { high = v.cat.y - v.cat.z; return v.cat.mood === "pounce" && v.cat.z > 20; });
  d.show("games", GAMES); assert.ok(Math.abs(d.frame().cat.y - high) < 6);
});

test("the hand is always there behind a window, also when he came without it", () => {
  let without = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const d = desktop({ seed }); d.go(3); // the joke has to be over, because after that he often leaves without the hand
    for (let n = 0; n < 2; n++) { d.pair.point(500 + n * 150, 460); d.go(16); }
    d.pair.point(700, 500); d.go(1.2); if (!d.look().hand) without++;
    d.show("games", GAMES); d.until(mood("peek"));
    d.go(6, (v) => assert.ok(v.hand, `seed ${seed}: no hand in ${v.cat.mood}`));
  }
  assert.ok(without > 0, "he never came without it, so this proves nothing");
});

test("there is a good place to look out from for every window on every common screen", () => {
  const defaults = { about: [110, 50, 460, 370], work: [200, 60, 620, 540], contact: [260, 110, 480, 420], now: [170, 80, 520, 420], resume: [210, 100, 550, 500], photos: [220, 70, 620, 460], music: [900, 400, 340, 240], games: [240, 90, 420, 300] };
  for (const [vw, high] of [[1280, 593], [1280, 640], [1366, 641], [1440, 790], [1536, 730], [1920, 953], [2560, 1300]]) for (const s of [2, 2.4]) {
    const ground = high - 36, place = ([x, y, w, h]) => { const W = Math.min(w, vw - 16), H = Math.min(h, ground - 16), l = Math.max(8, Math.min(x, vw - W - 8)), t = Math.max(8, Math.min(y, ground - H - 8)); return { l, t, r: l + W, b: t + H }; };
    for (const [id, size] of Object.entries(defaults)) {
      const win = place(size), others = id === "about" ? [] : [place(defaults.about)], at = lookout(win, others, vw, s);
      assert.ok(at, `${id} on ${vw}x${high}`);
      const { x, y } = behind(at, 13, s), face = at.edge === "top" ? { l: x - 9 * s, t: win.t - 14 * s, r: x + 9 * s, b: win.t } : { l: at.edge === "right" ? win.r : x - 9 * s, t: y - 28 * s, r: at.edge === "right" ? x + 9 * s : win.l, b: y - 12 * s };
      assert.ok(face.t >= 0 && face.l >= 0 && face.r <= vw, `${id} on ${vw}x${high}: off the screen`);
      assert.equal(showing(face, others), 1, `${id} on ${vw}x${high}: behind another window`);
    }
  }
});

test("the window closes: he lies flat in the same frame, shuts his eyes, looks with one, and goes home", () => {
  for (const wait of [1.5, 5, 9]) {
    const d = desktop(); d.go(2); d.show("games", GAMES); d.until(mood("peek")); d.go(wait); d.close("games");
    const v = d.frame(), from = d.t, faces = [];
    assert.equal(v.cat.mood, "flat");
    assert.ok(hit(flatBox(v.cat, v.cat.flip, S), GAMES) && v.cat.y - 14 * S >= GAMES.t - 1, "he lies where the window was");
    d.until((w) => { const face = `${w.cat.name}${w.cat.f}`; if (faces.at(-1)?.face !== face) faces.push({ face, at: d.t - from }); assert.ok(w.hand, "the hand pats on"); return w.cat.mood !== "flat"; });
    assert.deepEqual(faces.map((f) => f.face).slice(0, 4), ["flat0", "flat1", "flat2", "notice0"]);
    assert.ok(faces[2].at - faces[1].at > 1.4, "he keeps them shut for a while");
    d.until(d.home, 12);
  }
});

test("it closes before he is there: he goes home and nothing happens", () => {
  const d = desktop(); d.go(2); d.show("games", GAMES); d.go(0.6); d.close("games");
  d.until(d.home, 8);
  assert.equal(d.pair.errand, null);
});

test("the window is dragged away: it uncovers him, his eyes stay shut, and he crawls back under it if it is near", () => {
  for (const [dx, dy] of [[-130, 5], [0, 110], [140, 0], [-110, 60]]) {
    const d = desktop({ windows: {} }); d.go(2); d.show("games", GAMES); d.until(mood("hide")); d.go(1);
    let bare = 0, jumped = 0, last = d.look().cat;
    d.slide("games", dx, dy, 0.6, ({ cat }) => {
      const box = flatBox(cat, cat.flip, S);
      if (cat.mood === "flat") bare = Math.max(bare, showing(box, [d.open.games]));
      if (Math.hypot(cat.x - last.x, cat.y - last.y) > 4 && showing(box, [d.open.games]) > 0.1) jumped++;
      last = cat;
    });
    assert.ok(bare > 0.35, `${dx},${dy}: only ${bare} of him showed`);
    assert.equal(jumped, 0, `${dx},${dy}: he was seen jumping to another place`);
    const crawl = d.until((v) => v.cat.name === "flat" && v.cat.f > 2, 4);
    assert.ok(crawl);
    d.until((v) => { assert.ok(v.cat.mood !== "flat" || v.cat.f, "he opened his eyes on the way"); return v.cat.mood === "hide"; }, 6);
    d.go(1); assert.ok(d.look().hand);
  }
});

test("back behind his window he is out of sight first: his face never flashes over the edge", () => {
  const dice = seeded(77);
  for (let n = 0; n < 40; n++) {
    const d = desktop({ windows: {} }); d.go(2); d.show("games", GAMES); d.until(mood("hide")); d.go(1);
    d.slide("games", dice() * 60 - 30, dice() * 120 - 20, 0.2 + dice() * 0.4); let hides = 0;
    d.go(6, (v) => { if (v.cat.mood === "hide") { hides++; assert.ok(!eyes(v, d.open.games.t), `move ${n}: his eyes, ${v.t} s`); } });
    if (d.pair.errand) assert.ok(hides > 0);
  }
});

test("held or closed while he crawls: he lies still with his eyes shut", () => {
  for (const what of ["held", "closed"]) {
    const d = desktop({ windows: {} }); d.go(2); d.show("games", GAMES); d.until(mood("hide")); d.go(1); d.slide("games", 0, 110, 0.6);
    d.until((v) => v.cat.name === "flat" && v.cat.f > 2, 4); d.go(0.2);
    const still = (v) => assert.ok(v.cat.name !== "flat" || v.cat.f < 3, `${what}: his paws paddle`);
    if (what === "held") { d.slide("games", 0, 0, 2, still); d.until((v) => v.cat.mood === "hide", 8); } else { d.close("games"); d.frame(); d.go(3, still); }
  }
});

test("he hides where the hand can be seen too, not squeezed under another window", () => {
  for (let t = 50; t <= 130; t += 3) for (const l of [220, 260, 300]) {
    const win = { l, t, r: l + 620, b: t + 460 }, spot = hideout(win, "left", { x: l + 500, y: t + 44 }, [ABOUT], S), box = flatBox(spot, true, S);
    assert.equal(showing({ ...box, t: spot.y - 40 * S }, [win]) < 0.3, true, "the window has to hide him");
    assert.ok(showing({ ...box, t: spot.y - 39 * S }, [ABOUT]) > 0.9, `window at ${l},${t}: About covers the hand over ${spot.x},${spot.y}`);
  }
});

test("a window that hangs far below the taskbar: he looks over it and goes home, and doesn't run on the spot", () => {
  for (const low of [{ l: 900, t: 575, r: 1240, b: 815 }, { l: 700, t: 540, r: 1040, b: 780 }, { l: 1200, t: 300, r: 1540, b: 540 }]) {
    const d = desktop({ windows: {} }); d.go(1); d.show("games", low); let runs = 0;
    d.until((v) => { if (v.cat.mood === "run" && v.errand) runs += FRAME; return !v.errand; }, 40); assert.ok(runs < 6, `he runs for ${runs} s`);
    d.go(8); d.go(2, (v) => assert.notEqual(v.cat.mood, "run")); // home, or beside the window that covers it
  }
});

test("caught three times is enough, and far away from the window he gives up at once", () => {
  const d = desktop({ windows: {} }); d.go(2); d.show("games", GAMES); d.until(mood("hide"));
  let times = 0;
  for (; times < 5 && d.pair.errand; times++) { d.slide("games", times % 2 ? 130 : -130, 0, 0.5); d.until((v) => v.cat.mood === "hide" || !v.errand, 9); d.go(0.5); }
  assert.equal(times, 3);
  const far = desktop({ windows: {} }); far.go(2); far.show("games", GAMES); far.until(mood("hide")); far.slide("games", -230, 100, 0.6);
  far.until((v) => { assert.ok(v.cat.name !== "flat" || v.cat.f < 3, "that is too far to crawl"); return !v.errand; }, 6);
  far.until(far.home, 12);
});

test("nudging the window a little doesn't end it, and after a while he goes home by himself", () => {
  const d = desktop({ windows: {} }); d.go(2); d.show("games", GAMES); d.until(mood("hide")); d.slide("games", 12, -6, 0.3);
  d.until(mood("hide"), 3);
  const from = d.t; d.until((v) => !v.errand, 30);
  assert.ok(d.t - from > 15 && d.t - from < 25, `${d.t - from} s`);
  d.until(d.home, 12);
});

test("something else is opened inside: he looks again, also when he has gone home already", () => {
  const d = desktop(); d.go(2); d.show("games", GAMES); d.until(mood("hide")); d.go(2); d.show("games", GAMES);
  assert.equal(d.go(0.1).cat.mood, "peek");
  d.until((v) => !v.errand && d.home(v), 60); d.show("games", GAMES);
  d.until(mood("peek"), 6);
});

test("the icon he sits in is opened: he is startled, jumps out, and looks what it is", () => {
  const d = desktop(); d.go(1); d.drag("games", 800, 450, 0.5); d.drop(); d.until(mood("ride")); d.go(1); d.show("games", GAMES);
  const v = d.go(0.1); assert.equal(`${v.cat.name}${v.cat.f}`, "ride7"); assert.equal(v.cat.arm, null);
  d.until(mood("pounce"), 0.3); d.until(mood("peek"), 5);
});

/* ---- everything else ---- */
test("the pointer doesn't distract him, but a tap on a phone calls him out of anything", () => {
  const d = desktop(); d.go(1); d.drag("photos", 700, 400, 0.5); d.drop(); d.until(mood("ride"));
  for (let i = 0; i < 40; i++) { d.pair.point(300 + i * 12, 300); d.go(0.1); assert.equal(d.look().errand, "ride"); }
  assert.ok(d.pair.call(1000, 300)); d.go(0.1); assert.ok(d.pair.view().hunting);
  d.grab("games"); d.frame(); assert.ok(!d.pair.view().hunting, "the dot has to go, because he runs to the icon now"); d.drop();
  assert.ok(d.pair.call(1000, 300));
  assert.equal(d.pair.errand, null);
  d.until((v) => Math.hypot(v.cat.x - 1000, v.cat.y - 300) < 90, 5);
});

test("the open chat, reduced motion, and a window over everything: he stays at home, or comes home", () => {
  const busy = desktop(); busy.go(1); busy.pair.talk(true); busy.drag("photos", 700, 400, 0.4); busy.show("games", GAMES); busy.go(1);
  assert.equal(busy.pair.errand, null); assert.ok(busy.home(busy.look()));
  const calm = desktop({ calm: true }); calm.go(1); calm.drag("photos", 700, 400, 0.4); calm.show("games", GAMES); calm.go(3, (v) => assert.ok(calm.home(v)));
  for (const start of [(d) => { d.drag("photos", 700, 400, 0.5); d.drop(); d.until(mood("ride")); }, (d) => { d.show("games", GAMES); d.until(mood("hide")); }]) {
    const d = desktop(); d.go(1); start(d); d.pair.talk(true); d.until(d.home, 12); assert.equal(d.pair.errand, null);
    const gone = desktop(); gone.go(1); start(gone); gone.pair.forget(); gone.pair.step(0); assert.ok(gone.home(gone.look())); assert.equal(gone.pair.errand, null);
  }
});

test("half an hour of dragging, opening, moving, closing and pointing: he never gets stuck, and always comes home", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const d = desktop({ seed }), dice = seeded(seed * 7919), pick = (a, b) => a + dice() * (b - a), ids = ["photos", "games"];
    for (let n = 0; n < 45; n++) {
      const id = ids[Math.floor(dice() * 2)], what = dice(), check = ({ cat, hand }) => {
        assert.ok(Number.isFinite(cat.x) && Number.isFinite(cat.y) && cat.x >= 0 && cat.x <= DESK.width && cat.y > 0 && cat.y <= DESK.ground + 1, `${seed}/${n}: ${cat.mood} at ${cat.x},${cat.y}`);
        assert.ok(cat.f < OYEN_FRAMES[cat.name], `${cat.name}${cat.f}`);
        if (["peek", "hide", "flat"].includes(cat.mood)) assert.ok(hand, `${seed}/${n}: no hand in ${cat.mood}`);
      };
      if (what < 0.3) { d.drag(id, pick(50, 1300), pick(40, 560), pick(0.1, 1.5), check); d.drop(); }
      else if (what < 0.5) { const l = pick(20, 800), t = pick(8, 200); d.show(id, { l, t, r: l + pick(320, 500), b: t + pick(220, 380) }); }
      else if (what < 0.65 && d.open[id]) d.slide(id, pick(-200, 200), pick(-60, 120), pick(0.1, 1), check);
      else if (what < 0.8) d.close(id);
      else if (what < 0.9) d.pair.point(pick(0, 1366), pick(0, 605));
      else { const { cat } = d.look(); if (dice() < 0.5) d.pair.stroke(cat.x, cat.y - 20); else d.pair.ignore(cat.x, cat.y - 30); }
      d.go(pick(0, 8), check);
    }
    d.close("photos"); d.close("games"); d.pair.ignore();
    d.until((v) => d.home(v) && !v.errand && !v.hand, 60);
  }
});

test("his new drawings stay on their grid and use his own colours", () => {
  const own = new Set(["sit", "notice", "yawn", "love", "sleep", "petted", "huff"].flatMap((name) => Array.from({ length: OYEN_FRAMES[name] }, (_, f) => oyenFrame(name, f).cells.map(([, , c]) => c)).flat()));
  for (const name of ["ride", "lean", "elbow", "flat"]) for (let f = 0; f < OYEN_FRAMES[name]; f++) {
    const { cells } = oyenFrame(name, f);
    assert.ok(cells.length > 40, `${name}${f}`);
    for (const [i, j, c] of cells) { assert.ok(i > 0 && i < 47 && j >= 0 && j < 44, `${name}${f} touches the edge at ${i},${j}`); assert.ok(own.has(c), `${name}${f}: ${c} is a new colour`); }
  }
});
