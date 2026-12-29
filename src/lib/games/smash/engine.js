/**
 * Smash the Desktop. Break everything in 30 seconds, and the statue gets rid of you.
 * Approved as a single page first. `mountSmash` starts it on the given elements and returns the way to stop it.
 */
import { makeOyen } from "./oyen";

/* ------------------------------------------------------------------ setup */
const ROUND = 30, COMBO = 1;
const TIERS = [12, 30, 50];              // how upset he has to be for the next, worse ending
const STAGES = [2, 9, 19, 31, 44];       // when he wakes up, and gets worse
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.random() * a.length | 0];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");

/* ----------------------------------------------------------------- pixels */
const ICON = {
  person: [[5,1,6,2,"#5b3a1e"],[5,3,6,4,"#ffcf9e"],[6,4,1,1,"#000"],[9,4,1,1,"#000"],[7,7,2,1,"#ffcf9e"],[4,8,8,6,"#000080"],[7,8,2,1,"#fff"],
    [3,9,1,4,"#000080"],[12,9,1,4,"#000080"],[3,13,1,1,"#ffcf9e"],[12,13,1,1,"#ffcf9e"]],
  briefcase: [[6,2,4,1,"#4a2f16"],[6,3,1,2,"#4a2f16"],[9,3,1,2,"#4a2f16"],[2,5,12,9,"#a0662c"],[2,5,12,1,"#c98d4b"],[2,13,12,1,"#4a2f16"],
    [2,5,1,9,"#4a2f16"],[13,5,1,9,"#4a2f16"],[2,9,12,1,"#4a2f16"],[7,8,2,2,"#ffd800"]],
  terminal: [[1,2,14,12,"#000"],[1,2,14,1,"#c0c0c0"],[1,2,1,12,"#c0c0c0"],[14,2,1,12,"#808080"],[1,13,14,1,"#808080"],[3,5,2,1,"#0f0"],[6,5,6,1,"#0f0"],
    [3,7,4,1,"#0f0"],[8,7,4,1,"#0f0"],[3,9,7,1,"#0f0"],[11,9,1,1,"#0f0"],[3,11,5,1,"#0f0"]],
  folder: [[2,3,6,2,"#9b6a00"],[1,5,14,9,"#805000"],[2,4,6,2,"#ffd84a"],[2,6,13,7,"#ffd84a"],[2,6,13,1,"#fff0a0"],[2,12,13,1,"#d9a315"]],
  envelope: [[2,4,12,9,"#808080"],[3,5,10,7,"#fff"],[3,5,1,1,"#808080"],[4,6,1,1,"#808080"],[5,7,1,1,"#808080"],[6,8,1,1,"#808080"],[7,9,2,1,"#808080"],
    [9,8,1,1,"#808080"],[10,7,1,1,"#808080"],[11,6,1,1,"#808080"],[11,5,2,2,"#e04040"]],
  logo: [[2,3,5,5,"#e04040"],[8,2,5,5,"#40c040"],[2,9,5,5,"#4040e0"],[8,8,5,5,"#ffd800"]],
  bust: [[6,1,5,1,"#dcdcdc"],[5,2,7,1,"#dcdcdc"],[4,3,8,2,"#dcdcdc"],[6,3,1,1,"#a8a8a8"],[9,3,1,1,"#a8a8a8"],[5,4,1,1,"#a8a8a8"],[8,4,1,1,"#a8a8a8"],
    [11,4,1,1,"#a8a8a8"],[4,5,4,1,"#f0f0f0"],[8,5,4,1,"#dcdcdc"],[4,6,5,1,"#f0f0f0"],[9,6,3,1,"#dcdcdc"],[5,6,1,1,"#404040"],[3,7,6,1,"#f0f0f0"],
    [9,7,3,1,"#a8a8a8"],[4,8,6,1,"#f0f0f0"],[10,8,1,1,"#a8a8a8"],[5,9,5,2,"#f0f0f0"],[9,10,1,1,"#9a9a9a"],[7,11,4,2,"#f0f0f0"],[10,11,1,2,"#9a9a9a"],
    [4,13,9,1,"#f0f0f0"],[3,14,11,1,"#f0f0f0"],[11,13,3,2,"#9a9a9a"],[3,15,11,1,"#9a9a9a"]],
  x: [[5,1,6,14,"#c00000"],[3,2,10,12,"#c00000"],[2,3,12,10,"#c00000"],[1,5,14,6,"#c00000"],[4,4,2,2,"#fff"],[10,4,2,2,"#fff"],[5,5,2,2,"#fff"],
    [9,5,2,2,"#fff"],[6,6,4,4,"#fff"],[5,9,2,2,"#fff"],[9,9,2,2,"#fff"],[4,10,2,2,"#fff"],[10,10,2,2,"#fff"]],
  "!": [[7,1,2,2,"#0a0a0a"],[6,3,4,3,"#0a0a0a"],[5,6,6,3,"#0a0a0a"],[3,9,10,3,"#0a0a0a"],[1,12,14,3,"#0a0a0a"],[7,3,2,3,"#ffd800"],[6,6,4,3,"#ffd800"],
    [4,9,8,3,"#ffd800"],[2,12,12,2,"#ffd800"],[7,5,2,5,"#0a0a0a"],[7,11,2,2,"#0a0a0a"]],
  i: [[5,1,6,14,"#808080"],[3,2,10,12,"#808080"],[2,3,12,10,"#808080"],[1,5,14,6,"#808080"],[5,2,6,12,"#fff"],[3,3,10,10,"#fff"],[2,5,12,6,"#fff"],
    [7,3,2,2,"#0000c0"],[6,6,3,1,"#0000c0"],[7,6,2,6,"#0000c0"],[6,11,4,1,"#0000c0"]],
  "?": [[5,1,6,14,"#808080"],[3,2,10,12,"#808080"],[2,3,12,10,"#808080"],[1,5,14,6,"#808080"],[5,2,6,12,"#fff"],[3,3,10,10,"#fff"],[2,5,12,6,"#fff"],
    [6,3,4,1,"#0000c0"],[5,4,2,2,"#0000c0"],[9,4,2,3,"#0000c0"],[7,7,3,1,"#0000c0"],[7,8,2,2,"#0000c0"],[7,11,2,2,"#0000c0"]],
  bin: [[3,3,10,2,"#808080"],[4,4,8,1,"#202020"],[3,5,10,9,"#9aa7b0"],[4,14,8,1,"#606a70"],[3,5,1,9,"#dfe8ec"],[12,5,1,9,"#606a70"],[5,6,1,7,"#606a70"],
    [7,6,1,7,"#606a70"],[9,6,1,7,"#606a70"],[11,6,1,7,"#606a70"],[6,2,4,1,"#808080"]],
};
function icon(g, name, x, y, px) { const u = px / 16; for (const [a, b, w, h, c] of ICON[name]) { g.fillStyle = c; g.fillRect(x + a * u, y + b * u, w * u, h * u); } }
function plainText(g) { g.fontKerning = "none"; if ("textRendering" in g) g.textRendering = "optimizeSpeed"; }   // no ligatures
function edge(g, x, y, w, h, tl, br) {
  g.fillStyle = tl; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillStyle = br; g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
}
function raised(g, x, y, w, h, face = "#c0c0c0") {
  g.fillStyle = face; g.fillRect(x, y, w, h); edge(g, x, y, w, h, "#fff", "#0a0a0a"); edge(g, x + 1, y + 1, w - 2, h - 2, "#dfdfdf", "#808080");
}
function sunken(g, x, y, w, h, face = "#fff") {
  g.fillStyle = face; g.fillRect(x, y, w, h); edge(g, x, y, w, h, "#808080", "#fff"); edge(g, x + 1, y + 1, w - 2, h - 2, "#0a0a0a", "#dfdfdf");
}

/* the hammer: steel in Windows grey, handle with a title-bar-blue grip */
const HP = 3;
function hammerArt(g) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * HP, y * HP, w * HP, h * HP); };
  r(11, 5, 16, 5, "#0a0a0a"); r(11, 6, 15, 3, "#a0662c"); r(11, 6, 15, 1, "#d79a55"); r(11, 8, 15, 1, "#5d3a18");
  r(20, 6, 6, 3, "#000080"); r(20, 6, 6, 1, "#1084d0");
  r(2, 0, 10, 15, "#0a0a0a"); r(3, 1, 8, 13, "#c0c0c0"); r(3, 1, 1, 13, "#fff"); r(4, 1, 1, 13, "#dfdfdf"); r(9, 1, 2, 13, "#808080");
  r(1, 11, 12, 4, "#0a0a0a"); r(2, 12, 10, 2, "#dfdfdf"); r(2, 12, 10, 1, "#fff"); r(10, 12, 2, 2, "#808080");
  r(1, 0, 12, 3, "#0a0a0a"); r(2, 1, 10, 1, "#dfdfdf"); r(10, 1, 2, 1, "#808080");
}
const HAM_W = 27 * HP, HAM_H = 15 * HP;

const ARROW = ["1", "11", "121", "1221", "12221", "122221", "1222221", "12222221", "122222221", "1222222221", "12222211111", "1221221", "121 1221",
  "11  1221", "1    1221", "     1221", "      11"];
const RUB = 90;
const HEAD = [[190,730],[445,730],[445,868],[418,906],[402,913],[380,913],[358,902],[345,916],[331,936],[316,958],[300,966],[276,977],[250,978],[185,905]];
const BODY = [[362,902],[410,906],[440,952],[480,975],[540,1020],[610,1040],[640,1090],[643,1180],[658,1230],[658,1472],[82,1472],[85,1230],
  [105,1160],[112,1070],[150,1030],[215,1010],[276,976],[318,956]];
const NECK = [375, 902], EYE = [241, 874];

function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
function path(g, pts, s) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.closePath(); }
function inside(pts, x, y) {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i], [c, d] = pts[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on;
  }
  return on;
}
const STAGE_LINES = ["Weh.", "Aku tengah tidur.", "Siapa bagi masuk?", "Nanti kau kemas balik.", "Aku kira sampai tiga."];
const OUCH = ["Oi.", "Sakit lah.", "Rambut aku!", "Marmar ni mahal.", "Eh, eh.", "Kau siapa?"];
const SLOTS = [["person", "About Me"], ["briefcase", "My Work"], ["terminal", "Career Journey"], ["folder", "Photos"], ["envelope", "Contact"], ["folder", "Games"]];
const AGAIN = ["New Folder", "New Folder (2)", "final_v2", "Copy of Copy", "final_FINAL", "homework", "Do not open", "old stuff", "New Folder (9)", "backup of backup"];
const SORRY = {
  "About Me": ["x", ["I was using", "that face."]], "My Work": ["!", ["Years of work.", "One hammer."]], "Career Journey": ["x", ["Career path", "not found."]],
  Photos: ["i", ["Those were", "the good ones."]], Contact: ["!", ["Message not sent.", "Ow."]], Games: ["?", ["You are already", "in one."]],
  Start: ["x", ["Cannot start.", "Start is broken."]], Clock: ["i", ["Clock broken.", "Time still works."]],
};
const POPUPS = [
  ["Error", "x", ["Something broke.", "It was you."], ["OK"]],
  ["Warning", "!", ["This window is", "made of glass."], ["OK"]],
  ["Are you sure?", "?", ["Stop smashing?"], ["No", "Also no"]],
  ["Printer", "!", ["There is no printer."], ["Print"]],
  ["Tip of the day", "i", ["Stop."], ["Next tip"]],
  ["Disk space", "i", ["Files left: fewer."], ["OK"]],
  ["Antivirus", "!", ["Found 1 threat.", "It has a hammer."], ["Hide"]],
  ["Alamak", "x", ["Tu baru beli."], ["Sorry"]],
  ["Makcik Firewall", "!", ["Makcik nampak tu."], ["Lari"]],
  ["Feedback", "?", ["Enjoying the hammer?"], ["Yes", "YES"]],
  ["Please", "x", ["I have a family", "of windows."], ["Aww"]],
  ["Cookies", "?", ["We ate the cookies."], ["Fine"]],
  ["Cleaning", "?", ["Siapa nak kemas ni?"], ["Bukan saya"]],
  ["Repair Wizard", "bar", ["Fixing what you broke"], [], .07],
  ["Update", "bar", ["Updating your patience"], [], .61],
  ["Ow", "tiny", ["Ow."], []],
  ["Shh", "tiny", ["Shh."], []],
  ["quiet_day.txt", "note", ["09:00  nap", "11:00  nap", "13:00  sit nicely", "now    what is this"], []],
  ["selfie.bmp", "paint", [], []],
];
const AWAKE = .5, PRESS = .07, againY = (o) => o.y + o.h / 2 - 86;
const VERDICTS = [
  ["The desktop barely noticed you.", "He went straight back to sleep."],
  ["Straight into the bin. Fair.", "Recycled. You may return as a folder."],
  ["Uninstalled. Manners were not found."],
  ["Nothing left. Please touch some grass.", "He picked fresh air. For you."],
];

/* ---------------------------------------------------------------- endings */
const T_DLG = .4;                                             // the dialog opens, then for each ending: he clicks, it happens, it is over
const CLICK = [1.85, 2.15, 2.15, 2.45], DONE = [3.2, 4.1, 4.15, 4.2], RADIO = 1.75;
const FILES = ["hammer.exe", "confidence.dll", "manners.txt"], EACH = .37;
const popY = (p) => p.y - (1 - (1 - p.t / .75) ** 2) * 42;

export default function mountSmash(parts) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const { canvas: cv, mute: muteBtn, back, live } = parts, ctx = cv.getContext("2d");
  const stop = new AbortController(), until = { signal: stop.signal };   // one switch for every listener
  let gone = false, raf = 0;
  // next/font gives VT323 a generated name
  const FONT = (getComputedStyle(cv).getPropertyValue("--font-vt323").trim() || "VT323") + ", monospace";
  const store = {
    get(k) { try { return localStorage.getItem("isyraf98:smash." + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem("isyraf98:smash." + k, v); } catch { /* private mode */ } },
  };

  let originX = 0, originY = 0, header = [];       // where the canvas starts, and the two buttons over it
  let W = 0, H = 0, D = 1, U = 1, small = false, TB = 36, floor = 0;
  let state = "title";                     // title, play, end, result
  let paused = false, time = ROUND, score = 0, broken = 0, statueHits = 0, combo = 0, comboT = 0;
  let best = +store.get("best") || 0;
  let freeze = 0, lastFreeze = 0, shake = 0, clockT = 0, stateT = 0;
  let things = [], shards = [], dust = [], pops = [], stars = [], timers = [];
  let modal = null, end = null, spawnT = 0, cascades = [], deck = [], startN = 0, clockN = 0, newN = 0;
  let shardCap = 900;
  const oyen = makeOyen();                 // the cat on the taskbar. He is never a target

  function txt(g, s, x, y, size, color = "#000", align = "left") {
    g.font = size + "px " + FONT; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, x, y);
  }
  const widthOf = (s, size) => { ctx.font = size + "px " + FONT; return ctx.measureText(s).width; };
  function wrap(s, size, max) {
    const out = []; let line = "";
    for (const w of s.split(" ")) { const t = line ? line + " " + w : w; if (line && widthOf(t, size) > max) { out.push(line); line = w; } else line = t; }
    return line ? [...out, line] : out;
  }
  function evenly(s, size, max) {
    const a = wrap(s, size, max); if (a.length !== 2) return a; const b = wrap(s, size, Math.min(max, widthOf(s, size) / 2 + 34));
    return b.length === 2 ? b : a;
  }
  function win(g, x, y, w, h, title) {
    raised(g, x, y, w, h);
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, "#000080"); gr.addColorStop(1, "#1084d0");
    g.fillStyle = gr; g.fillRect(x + 3, y + 3, w - 6, 22);
    txt(g, title, x + 9, y + 14, 20, "#fff");
    raised(g, x + w - 23, y + 6, 17, 16);
    g.fillStyle = "#000"; for (let i = 0; i < 7; i++) { g.fillRect(x + w - 19 + i, y + 10 + i, 2, 1); g.fillRect(x + w - 13 - i, y + 10 + i, 2, 1); }
  }
  function button(g, label, x, y, w, h, size = 20, down = false, off = false) {
    if (down) { g.fillStyle = "#c0c0c0"; g.fillRect(x, y, w, h); edge(g, x, y, w, h, "#0a0a0a", "#fff"); edge(g, x + 1, y + 1, w - 2, h - 2, "#808080", "#dfdfdf"); }
    else raised(g, x, y, w, h);
    if (off) txt(g, label, x + w / 2 + 1, y + h / 2 + 2, size, "#fff", "center");
    txt(g, label, x + w / 2 + (down ? 1 : 0), y + h / 2 + 1 + (down ? 1 : 0), size, off ? "#808080" : "#000", "center");
  }
  function sprite(w, h, fn) {
    const c = document.createElement("canvas"); c.width = Math.ceil(w * D); c.height = Math.ceil(h * D);
    const g = c.getContext("2d"); g.scale(D, D); plainText(g); fn(g); return c;
  }
  let hamSpr = null;
  function arrow(g, x, y, u) {   // his own pointer: marble, with a gold edge
    g.save(); g.translate(x, y); g.shadowColor = "#ffb52e"; g.shadowBlur = 14 * D;
    ARROW.forEach((row, j) => [...row].forEach((p, i) => {
      if (p !== " ") {
        g.fillStyle = p === "1" ? "#c88410" : (i + j) % 5 ? "#f4f4fa" : "#c9cbd8"; g.fillRect(i * u, j * u, u, u); if (i === 0 && j === 0) g.shadowBlur = 0;
      }
    }));
    g.restore();
  }

  /* ------------------------------------------------------------------ sound */
  let ac = null, bus = null, crunch = null, muted = store.get("muted") === "1";
  const snd = {
    start() {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ac = new AC(); bus = ac.createGain(); bus.gain.value = muted ? 0 : .22;
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; bus.connect(comp).connect(ac.destination);
        crunch = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);     // noise held for a few samples, so it sounds 8-bit
        const d = crunch.getChannelData(0); let v = 0, n = 0;
        for (let i = 0; i < d.length; i++) { if (n-- <= 0) { v = Math.random() * 2 - 1; n = 2 + Math.random() * 6 | 0; } d[i] = v; }
      }
      if (ac.state === "suspended" && !paused) ac.resume();
    },
    noise(type, f0, f1, dur, vol, at = 0, q = .8) {
      if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = crunch; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .6, dur + .02);
    },
    tone(type, f0, f1, dur, vol, at = 0) {
      if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
    },
    hit() {
      const p = 1 + Math.min(combo, 30) * .022; snd.noise("bandpass", 2600 * p, 900 * p, .06, .9); snd.tone("square", 250 * p, 80, .055, .28);
      snd.tone("sine", 150, 55, .09, .6);
    },
    smash(big) {
      const p = 1 + Math.min(combo, 30) * .022;
      snd.noise("lowpass", 7000, 500, big ? .3 : .2, 1.1); snd.noise("bandpass", 1500 * p, 400, .12, .7, .02); snd.tone("sine", 175, 38, big ? .3 : .2, 1.1);
      for (let i = 0; i < (big ? 7 : 4); i++) snd.tone("triangle", rnd(1300, 3400) * p, rnd(900, 1500), .05, .16, .015 + i * rnd(.012, .03));
    },
    stone() { snd.tone("triangle", rnd(820, 980), 620, .05, .5); snd.noise("highpass", 3200, 2400, .035, .5); snd.tone("sine", 120, 60, .09, .7); },
    tick() { snd.noise("bandpass", 3800, 2800, .025, .35); },
    ding(v = .1) { snd.tone("sine", 660, 655, .16, v); snd.tone("sine", 990, 985, .22, v * .7, .03); },
    click() { snd.noise("bandpass", 2400, 2000, .018, .7); snd.tone("square", 900, 500, .02, .15); },
    up() { snd.tone("square", 520, 530, .05, .12); snd.tone("square", 780, 790, .09, .12, .05); },
    clunk() { snd.tone("triangle", 190, 150, .08, .5); },
    off() { snd.tone("sawtooth", 900, 40, .4, .3); snd.noise("lowpass", 3000, 100, .3, .5); },
    /* he mumbles: one low blip for each vowel */
    mumble(s) {
      if (!ac) return; const F = { a: [760, 1200], e: [480, 1750], i: [320, 2100], o: [500, 850], u: [340, 760] }; let at = 0;
      for (const v of (s.toLowerCase().match(/[aeiou]+/g) || []).slice(0, 9)) {
        const t = ac.currentTime + at, o = ac.createOscillator(), out = ac.createGain(), p = rnd(84, 98);
        o.type = "sawtooth"; o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * .86, t + .12);
        out.gain.setValueAtTime(.0001, t); out.gain.linearRampToValueAtTime(2.4, t + .02); out.gain.exponentialRampToValueAtTime(.001, t + .13);
        for (const f of F[v[0]]) { const b = ac.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = 6; o.connect(b).connect(out); }
        out.connect(bus); o.start(t); o.stop(t + .15); at += .125;
      }
    },
  };
  function setMuted(m) {
    muted = m; store.set("muted", m ? 1 : 0); muteBtn.setAttribute("aria-pressed", m); muteBtn.setAttribute("aria-label", m ? "Unmute" : "Mute");
    if (ac) bus.gain.value = m ? 0 : .22;
  }
  const buzz = (ms) => { if (!calm.matches && lastPointer === "touch" && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); };

  /* ------------------------------------------------------- sky, taskbar, him */
  const img = new Image(); let sky, decals, dg, bar, rubble, rg, heap = [];
  const st = { s: .5, x: 0, y: 0, stage: 0, rot: -.05, v: 0, dx: 0, flash: 0, say: "", sayT: 0, sayFor: 0, quiet: 0, zT: 0, zs: [], layers: null,
    eye: 0, gold: [0, 0, 0, 0] };

  function buildSky() {
    sky = sprite(W, H, (g) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      const haze = (x, y, r, c) => {
        const a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, c); a.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = a;
        g.fillRect(0, 0, W, H);
      };
      const m = Math.max(W, H); haze(W * .72, H * .18, m * .5, "rgba(24,28,92,.55)"); haze(W * .19, H * .8, m * .38, "rgba(66,16,84,.42)");
      const r = seeded(77), n = W * H / 7600;
      for (let i = 0; i < n; i++) {
        const b = r(); g.fillStyle = `rgba(235,235,255,${.25 + b * .5})`; const z = b > .82 ? 2 : 1; g.fillRect(r() * W | 0, r() * H | 0, z, z);
      }
    });
    decals = sprite(W, H, () => {}); dg = decals.getContext("2d");
    bar = sprite(W, TB, (g) => {
      g.fillStyle = "#c0c0c0"; g.fillRect(0, 0, W, TB); g.fillStyle = "#dfdfdf"; g.fillRect(0, 0, W, 1); g.fillStyle = "#fff"; g.fillRect(0, 1, W, 1);
    });
    rubble = sprite(W, RUB, () => {}); rg = rubble.getContext("2d"); heap = new Array(Math.ceil(W / 6)).fill(0);
  }

  function buildStatue() {
    st.s = small ? Math.min(.44, H * .385 / 730) : Math.min(.6, H * .5 / 730);
    st.x = W / 2 - 370 * st.s; st.y = floor - 1472 * st.s;
    if (!img.naturalWidth) return;
    const s = st.s, w = 736 * s, h = 1472 * s, pad = 30;
    const layer = (fn) => sprite(w + pad * 2, h + pad, (g) => { g.translate(pad, pad); fn(g); });
    const cut = (g, mode, pts) => { g.globalCompositeOperation = mode; path(g, pts, s); g.fill(); g.globalCompositeOperation = "source-over"; };
    const head = layer((g) => { g.drawImage(img, 0, 0, w, h); cut(g, "destination-in", HEAD); });
    // the body keeps a little of the jaw, so a lifted head shows shadow and not sky
    const inner = HEAD.map(([x, y]) => y > 895 && x > 260 ? [x - 8, y - 14] : [x, y]);
    const body = layer((g) => { g.drawImage(img, 0, 0, w, h); cut(g, "destination-out", inner); });
    const glow = (src, color, blur) => sprite(w + pad * 2, h
        + pad, (g) => { g.shadowColor = color; g.shadowBlur = blur * D; g.drawImage(src, 0, 0, w + pad * 2, h + pad); g.drawImage(src, 0, 0, w + pad * 2, h + pad); });
    const cracks = (seed, starts, src) => layer((g) => {
      const r = seeded(seed), lines = [];
      const grow = (x, y, a, len, deep) => {
        const pts = [[x, y]];
        while (len > 0) {
          const d = 9 + r() * 15; a += (r() - .5) * 1.25; x += Math.cos(a) * d; y += Math.sin(a) * d; len -= d; pts.push([x, y]);
          if (deep && r() < .3) grow(x, y, a + (r() < .5 ? -1 : 1) * (.6 + r() * .6), len * .55, deep - 1);
        }
        lines.push([pts, deep]);
      };
      starts.forEach(([x, y, a, len]) => grow(x, y, a, len, 2));
      const stroke = (c, wide, blur) => {
        g.strokeStyle = c; g.shadowColor = "#ff9a10"; g.shadowBlur = blur * D;
        for (const [p, deep] of lines) {
          g.lineWidth = Math.max(.8, wide * (.45 + deep * .3) * s); g.beginPath();
          p.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.stroke();
        }
      };
      g.lineJoin = "round"; stroke("rgba(255,140,20,.55)", 11, 10); stroke("#ffb52e", 6, 4); stroke("#fff6cf", 2.6, 0);
      g.globalCompositeOperation = "destination-in"; g.shadowBlur = 0; g.drawImage(src, -pad, -pad, w + pad * 2, h + pad);
    });
    st.layers = {
      w: w + pad * 2, h: h + pad, pad, head, body,
      headBlue: glow(head, "rgba(92,104,230,.5)", 15), bodyBlue: glow(body, "rgba(92,104,230,.5)", 15),
      headGold: glow(head, "rgba(255,160,30,.95)", 20), bodyGold: glow(body, "rgba(255,160,30,.95)", 20),
      cracks: [
        [cracks(11, [[432, 985, 2.2, 150]], body), cracks(21, [[318, 905, -1.9, 70]], head)],
        [cracks(12, [[190, 1040, 1.2, 190], [560, 1035, 2, 190]], body), cracks(22, [[262, 905, -1.2, 90], [360, 780, 2, 90]], head)],
        [cracks(13, [[375, 1080, 1.6, 300], [120, 1180, 1.4, 180], [330, 960, 1.9, 150]], body), cracks(23, [[300, 760, 1.7, 130], [400, 850, 3.4, 110]], head)],
        [cracks(14, [[620, 1130, 1.7, 300], [470, 1180, 1.3, 260], [270, 1190, 1.6, 270], [150, 1100, .2, 200]], body),
          cracks(24, [[250, 800, .8, 120], [330, 870, -.6, 120], [280, 950, -1.4, 110]], head)],
      ],
    };
  }

  const headTop = () => st.y + 742 * st.s;
  function onStatue(x, y) {
    if (y >= floor) return ""; const a = (x - st.x) / st.s, b = (y - st.y) / st.s; return inside(HEAD, a, b) ? "head" : inside(BODY, a, b) ? "body" : "";
  }

  function say(line, secs = 1.7, force = false) {
    if (!force && st.quiet > 0) return;
    st.say = line; st.sayT = 0; st.sayFor = secs; st.quiet = secs * .8; snd.mumble(line);
  }
  const rage = () => broken + statueHits * .35;

  /* ----------------------------------------------------------------- things */
  function add(o) { Object.assign(o, { rot: 0, vr: 0, tilt: 0, ox: 0, oy: 0, vx: 0, vy: 0, flash: 0, sq: 0, age: 0, max: o.hp, dead: false }); things.push(o); return o; }

  function popup(def, at, hp) {
    const [title, kind, lines, buttons, fill] = def, F = 20;
    const text = Math.max(0, ...lines.map((l) => widthOf(l, F)));
    let w, h;
    if (kind === "tiny") { w = 118; h = 66; }
    else if (kind === "bar") { w = Math.max(230, text + 32); h = 96; }
    else if (kind === "note") { w = 226; h = 150; }
    else if (kind === "paint") { w = 178; h = 190; }
    else { w = Math.max(190, text + 78, widthOf(title, 20) + 50); h = 86 + lines.length * 20; }
    w = Math.round(w); h = Math.round(h);
    const spr = sprite(w, h, (g) => {
      win(g, 0, 0, w, h, title);
      if (kind === "tiny") txt(g, lines[0], w / 2, 46, 24, "#000", "center");
      else if (kind === "bar") {
        txt(g, lines[0], 16, 43, F); sunken(g, 14, 58, w - 28, 24, "#fff"); g.fillStyle = "#000080";
        for (let x = 18, i = 0; x < 16 + (w - 32) * fill; x += 12, i++) g.fillRect(x, 62, 9, 16);
      }
      else if (kind === "note") { sunken(g, 6, 30, w - 12, h - 36); lines.forEach((l, i) => txt(g, l, 16, 50 + i * 24, F)); }
      else if (kind === "paint") { sunken(g, 6, 30, w - 12, h - 36, "#6fb7e8"); icon(g, "bust", 25, 42, 128); g.fillStyle = "#e04040"; g.fillRect(65, 90, 16, 8); }
      else {
        icon(g, kind, 16, 30 + lines.length * 10 - 4, 32); lines.forEach((l, i) => txt(g, l, 62, 48 + i * 20, F));
        const bw = Math.max(72, ...buttons.map((b) => widthOf(b, F) + 24)), total = buttons.length * (bw + 8) - 8;
        buttons.forEach((b, i) => button(g, b, Math.round((w - total) / 2) + i * (bw + 8), h - 38, bw, 28, F));
      }
    });
    const p = at || spot(w, h);
    const o = add({ kind: "popup", def, x: clamp(p.x, w / 2 + 4, W - w / 2 - 4), y: clamp(p.y, h / 2 + 62, floor - h / 2 - 8), w, h, spr,
      hp: hp || (kind === "tiny" ? 1 : kind === "note" || kind === "paint" ? 3 : 2), big: kind === "note" || kind === "paint" });
    snd.ding(.08);
    return o;
  }

  /* somewhere free, in reach of the hammer, and not on his face */
  function spot(w, h) {
    let bestP = null, bestS = 1e9; const top = small ? 62 : 66, fx = st.x + 310 * st.s, fy = headTop() + 90 * st.s;
    for (let i = 0; i < 26; i++) {
      const x = rnd(w / 2 + (small ? 6 : 104), W - w / 2 - 6), y = rnd(top + h / 2, floor - h / 2 - 20); let s = 0;
      for (const o of things) {
        const ox = Math.min(x + w / 2, o.x + o.w / 2) - Math.max(x - w / 2, o.x - o.w / 2), oy = Math.min(y + h / 2, o.y + o.h / 2) - Math.max(y - h / 2, o.y - o.h / 2);
        if (ox > 0 && oy > 0) s += ox * oy / (w * h) * 900;
      }
      if (Math.abs(x - fx) < w / 2 + 110 * st.s && Math.abs(y - fy) < h / 2 + 110 * st.s) s += 650;
      const d = Math.hypot(x - ham.x, y - ham.y); s += d < 90 ? 160 : Math.max(0, d - 330) * .9; s += rnd(0, 60);
      if (s < bestS) { bestS = s; bestP = { x, y }; }
    }
    return bestP;
  }

  function deskIcon(slot, fresh) {
    const [art, name] = fresh ? SLOTS[slot]
      : ((n) => [/^(New|old|back|Do)/.test(n) ? "folder" : pick(["briefcase", "terminal", "envelope"]), n])(AGAIN[newN++ % AGAIN.length]);
    const w = small ? Math.min(118, W / 3 - 2) : 92, lines = wrap(name, 18, w - 4), h = 56 + lines.length * 17;
    const spr = sprite(w, h, (g) => {
      icon(g, art, w / 2 - 24, 2, 48);
      lines.forEach((l, i) => { txt(g, l, w / 2 + 1, 60 + i * 17 + 1, 18, "#000", "center"); txt(g, l, w / 2, 60 + i * 17, 18, "#fff", "center"); });
    });
    const p = iconAt(slot);
    return add({ kind: "icon", slot, name: fresh ? name : "", x: p.x, y: p.y + (h - 73) / 2, w, h, spr, hp: 2, drop: fresh ? 0 : 1 });
  }
  function iconAt(i) {
    if (small) return { x: W / 2 + (i % 3 - 1) * Math.min(122, W / 3), y: 102 + (i / 3 | 0) * 86 };
    const rows = Math.max(1, Math.floor((floor - 24) / 90)); return { x: 52 + (i / rows | 0) * 96, y: 50 + (i % rows) * 90 + (i % rows > 2 && rows > 5 ? 14 : 0) };
  }
  function startButton() {
    const label = ["Start", "Stop", "Stop it", "Please", "Haih"][startN++ % 5], w = Math.round(widthOf(label, 22) + 44), h = TB - 7;
    add({ kind: "bar", name: label === "Start" ? "Start" : "", id: "start", x: 4 + w / 2, y: floor + TB / 2 + .5, w, h, hp: 2, drop: startN > 1 ? 1 : 0,
      spr: sprite(w, h, (g) => { raised(g, 0, 0, w, h); icon(g, "logo", 8, h / 2 - 9, 18); txt(g, label, 31, h / 2 + 1, 22); }) });
  }
  function trayClock() {
    const now = new Date(), t = (now.getHours() % 12 || 12) + ":" + String(now.getMinutes()).padStart(2, "0") + (now.getHours() < 12 ? " AM" : " PM");
    const label = [t, "25:61", "Lunch", "Late", "No"][clockN++ % 5], w = 88, h = TB - 7;
    add({ kind: "bar", name: clockN === 1 ? "Clock" : "", id: "clock", x: W - 4 - w / 2, y: floor + TB / 2 + .5, w, h, hp: 2, drop: clockN > 1 ? 1 : 0,
      spr: sprite(w, h, (g) => {
        g.fillStyle = "#c0c0c0"; g.fillRect(0, 0, w, h); edge(g, 0, 0, w, h, "#808080", "#fff"); txt(g, label, w / 2, h / 2 + 1, 20, "#000", "center");
      }) });
  }
  function desktop() { things = []; startN = clockN = newN = 0; SLOTS.forEach((_, i) => deskIcon(i, true)); startButton(); trayClock(); }

  /* ----------------------------------------------------------- breaking them */
  const cellsOf = (o, size) => {
    const cols = Math.max(1, Math.round(o.w / size)), rows = Math.max(1, Math.round(o.h / size));
    const c = document.createElement("canvas"); c.width = cols; c.height = rows; const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(o.spr, 0, 0, cols, rows); let px = null; try { px = g.getImageData(0, 0, cols, rows).data; } catch { /* keep every cell */ }
    return { cols, rows, cw: o.w / cols, ch: o.h / rows, px };
  };
  function shard(o, sx, sy, w, h, x, y, vx, vy) {
    if (shards.length >= shardCap) shards.splice(0, 1);
    shards.push({ img: o.spr, k: o.spr.width / o.w, sx, sy, w, h, x, y, vx, vy, t: 0, life: rnd(.65, 1.2), b: 0, keep: Math.random() < .45 });
  }
  function grit(x, y, n, colors, power = 1) {
    if (calm.matches) n = n / 2 | 0;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), v = rnd(80, 520) * power;
      dust.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160 * power, s: pick([2, 3, 3, 4, 5]), c: pick(colors), t: 0, life: rnd(.25, .65) });
    }
  }

  function crack(o, lx, ly, n = 5) {  // broken glass: long straight splinters, a fork, and cross pieces near the hit
    const g = o.spr.getContext("2d"), k = o.spr.width / o.w; g.setTransform(k, 0, 0, k, 0, 0);
    g.globalCompositeOperation = "source-atop"; const a0 = rnd(0, 6.28), reach = Math.min(150, Math.max(36, Math.hypot(o.w, o.h) * .5)), cuts = [], ring = [];
    const line = (x, y, a, len, wide, thin) => { const u = x + Math.cos(a) * len, v = y + Math.sin(a) * len; cuts.push([x, y, u, v, wide, thin]); return [u, v]; };
    for (let i = 0; i < n; i++) {
      const a = a0 + i * 6.283 / n + rnd(-.24, .24), len = reach * rnd(.6, 1.1), bend = a + rnd(-.2, .2), [x, y] = line(lx, ly, a, len * .45, 3.6, 2.2);
      line(x, y, bend, len * .55, 2.2, .5);
      if (Math.random() < .7) line(x, y, a + pick([-1, 1]) * rnd(.5, .85), len * rnd(.25, .42), 1.8, .5);
      const r = reach * rnd(.18, .44); ring.push([lx + Math.cos(a) * r, ly + Math.sin(a) * r]);
    }
    ring.forEach(([x, y], i) => { const [u, v] = ring[(i + 1) % n]; if (Math.random() < .45) cuts.push([x, y, u, v, 2, .8]); });
    for (const [c, off] of [["rgba(255,255,255,.9)", 1.3], ["#0a0a0a", 0]]) for (const [x, y, u, v, p, q] of cuts) {
      const d = Math.hypot(u - x, v - y) || 1, nx = (y - v) / d / 2, ny = (u - x) / d / 2; g.fillStyle = c; g.beginPath();
      g.moveTo(x + nx * p + off, y + ny * p + off); g.lineTo(u + nx * q + off, v + ny * q + off); g.lineTo(u - nx * q + off, v - ny * q + off);
      g.lineTo(x - nx * p + off, y - ny * p + off); g.fill();
    }
    g.globalCompositeOperation = "source-over";
  }
  function dent(o, x, y) {          // first hits: crack it and knock a few pixels out
    const [ax, ay] = local(o, x, y), lx = clamp(ax + o.w / 2, 4, o.w - 4), ly = clamp(ay + o.h / 2, 4, o.h - 4), size = o.kind === "popup" ? 9 : 6,
      c = cellsOf(o, size), R = o.kind === "popup" ? 21 : 11, holes = [];
    for (let j = 0; j < c.rows; j++) for (let i = 0; i < c.cols; i++) {
      const cx = (i + .5) * c.cw, cy = (j + .5) * c.ch, d = Math.hypot(cx - lx, cy - ly);
      if (d > R * rnd(.55, 1.15) || (c.px && c.px[(j * c.cols + i) * 4 + 3] < 60)) continue;
      const a = Math.atan2(cy - ly, cx - lx) + rnd(-.5, .5), v = rnd(140, 420);
      holes.push([i * c.cw, j * c.ch]);
      dust.push({ x: o.x - o.w / 2 + cx, y: o.y - o.h / 2 + cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, s: size - 2,
        c: c.px ? `rgb(${c.px[(j * c.cols + i) * 4]},${c.px[(j * c.cols + i) * 4 + 1]},${c.px[(j * c.cols + i) * 4 + 2]})` : "#c0c0c0", t: 0,
        life: rnd(.4, .8) });
    }
    crack(o, lx, ly, o.kind === "popup" ? 6 : 4);
    const g = o.spr.getContext("2d"); for (const [a, b] of holes) g.clearRect(a, b, c.cw + .3, c.ch + .3);
  }
  function burst(o, x, y, force = 1) {
    const c = cellsOf(o, o.kind === "popup" || o.kind === "modal" ? (small ? 11 : 10) : 6), L = o.x - o.w / 2, T = o.y - o.h / 2;
    x = clamp(x, L, L + o.w); y = clamp(y, T, T + o.h);
    for (let j = 0; j < c.rows; j++) for (let i = 0; i < c.cols; i++) {
      if (c.px && c.px[(j * c.cols + i) * 4 + 3] < 60) continue;
      if (calm.matches && (i + j) % 2) continue;
      const cx = L + (i + .5) * c.cw, cy = T + (j + .5) * c.ch, d = Math.hypot(cx - x, cy - y), a = Math.atan2(cy - y, cx - x) + rnd(-.35, .35),
        v = (rnd(180, 760) / (1 + d / 170) + 60) * force;
      shard(o, i * c.cw, j * c.ch, c.cw, c.ch, cx - c.cw / 2, cy - c.ch / 2, Math.cos(a) * v, Math.sin(a) * v - rnd(80, 330));
    }
    grit(x, y, 16, ["#fff", "#ffe45c", "#dfdfdf", "#1084d0"], 1.15 * force);
    for (const q of things) if (q !== o) {
      const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < 240) { const p = (1 - d / 240) * 420; q.vx += dx / d * p; q.vy += dy / d * p; q.vr += rnd(-1, 1) * p * .006; }
    }
  }
  function pause(ms) {
    if (clockT - lastFreeze > .09) { freeze = Math.max(freeze, ms / 1000); lastFreeze = clockT + ms / 1000; }
  }     // hit-pause, never stacked up by fast clicking
  function rock(v) { if (!calm.matches) shake = Math.min(1, shake + v); }
  const mult = () => combo >= 60 ? 5 : combo >= 38 ? 4 : combo >= 20 ? 3 : combo >= 8 ? 2 : 1;
  function award(n, x, y, big) {
    const before = mult(); combo++; comboT = COMBO; const m = mult(); n *= m; score += n;
    if (m > before) { snd.up(); hud.bump = 1; }
    const px = clamp(x + (lastPointer === "touch" ? 0 : -50) + rnd(-12, 12), 36, W - (y < 170 ? 92 : 36)), py = Math.max(98, y - (lastPointer === "touch" ? 62 : 40));
    let top = py;
    for (const p of [...pops].reverse()) {
      const at = popY(p);
      if (Math.abs(p.x + p.vx * p.t - px) < 74 && at > top - 30 && at < top + 24) { p.t = Math.max(p.t, .4); p.y += top - 30 - popY(p); top -= 30; }
    }   // older ones move up and fade
    hud.pop = 1;
    pops.push({ s: "+" + n, x: px, y: py, t: 0, vx: rnd(-26, 26), size: (big ? 36 : 25) + m * 2, c: ["#fff", "#ffe45c", "#ffc23c", "#ff9a3c", "#ff6a4a"][m - 1] });
  }
  function after(s, fn) { timers.push([s, fn]); }

  function hitThing(o, x, y) {
    o.hp--; o.flash = 1; o.sq = 1;
    const side = clamp((x - o.x) / (o.w / 2), -1, 1); o.vr += side * (o.kind === "popup" ? 1.7 : 3) + rnd(-.3, .3); o.vy += 190; o.vx += rnd(-60, 60);
    if (o.hp > 0) {
      dent(o, x, y); if (o.kind === "popup") o.tilt = clamp(o.tilt + side * .055 + rnd(-.02, .02), -.13, .13);
      award(10, x, y); snd.hit(); pause(34); rock(.2); buzz(8); return;
    }
    o.dead = true; broken++; burst(o, x, y, o.big ? 1.2 : 1); award(o.big ? 100 : o.small ? 30 : 50, x, y, true); snd.smash(o.big);
    pause(o.big ? 90 : 62); rock(o.big ? .5 : .36); buzz(22);
    if (o.name && SORRY[o.name]) {
      const [k, l] = SORRY[o.name], n = o.name, p = { x: o.x + (small ? 0 : 170), y: o.y + (o.kind === "bar" ? -100 : small ? 80 : 20) };
      after(.3, () => popup([n, k, l, ["OK"]], p));
    }
    if (o.kind === "icon") after(rnd(2.6, 4.2), () => deskIcon(o.slot, false));
    if (o.id === "start") after(3.2, startButton);
    if (o.id === "clock") after(3.8, trayClock);
    spawnT = Math.min(spawnT, .16);
  }
  function hitStatue(part, x, y) {
    statueHits++; st.flash = 1; st.dx += rnd(3, 6) * (x < W / 2 ? 1 : -1);
    st.v += part === "head" ? (x < st.x + 330 * st.s ? 5.5 : -5.5) : 1.6 * (Math.random() < .5 ? -1 : 1);
    grit(x, y, 12, st.stage > 1 ? ["#fff", "#c9cbd8", "#8b8d9c", "#ffb52e", "#ffe45c"] : ["#fff", "#c9cbd8", "#8b8d9c"], .9);
    award(5, x, y); snd.stone(); pause(30); rock(.22); buzz(12);
    if (st.stage && st.quiet <= 0) say(pick(OUCH), 1.1);
  }
  function hitSky(x, y) {            // even a miss leaves a mark
    dg.setTransform(D, 0, 0, D, 0, 0); dg.strokeStyle = "rgba(205,215,255,.5)"; dg.lineWidth = 1; const n = 5 + Math.random() * 3 | 0, a0 = rnd(0, 6);
    for (let i = 0; i < n; i++) {
      let a = a0 + i * 6.283 / n, p = x, q = y; dg.beginPath(); dg.moveTo(p, q);
      for (let k = 0; k < 2; k++) { a += rnd(-.22, .22); const d = rnd(5, 14); p += Math.cos(a) * d; q += Math.sin(a) * d; dg.lineTo(p, q); } dg.stroke();
    }
    dg.fillStyle = "#cdd7ff"; dg.fillRect(x - 1.5, y - 1.5, 3, 3); grit(x, y, 4, ["#cdd7ff", "#5c68e6"], .6); snd.tick(); rock(.06);
  }

  /* ----------------------------------------------------------------- hammer */
  const ham = { x: 0, y: 0, tx: 0, ty: 0, t: 9, seen: 9 };
  let lastPointer = matchMedia("(pointer: coarse)").matches ? "touch" : "mouse", keyAim = null, keyAt = 0, keyWaiting = false;
  const painted = () => [...things.filter((o) => o.kind !== "popup"), ...things.filter((o) => o.kind === "popup")];   // back to front, windows over icons
  const local = (o, x, y) => {
    const dx = x - o.x - o.ox, dy = y - o.y - o.oy, c = Math.cos(o.rot), s = Math.sin(o.rot); return [dx * c + dy * s, dy * c - dx * s];
  };   // same spot on a tilted, swinging window
  function target(x, y, m = lastPointer === "touch" ? 16 : 5) {      // whatever you see on top there, or the nearest thing for a near miss
    let near = null, nd = m;
    for (const o of painted().reverse()) {
      const [a, b] = local(o, x, y), d = Math.max(Math.abs(a) - o.w / 2, Math.abs(b) - o.h / 2); if (d <= 0) return o; if (d < nd) { nd = d; near = o; }
    }
    return near;
  }
  const covered = (o) => !o.him && target(o.x + o.ox, o.y + o.oy, 0) !== o;
  function strike(x, y, key = false) {
    const gap = ham.t; ham.x = ham.tx = x; ham.y = ham.ty = y; ham.t = 0; ham.seen = 0; oyen.strike(x, y);
    if (state === "title") return begin(x, y);
    if (state === "result") {              // Again wakes up after half a second, then takes any press; elsewhere a masher waits a little longer
      if (modal.press || stateT < AWAKE) return; const on = !key && Math.abs(x - modal.x) < 88 && Math.abs(y - againY(modal) - 23) < 31;
      if (on || gap > .3 || stateT > 1) { modal.press = { x, y, t: 0 }; snd.click(); } return;
    }
    if (state === "end") { snd.clunk(); pops.push({ s: pick(["no", "nope", "tak"]), x, y: y - 40, t: 0, vx: 0, size: 26, c: "#c9cbd8" }); return; }
    stars.push({ x, y, t: 0, a: rnd(0, 1.5) });
    const o = target(x, y); if (o) return hitThing(o, x, y);
    const part = onStatue(x, y); if (part) return hitStatue(part, x, y);
    if (y >= floor) { snd.clunk(); grit(x, y, 6, ["#fff", "#808080"], .7); rock(.1); return; }
    hitSky(x, y);
  }

  /* ------------------------------------------------------------------ round */
  function begin(x, y) {
    const m = modal; modal = null; end = null; state = "play"; stateT = 0; time = ROUND; score = broken = statueHits = combo = comboT = 0;
    shards = []; dust = []; pops = []; stars = []; timers = []; deck = []; spawnT = .45; cascades = [20, 10.5]; keyAim = null; hud.shown = 0;
    Object.assign(st, { stage: 0, say: "", sayT: 9, quiet: 0, gold: [0, 0, 0, 0], eye: 0 }); counted = 3;
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.clearRect(0, 0, decals.width, decals.height); rg.setTransform(1, 0, 0, 1, 0, 0);
    rg.clearRect(0, 0, rubble.width, rubble.height); heap.fill(0);
    desktop(); cv.style.cursor = "none"; live.textContent = "";
    if (m) {
      if (m.made[0] === "result") button(m.spr.getContext("2d"), "Again", m.w / 2 - 80, m.h - 86, 160, 46, 30, true);
      crack(m, clamp(x - m.x + m.w / 2, 0, m.w), clamp(y - m.y + m.h / 2, 0, m.h), 6); burst(m, x, y, 1.25);
    }
    stars.push({ x, y, t: 0, a: 0 }); snd.smash(true); freeze = .07; rock(.5); buzz(25);
  }
  let counted = 3;
  function play(dt) {
    time -= dt; if ((comboT -= dt) <= 0) combo = 0;
    for (const t of timers) t[0] -= dt; const due = timers.filter((t) => t[0] <= 0); timers = timers.filter((t) => t[0] > 0); due.forEach((t) => t[1]());
    const n = things.filter((o) => o.kind === "popup" && !o.small).length, want = (small ? 3 : 4) + (time < 20) + (time < 10);
    if ((spawnT -= dt) <= 0 && n < want) {
      if (!deck.length) deck = POPUPS.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
      const open = things.map((o) => o.def), i = deck.findIndex((d) => !open.includes(d)); if (i >= 0) popup(deck.splice(i, 1)[0]); else deck = [];
      spawnT = n < 2 ? .14 : rnd(.3, .6);
    }
    if (cascades.length && time < cascades[0]) { cascades.shift(); cascade(); }
    const stage = STAGES.filter((s) => rage() >= s).length;
    if (stage > st.stage) { st.stage = stage; st.v += 4; if (time > 3.6) say(STAGE_LINES[stage - 1], stage === 1 ? 1.2 : 2, true); }
    if (time <= counted && counted > 0) { say(["Tiga.", "Dua.", "Satu."][counted - 1], .95, true); st.stage = Math.max(st.stage, 1); st.v += 3; counted--; }
    if (time <= 0) finish();
  }
  function cascade() {               // the classic trail of stuck windows, each one a single hit
    oyen.wake(); const n = small ? 6 : 8, step = small ? 21 : 26, w = 196, h = 94, dir = ham.x < W / 2 ? 1 : -1, span = (n - 1) * step;
    const x0 = clamp(ham.x + dir * 150 - dir * span / 2, w / 2 + 4 + (dir < 0 ? span : 0), W - w / 2 - 4 - (dir > 0 ? span : 0)),
      y0 = clamp(ham.y - span / 2, 64 + h / 2, floor - h / 2 - span - 8);
    for (let i = 0; i < n; i++) after(i * .055, () => {
      const o = popup(["Error", "x", ["Error: error."], []], { x: x0 + dir * i * step, y: y0 + i * step }, 1); o.small = true;
    });
  }
  function finish() {
    time = 0; state = "end"; stateT = 0; combo = 0; keyAim = null; timers = [];
    const r = rage(), tier = TIERS.filter((t) => r >= t).length;
    things.filter((o) => o.kind === "popup").forEach((o, i) => { o.closing = .12 + i * .035; });
    end = { tier, step: 0, fake: 0 };
    st.stage = [Math.max(1, st.stage), 3, 5, 5][tier]; st.v += 3; say(["Tu je?", "Dah. Buang.", "Cukup.", "Balik rumah."][tier], CLICK[tier], true);
  }
  function result() {
    state = "result"; stateT = 0; const tier = end.tier, isBest = score > best; if (isBest) { best = score; store.set("best", best); }
    const verdict = !broken && !statueHits ? "You broke nothing. He respects that." : statueHits > 24 && statueHits > broken * 2
      ? "You mostly hit him. That was personal." : pick(VERDICTS[tier]);
    const foot = `Broke ${broken}. ` + (tier < 3 ? "Break more. He gets worse." : "He has nothing worse.");
    modal = windowModal("result", { score, isBest, verdict, foot });
    live.textContent = `Score ${comma(score)}. Best ${comma(best)}. ${verdict} Press Space to play again.`;
    cv.style.cursor = ""; Object.assign(st, { stage: 0, quiet: 0 }); if (tier < 3) snd.ding(.12);
    ham.seen = 9;
  }
  function windowModal(kind, d) {
    const w = Math.min(344, W - 24), lines = kind === "result" ? evenly(d.verdict, 24, w - 40) : null, h = kind === "title" ? 214 : 226 + lines.length * 24;
    const spr = sprite(w, h, (g) => {
      win(g, 0, 0, w, h, "smash.exe");
      if (kind === "title") {
        txt(g, "Break everything.", w / 2, 64, 34, "#000", "center"); txt(g, "You have 30 seconds.", w / 2, 95, 26, "#000", "center");
        button(g, "Smash", w / 2 - 80, 122, 160, 48, 30);
        if (lastPointer === "touch" && w > 300) {
          g.save(); g.translate(w - 48, 146); g.rotate(-.5); g.imageSmoothingEnabled = false; g.drawImage(hamSpr, -30, -17, 61, 34); g.restore();
        }
        sunken(g, 5, h - 31, w - 10, 26, "#c0c0c0"); txt(g, best ? "Best " + comma(best) : "He is having a quiet day.", 14, h - 17, 20);
      } else {
        sunken(g, 18, 38, w - 36, 60, "#000"); txt(g, comma(d.score), w / 2, 68, 50, "#ff3b30", "center");
        txt(g, d.isBest ? "New best!" : "Best " + comma(best), w / 2, 115, 22, d.isBest ? "#c00000" : "#404040", "center");
        lines.forEach((l, i) => txt(g, l, w / 2, 142 + i * 24, 24, "#000", "center"));
        sunken(g, 5, h - 31, w - 10, 26, "#c0c0c0"); txt(g, d.foot, 14, h - 17, w < 335 ? 18 : 19);
      }
    });
    const o = { kind: "modal", spr, w, h, x: W / 2, y: modalY(h, kind), age: 0, made: [kind, d] };
    if (W >= 600 && !(d && end.tier === 3) && o.y + h / 2 > headTop() + 16) {
      o.x = W - w / 2 - 12; o.y = Math.max(h / 2 + 4, floor - h / 2 - 8);
    }   // short screen: stand beside him, not on his head
    return o;
  }
  const modalY = (h, kind) => Math.max(h / 2 + (W < 470 ? 60 : 8), Math.min(H * .4, headTop() - h / 2 - (kind === "title" ? 40 : 24)));

  /* ----------------------------------------------------------------- update */
  const hud = { shown: 0, pop: 0, bump: 0 };
  function update(dt) {
    for (const o of things) {
      o.age += dt; const drag = Math.exp(-9 * dt);
      o.vx = (o.vx - o.ox * 420 * dt) * drag; o.vy = (o.vy - o.oy * 420 * dt) * drag; o.ox += o.vx * dt; o.oy += o.vy * dt;
      o.vr = (o.vr - (o.rot - o.tilt) * 380 * dt) * drag; o.rot += o.vr * dt; o.flash = Math.max(0, o.flash - dt * 11); o.sq = Math.max(0, o.sq - dt * 9);
      if (o.closing !== undefined && (o.closing -= dt) <= 0) { o.dead = true; snd.tick(); }
    }
    things = things.filter((o) => !o.dead); if (modal) modal.age += dt;
    const G = 1900;
    for (let i = shards.length - 1; i >= 0; i--) {
      const p = shards[i]; p.t += dt; p.vy += G * dt; p.vx *= Math.exp(-.7 * dt); p.x += p.vx * dt; p.y += p.vy * dt;
      let gone = p.t > p.life || p.x < -40 || p.x > W + 40;
      if (p.y + p.h > floor && p.vy > 0) {
        const c = clamp(p.x / 6 | 0, 0, heap.length - 1), top = floor - heap[c];
        if (p.y + p.h > top) { if (p.b++ < 1 && p.vy > 260) { p.y = top - p.h; p.vy *= -rnd(.2, .42); p.vx *= .6; } else { if (p.keep) settle(p); gone = true; } }
      }
      if (gone) { shards[i] = shards[shards.length - 1]; shards.pop(); }
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i]; p.t += dt; p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t > p.life || p.y > floor) { dust[i] = dust[dust.length - 1]; dust.pop(); }
    }
    // him
    const want = [-.05, .05, .085, .11, .13, .15][st.stage] + (st.stage ? 0 : Math.sin(clockT * 1.3) * .022);
    st.v = (st.v - (st.rot - want) * 150 * dt) * Math.exp(-6 * dt); st.rot = clamp(st.rot + st.v * dt, -.2, .3); st.dx *= Math.exp(-11 * dt);
    st.flash = Math.max(0, st.flash - dt * 9);
  }
  function settle(p) {               // the mess stays on top of the taskbar
    let c = clamp(p.x / 6 | 0, 0, heap.length - 1);
    for (let k = 0; k < 10; k++) { const l = heap[c - 1] ?? 99, r = heap[c + 1] ?? 99; if (l < heap[c] - 2 && l <= r) c--; else if (r < heap[c] - 2) c++; else break; }
    if (heap[c] > (small ? 34 : 46)) return;
    rg.setTransform(D, 0, 0, D, 0, 0); rg.drawImage(p.img, p.sx * p.k, p.sy * p.k, p.w * p.k, p.h * p.k, c * 6 - 1, RUB - heap[c] - p.h, p.w, p.h);
    for (let k = 0; k < Math.max(1, p.w / 6 | 0); k++) if (c + k < heap.length) heap[c + k] += p.h * .42;
  }
  function tick(dt) {                // things that do not wait for the hit-pause
    clockT += dt; stateT += dt; ham.t += dt; ham.seen += dt; st.sayT += dt; st.quiet -= dt; shake = Math.max(0, shake - dt * 3.4);
    hud.pop = Math.max(0, hud.pop - dt * 7); hud.bump = Math.max(0, hud.bump - dt * 4);
    if (lastPointer === "key") { ham.x += (ham.tx - ham.x) * Math.min(1, dt * 18); ham.y += (ham.ty - ham.y) * Math.min(1, dt * 18); }
    hud.shown += (score - hud.shown) * Math.min(1, dt * 18);
    for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < .75); for (const p of stars) p.t += dt; stars = stars.filter((p) => p.t < .11);
    st.eye += ((st.stage ? 1 : 0) - st.eye) * Math.min(1, dt * 9);
    for (let i = 0; i < 4; i++) st.gold[i] += ((st.stage > i + 1 ? 1 : 0) - st.gold[i]) * Math.min(1, dt * 4);
    if (!st.stage && (st.zT -= dt) <= 0) { st.zT = .95; st.zs.push({ t: 0, x: 0 }); } for (const z of st.zs) z.t += dt;
    st.zs = st.zs.filter((z) => z.t < 2.6 && !(st.stage && z.t > .3));
    if (state === "play" && lastPointer === "key" && (!keyAim || keyAim.dead || covered(keyAim))) aim(nearest());
    if (keyWaiting && clockT >= keyAt) { keyWaiting = false; if (state === "play" && lastPointer === "key") keyHit(); }
    if (state === "end") endSteps();
    if (state === "result" && modal.press && (modal.press.t += dt) > PRESS) begin(modal.press.x, modal.press.y);
  }

  /* --------------------------------------------------------------- keyboard */
  function targets() { return [...things, { him: true, x: st.x + 330 * st.s, y: headTop() + 60 * st.s, w: 230 * st.s, h: 230 * st.s }]; }
  function nearest() {
    let b = null, bd = 1e9;
    for (const o of things) { if (covered(o)) continue; const d = Math.hypot(o.x - ham.x, o.y - ham.y) - (o.max > o.hp ? 80 : 0); if (d < bd) { bd = d; b = o; } }
    return b;
  }
  function aim(o) { keyAim = o; if (o) { keyAt = clockT + .15 + Math.hypot(o.x - ham.x, o.y - ham.y) / 2400; ham.tx = o.x; ham.ty = o.y; } }
  function keyHit() {
    if (!keyAim || keyAim.dead || covered(keyAim)) aim(nearest()); if (!keyAim) return; if (clockT < keyAt) { keyWaiting = true; return; }
    keyWaiting = false; const o = keyAim, x = o.x + rnd(-.25, .25) * o.w, y = o.y + rnd(-.2, .2) * o.h; ham.t = 0; ham.x = ham.tx = x;
    ham.y = ham.ty = y; stars.push({ x, y, t: 0, a: 0 }); oyen.strike(x, y);
    if (o.him) hitStatue("head", x, y); else hitThing(o, x, y);
  }
  function steer(dx, dy) {
    let b = null, bd = 1e9; const fx = keyAim ? keyAim.x : ham.x, fy = keyAim ? keyAim.y : ham.y;
    for (const o of targets()) {
      if (o === keyAim || (o.him && keyAim && keyAim.him) || covered(o)) continue;
      const ax = o.x - fx, ay = o.y - fy, along = ax * dx + ay * dy, across = Math.abs(ax * dy) + Math.abs(ay * dx); if (along < 12) continue;
      const s = along + across * 2.2; if (s < bd) { bd = s; b = o; }
    }
    if (b) aim(b);
  }
  function dlgBox() {
    const w = Math.min(364, W - 20), h = [160, 160, 172, 174][end.tier];
    const z = clamp((headTop() - 60) / h, .8, small ? 1 : 1.35), mid = Math.max(h * z / 2 + 14, Math.min(H * .36, headTop() - h * z / 2 - 30));
    return { x: Math.round((W - w) / 2), y: Math.round(mid - h / 2), w, h, z, mid };
  }
  function dlgButton(b) {
    const w = 116;
    return end.tier === 1 ? { x: b.x + b.w / 2 - w - 5, y: b.y + b.h - 46, w, h: 34 } : { x: b.x + b.w / 2 - w / 2, y: b.y + b.h - 46, w, h: 34 };
  }
  function endSteps() {
    const at = (n, t, fn) => { if (end.step === n && stateT >= t) { end.step++; fn(); } };
    const T_CLICK = CLICK[end.tier], T_ACT = T_CLICK + .13;
    at(0, T_DLG, () => snd.ding(.16)); if (end.tier === 3 && !end.outside && stateT >= RADIO) { end.outside = true; snd.click(); }
    at(1, T_CLICK, () => { snd.click(); rock(.08); });
    at(2, T_ACT, () => {
      if (end.tier === 0) snd.tone("triangle", 420, 90, .7, .3); if (end.tier === 3) snd.off(); if (end.tier === 1) snd.tone("sine", 300, 620, .5, .2);
    });
    if (end.tier === 2 && stateT > T_ACT && stateT < T_ACT + EACH * 2 && stateT > (end.tk || 0)) { end.tk = stateT + .11; snd.tick(); }
    at(3, T_ACT + .72, () => { if (end.tier === 1) { snd.noise("lowpass", 1800, 200, .22, .9); snd.tone("square", 130, 70, .16, .25, .1); } });
    at(4, DONE[end.tier], result);
  }
  function drawEnd(g) {
    const t = stateT, tier = end.tier, T_CLICK = CLICK[tier], T_ACT = T_CLICK + .13, T_MOVE = tier === 3 ? RADIO - .6 : T_CLICK - .8,
      a = clamp((t - T_ACT) / 1.05), b = dlgBox(), bt = dlgButton(b), pressed = t > T_CLICK && t < T_CLICK + .14, acting = t > T_ACT;
    if (t > T_DLG && !(tier === 3 && acting)) {
      const k = calm.matches ? 1 : clamp((t - T_DLG) / .1), gone = tier === 0 && a > .45, z = b.z * (.7 + k * .3); g.save();
      g.translate(W / 2, b.mid); g.scale(z, z); g.translate(-W / 2, -b.y - b.h / 2);
      const ix = b.x + 18, iy = b.y + 44, tx = b.x + 96, body = (l, i) => txt(g, l, tx, b.y + 54 + i * 24, 22);
      if (!gone) win(g, b.x, b.y, b.w, b.h, [["End Task"], ["Confirm Visitor Delete"], ["Uninstall Visitor"], ["Shut Down Visitor"]][tier][0]);
      if (tier === 0) {
        if (!gone) { body("This visitor is", 0); body("not responding.", 1); button(g, "End Task", bt.x, bt.y, bt.w, bt.h, 22, pressed); }
        const f = acting ? (t - T_ACT) : 0; you(g, ix + f * 20, iy + f * f * 900, f * 2.4, acting);
      } else if (tier === 1) {
        if (!acting) {
          body("Send You to the", 0); body("Recycle Bin?", 1); you(g, ix, iy); button(g, "Yes", bt.x, bt.y, bt.w, bt.h, 22, pressed);
          button(g, "Also yes", bt.x + bt.w + 10, bt.y, bt.w, bt.h, 22);
        }
        else {
          const p = clamp(a / .68), bx = b.x + b.w - 92, wob = a > .68 && !calm.matches ? Math.sin((a - .68) * 60) * 6 * (1 - a) / .32 : 0;
          txt(g, a < .68 ? "Deleting You..." : "Deleted You. Freed 1 KB.", b.x + 20, b.y + b.h - 24, 22);
          if (p < 1) {
            const x = lerp(ix, bx + 6, p), y = iy - Math.sin(p * 3.14) * 34 + p * 14; g.save(); g.translate(x + 32, y + 18); g.scale(1 - p * .45, 1 - p * .45);
            g.translate(-x - 32, -y - 18); you(g, x, y, p * 6.28, false, true); g.restore();
          }
          g.save(); g.translate(bx + 32, b.y + 96); g.rotate(wob * .02); icon(g, "bin", -32, -56, 64); g.restore();
        }
      } else if (tier === 2) {
        if (!acting) { body("This removes You and", 0); body("all of your parts.", 1); you(g, ix, iy); button(g, "Remove", bt.x, bt.y, bt.w, bt.h, 22, pressed); }
        else {
          const n = Math.min(2, (t - T_ACT) / EACH | 0); txt(g, "Removing You...", tx, b.y + 50, 22); txt(g, FILES[n], tx, b.y + 74, 22, "#000080");
          if (n === 2) txt(g, "not found", tx + 108, b.y + 74, 22, "#c00000");
          you(g, ix, iy, 0, false, false, a);
          sunken(g, b.x + 18, b.y + b.h - 56, b.w - 36, 30); g.fillStyle = "#000080";
          for (let x = 0; x < (b.w - 46) * a; x += 14) g.fillRect(b.x + 23 + x, b.y + b.h - 51, 11, 20);
        }
      } else {
        txt(g, "What should You do now?", tx, b.y + 48, 22); you(g, ix, iy);
        ["Say sorry", "Go outside"].forEach((l, i) => {
          const y = b.y + 78 + i * 26; g.fillStyle = "#808080"; g.beginPath(); g.arc(tx + 7, y, 7, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath();
          g.arc(tx + 7.5, y + .5, 6, 0, 7); g.fill(); if (i === +!!end.outside) { g.fillStyle = "#000"; g.fillRect(tx + 5, y - 2, 5, 5); }
          txt(g, l, tx + 22, y + 1, 22);
        });
        button(g, "OK", bt.x, bt.y, bt.w, bt.h, 22, pressed);
      }
      g.restore();
    }
    if (t > T_MOVE - .15 && !(tier === 3 && acting)) {
      // his pointer leaves his eye, and in the last ending changes your answer before it presses OK
      const on = (x, y) => [W / 2 + (x - W / 2) * b.z, b.mid + (y - b.y - b.h / 2) * b.z], ok = on(bt.x + bt.w * .55, bt.y + bt.h * .45),
        eye = [st.x + EYE[0] * st.s, st.y + EYE[1] * st.s], radio = on(b.x + 104, b.y + 105);
      const second = tier === 3 && t > RADIO + .12,
        [from, to, t0, t1] = tier !== 3 ? [eye, ok, T_MOVE, T_CLICK] : second ? [radio, ok, RADIO + .12, T_CLICK] : [eye, radio, T_MOVE, RADIO];
      const p = ease(clamp((t - t0) / (t1 - t0 - .06))), out = clamp((t - T_ACT - .1) / .3);
      g.save(); g.globalAlpha = clamp((t - T_MOVE + .15) / .12) * (1 - out);
      arrow(g, lerp(from[0], to[0], p), lerp(from[1], to[1], p) - Math.sin(p * 3.14) * (second ? 6 : 26), 3); g.restore();
    }
    if (tier === 3 && acting) lightsOut(g, t - T_ACT);
  }
  /* you, as the desktop sees you: a hammer icon with a label */
  function you(g, x, y, rot = 0, grey = false, bare = false, melt = 0) {
    g.save(); g.translate(x + 32, y + 18); g.rotate(rot); g.imageSmoothingEnabled = false; const w = 64, h = w * HAM_H / HAM_W;
    if (melt) {
      const cols = 16, rows = 9;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const q = ((i * 7 + j * 13) % 29) / 29;
        if (q * .85 + .08 > melt) g.drawImage(hamSpr, i * hamSpr.width / cols, j * hamSpr.height / rows, hamSpr.width / cols, hamSpr.height / rows,
          -w / 2 + i * w / cols, -h / 2 + j * h / rows, w / cols + .2, h / rows + .2);
      }
    }
    else g.drawImage(hamSpr, -w / 2, -h / 2, w, h);
    if (grey) { g.globalCompositeOperation = "source-over"; g.globalAlpha = .55; g.fillStyle = "#808080"; g.fillRect(-w / 2 + 3, -h / 2, 27, h); }
    g.restore();
    if (!bare && !grey && melt < .75) { g.fillStyle = "#000080"; g.fillRect(x + 14, y + 42, 36, 20); txt(g, "You", x + 32, y + 53, 20, "#fff", "center"); }
  }
  const safeY = () => modalY(274, "result") + 137 + 56, safeLines = () => wrap("It is now safe to go outside.", small ? 30 : 38, W - 40);
  function safeBox() {
    const lines = safeLines(), w = Math.max(...lines.map((l) => widthOf(l, small ? 30 : 38))) / 2, y = safeY();
    return { l: W / 2 - w, t: y - 18, r: W / 2 + w, b: y + (lines.length - 1) * 34 + 18 };
  }
  function lightsOut(g, t) {
    const k = calm.matches ? 1 : clamp(t / .22);
    if (k < 1) {
      const h = Math.max(2, H * (1 - k)); g.fillStyle = "#000"; g.fillRect(0, 0, W, (H - h) / 2); g.fillRect(0, (H + h) / 2, W, (H - h) / 2 + 1);
      g.fillStyle = `rgba(255,255,255,${k * .8})`; g.fillRect(0, (H - h) / 2, W, h); return;
    }
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    if (!calm.matches && t < .42) { const w = W * (1 - clamp((t - .22) / .2)); g.fillStyle = "#fff"; g.fillRect((W - w) / 2, H / 2 - 1, w, 2); }
    if (t > .42) {
      const y = safeY(); safeLines().forEach((l, i) => txt(g, l, W / 2, y + i * 34, small ? 30 : 38, "#ff9a1f", "center")); oyen.draw(g);
    }   // and one cat, asleep
  }

  /* ------------------------------------------------------------------- draw */
  function drawStatue(g) {
    const L = st.layers; if (!L) return;
    const s = st.s, breathe = st.stage ? 0 : Math.sin(clockT * 1.3) * 1.2, tremble = !calm.matches && st.stage > 3 ? (st.stage - 3) * .8 : 0;
    const x = st.x + st.dx + rnd(-tremble, tremble), y = st.y + breathe, gold = (st.gold[1] + st.gold[2] + st.gold[3]) / 3,
      beat = calm.matches ? 1 : .82 + Math.sin(clockT * 7) * .18;
    g.save(); g.beginPath(); g.rect(-20, 0, W + 40, floor); g.clip(); g.translate(x, y);
    const put = (c) => g.drawImage(c, -L.pad, -L.pad, L.w, L.h),
      turn = (fn) => { g.save(); g.translate(NECK[0] * s, NECK[1] * s); g.rotate(st.rot); g.translate(-NECK[0] * s, -NECK[1] * s); fn(); g.restore(); };
    turn(() => put(L.headBlue)); put(L.bodyBlue);
    if (gold > .01) { g.globalAlpha = gold * beat; turn(() => put(L.headGold)); put(L.bodyGold); g.globalAlpha = 1; }
    const add = (i) => { for (let k = 0; k < 4; k++) if (st.gold[k] > .01) { g.globalAlpha = st.gold[k] * beat; put(L.cracks[k][i]); } g.globalAlpha = 1; };
    const flash = st.flash > 0 && !calm.matches ? st.flash * .5 : 0;
    add(0); if (flash) { g.globalCompositeOperation = "lighter"; g.globalAlpha = flash; put(L.body); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
    turn(() => {
      put(L.head); add(1);
      if (flash) { g.globalCompositeOperation = "lighter"; g.globalAlpha = flash; put(L.head); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
      if (st.eye > .02) {
        const ex = EYE[0] * s, ey = EYE[1] * s, big = st.eye * (.75 + st.stage * .16) * (calm.matches ? 1 : 1 + Math.sin(clockT * 23) * .05),
          r = 26 * big * (small ? .85 : 1);
        g.globalCompositeOperation = "lighter";
        const gr = g.createRadialGradient(ex, ey, 0, ex, ey, r); gr.addColorStop(0, "rgba(255,190,60,.95)"); gr.addColorStop(.35, "rgba(255,130,20,.45)");
        gr.addColorStop(1, "rgba(255,90,0,0)"); g.fillStyle = gr; g.fillRect(ex - r, ey - r, r * 2, r * 2);
        g.globalCompositeOperation = "source-over"; const o = Math.max(1, Math.round(4 * st.eye)); g.fillStyle = "#ffb52e";
        g.fillRect(ex - 5, ey - o / 2, 11, o); g.fillStyle = "#fffbe0"; g.fillRect(ex - 3, ey - o / 2, 6, o);
      }
    });
    g.restore();
    for (const z of st.zs) {
      const k = z.t / 2.6, zx = st.x + 235 * s - 16 - z.t * 14 + Math.sin(z.t * 3) * 6, zy = headTop() + 110 * s - z.t * 34;
      g.globalAlpha = Math.min(1, (1 - k) * 2) * .9; txt(g, "z", zx, zy, 20 + z.t * 9 | 0, "#c9cbff", "center"); g.globalAlpha = 1;
    }
  }
  /* on a short phone the ending's dialog comes down to his hair, so his last line starts below it, but never over his eye */
  function under(h) { if (state !== "end") return 0; const b = dlgBox(); return Math.min(b.mid + b.h * b.z / 2 + 4, st.y + EYE[1] * st.s - h - 26); }
  function drawBubble(g) {
    if (!st.say || st.sayT > st.sayFor) return; const F = 26, w = Math.round(widthOf(st.say, F) + 26), h = 38, k = calm.matches ? 1 : clamp(st.sayT / .08);
    const mx = st.x + 222 * st.s, my = st.y + 930 * st.s, x = Math.round(clamp(mx - w - 14, 6, W - w - 6)), low = x + w > mx - 6,
      y = Math.round(low ? Math.max(headTop() - h - 22, under(h)) : my - h - 14);
    g.save(); g.translate(x + w, y + h); g.scale(k, k); g.translate(-x - w, -y - h);
    g.fillStyle = "#000"; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = "#ffffe1"; g.fillRect(x, y, w, h);
    const tx = low ? clamp(mx + 8, x + 12, x + w - 30) : x + w - 26;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = "#000"; g.fillRect(tx + i * 4 - 2, y + h + i * 4, 20 - i * 4, 6); g.fillStyle = "#ffffe1";
      g.fillRect(tx + i * 4, y + h + i * 4 - 2, 16 - i * 4, 6);
    }
    txt(g, st.say, x + w / 2, y + h / 2 + 1, F, "#000", "center"); g.restore();
  }
  function drawThing(g, o) {
    const intro = calm.matches ? 1 : o.kind === "popup" ? clamp(o.age / .11) : 1,
      sc = (o.kind === "popup" ? .55 + .45 * intro + Math.sin(intro * 3.14) * .09 : 1) * (1 - o.sq * .07),
      fall = o.drop && !calm.matches ? (1 - clamp(o.age / .22)) ** 2 * -90 : 0;
    g.save(); g.translate(o.x + o.ox, o.y + o.oy + (o.kind === "bar" ? 0 : fall)); if (o.drop) g.globalAlpha = clamp(o.age / .15);
    g.rotate(o.rot); g.scale(sc, sc); g.drawImage(o.spr, -o.w / 2, -o.h / 2, o.w, o.h);
    if (o.flash > 0 && !calm.matches) { g.globalCompositeOperation = "lighter"; g.globalAlpha = o.flash * .85; g.drawImage(o.spr, -o.w / 2, -o.h / 2, o.w, o.h); }
    g.restore();
  }
  function drawHammer(g) {
    const touch = lastPointer === "touch", hide = touch ? clamp((ham.seen - .45) / .2) : 0; if (hide >= 1 && state !== "title") return;
    if (touch && state === "title") return;
    const t = ham.t, up = .56, rot = t < .05 ? -.12 : lerp(-.12, up, ease(clamp((t - .05) / .13))) + (t > .3 ? Math.sin(clockT * 5) * .015 : 0);
    g.save(); g.globalAlpha = 1 - hide; g.translate(ham.x, ham.y);
    if (!touch && t > .1) {
      g.fillStyle = "#000"; g.fillRect(-7, -1.5, 14, 3); g.fillRect(-1.5, -7, 3, 14); g.fillStyle = "#fff"; g.fillRect(-6, -.5, 12, 1);
      g.fillRect(-.5, -6, 1, 12);
    }
    const px = 25 * HP - 6.5 * HP, py = 7.5 * HP - HAM_H; g.translate(px, py); g.rotate(rot); g.imageSmoothingEnabled = false;
    if (t < .07 && !calm.matches) { g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 62, 2.86, 3.62); g.stroke(); }
    g.drawImage(hamSpr, -25 * HP, -7.5 * HP, HAM_W, HAM_H); g.restore();
  }
  function drawHud(g) {
    const w = small ? 224 : 270, h = 46, x = Math.round((W - w) / 2), y = 9,
      lcd = (s, ghost, lx, lw, c = "#ff3b30") => {
        sunken(g, lx, y + 6, lw, h - 12, "#000"); txt(g, ghost, lx + lw - 7, y + h / 2 + 1, 36, "#3a0806", "right");
        txt(g, s, lx + lw - 7, y + h / 2 + 1, 36, c, "right");
      };
    raised(g, x, y, w, h); const sw = small ? 90 : 104, secs = Math.max(0, Math.ceil(time)), hot = state === "play" && time < 5 && time % .5 > .25;
    lcd(String(Math.round(hud.shown)), "88888", x + 7, sw); lcd(String(secs).padStart(2, "0"), "88", x + w - 55, 48, hot ? "#ffe45c" : "#ff3b30");
    const m = mult(), cx = x + 7 + sw + (w - 62 - sw) / 2; g.save(); g.translate(cx, y + h / 2 + 1);
    const k = 1 + (calm.matches ? 0 : hud.bump * .7 + hud.pop * .08); g.scale(k, k);
    txt(g, "x" + m, 0, m > 1 ? -2 : 0, 30, m > 1 ? ["", "", "#000080", "#8a00a0", "#c05000", "#c00000"][m] : "#8a8a8a", "center"); g.restore();
    if (m > 1) {
      g.fillStyle = "#808080"; g.fillRect(cx - 18, y + h - 12, 36, 4); g.fillStyle = "#000080";
      g.fillRect(cx - 18, y + h - 12, 36 * clamp(comboT / COMBO), 4);
    }
  }
  function draw() {
    const g = ctx; g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.imageSmoothingEnabled = true;
    if (state === "result" && end.tier === 3) { lightsOut(g, 9); if (modal) drawModal(g); drawPops(g); return; }
    g.drawImage(sky, 0, 0, W, H); const a = shake * shake * 13; g.save(); if (a > .05) g.translate(rnd(-a, a), rnd(-a, a));
    g.drawImage(decals, 0, 0, W, H);
    if (state === "end") { g.fillStyle = `rgba(0,0,0,${clamp(stateT / .4) * .4})`; g.fillRect(-20, -20, W + 40, H + 40); }
    drawStatue(g); g.drawImage(rubble, 0, floor - RUB, W, RUB); g.drawImage(bar, -0, floor, W, TB); oyen.draw(g);   // behind every window and icon
    for (const o of painted()) drawThing(g, o);
    if (lastPointer === "key" && state === "play" && keyAim) {
      const o = keyAim; g.save(); g.lineWidth = 2; g.strokeStyle = "#000"; g.strokeRect(o.x - o.w / 2 - 5, o.y - o.h / 2 - 5, o.w + 10, o.h + 10);
      g.setLineDash([4, 4]); g.strokeStyle = "#ffe45c"; g.strokeRect(o.x - o.w / 2 - 5, o.y - o.h / 2 - 5, o.w + 10, o.h + 10); g.restore();
    }
    g.imageSmoothingEnabled = false;
    for (const p of shards) {
      const left = p.life - p.t; g.globalAlpha = left < .2 ? Math.max(0, left / .2) : 1;
      g.drawImage(p.img, p.sx * p.k, p.sy * p.k, p.w * p.k, p.h * p.k, p.x, p.y, p.w, p.h);
    }
    g.globalAlpha = 1; for (const p of dust) { g.fillStyle = p.c; g.fillRect(p.x | 0, p.y | 0, p.s, p.s); }
    for (const p of stars) {
      const k = p.t / .11, r = 20 + k * 30;
      if (k < .45) { const q = 15 * (1 - k); g.fillStyle = "#fff"; g.fillRect(p.x - q, p.y - q / 2, q * 2, q); g.fillRect(p.x - q / 2, p.y - q, q, q * 2); }
      for (let i = 0; i < 8; i++) {
        const c = Math.cos(p.a + i * .785), s = Math.sin(p.a + i * .785);
        for (let j = 0; j < 3; j++) {
          const z = (i % 2 ? 7 : 11) * (1 - k * .6) - j * 1.5; if (z < 1) continue; const u = p.x + c * (r + j * 9) - z / 2, v = p.y + s * (r + j * 9) - z / 2;
          g.fillStyle = "#0a0a0a"; g.fillRect(u - 1.5, v - 1.5, z + 3, z + 3); g.fillStyle = ["#fff", "#ffe45c", "#ff9a1f"][j]; g.fillRect(u, v, z, z);
        }
      }
    }
    g.imageSmoothingEnabled = true; if (state !== "result" && state !== "title") drawBubble(g); g.restore();
    if (state === "play") drawHud(g); if (state === "end") drawEnd(g);
    if (modal) drawModal(g); if (state === "play" || state === "title") drawHammer(g); drawPops(g);
    if (paused) {
      g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 0, W, H); const w = 250, h = 88, x = (W - w) / 2 | 0, y = H * .35 | 0; win(g, x, y, w, h, "Paused");
      txt(g, ({ touch: "Tap", key: "Space" }[lastPointer] || "Click") + " to carry on.", W / 2, y + 56, 26, "#000", "center");
    }
  }
  function drawModal(g) {
    const o = modal, k = calm.matches ? 1 : clamp(o.age / .12), s = .6 + .4 * k + Math.sin(k * 3.14) * .07; g.save(); g.translate(o.x, o.y);
    g.scale(s, s); g.drawImage(o.spr, -o.w / 2, -o.h / 2, o.w, o.h);
    if (o.made[0] === "result") button(g, "Again", -80, o.h / 2 - 86, 160, 46, 30, !!o.press, stateT < AWAKE); g.restore();
  }
  function drawPops(g) {
    g.lineJoin = "round";
    for (const p of pops) {
      const k = p.t / .75, s = calm.matches ? 1 : p.t < .07 ? .5 + p.t / .07 * .85 : 1 + Math.max(0, .35 - (p.t - .07) * 3.5); g.save();
      g.translate(p.x + p.vx * p.t, popY(p)); g.scale(s, s); g.globalAlpha = clamp((1 - k) * 3); g.font = p.size + "px " + FONT; g.textAlign = "center";
      g.textBaseline = "middle"; g.lineWidth = 5; g.strokeStyle = "#000"; g.strokeText(p.s, 0, 0); g.fillStyle = p.c; g.fillText(p.s, 0, 0); g.restore();
    }
  }

  /* ------------------------------------------------------------------- loop */
  let last = 0;
  /* what Oyen can see from the taskbar */
  const boxOf = (o) => ({ l: o.x - o.w / 2, t: o.y - o.h / 2, r: o.x + o.w / 2, b: o.y + o.h / 2 });
  function around() {
    return {
      state, t: stateT, tier: end ? end.tier : -1, actsAt: end ? CLICK[end.tier] + .13 : 0, W, D, floor, header, things, shards, heap, calm: calm.matches,
      hammer: { x: ham.x, y: ham.y, live: state !== "end" && state !== "result" && (lastPointer !== "touch" || ham.seen < .5),
        fresh: lastPointer !== "touch" || ham.seen < 1.6 },
      base: [st.x + 82 * st.s, st.x + 658 * st.s], shoulder: [st.x + 600 * st.s, st.y + 1034 * st.s], window: modal && boxOf(modal),
      words: end && end.tier === 3 ? safeBox() : null,
    };
  }
  function step(dt) {
    if (state === "play") play(dt); tick(dt); oyen.tick(dt, around()); let w = dt;
    if (freeze > 0) { const f = Math.min(freeze, dt); freeze -= f; w -= f; } if (w > 0) update(w);
  }
  function frame(now) { const dt = clamp((now - last) / 1000, 0, .1); last = now; if (!paused) step(dt); draw(); raf = requestAnimationFrame(frame); }

  function layout() {
    const ow = W, box = cv.getBoundingClientRect(); originX = box.left; originY = box.top;
    U = Math.max(1, Math.min(2, Math.round(Math.min(box.width / 1280, box.height / 800) * 4 - .1) / 4)); W = box.width / U; H = box.height / U;
    header = [back, muteBtn].map((el) => {
      const r = el.getBoundingClientRect();
      return { l: (r.left - originX) / U, t: (r.top - originY) / U, r: (r.right - originX) / U, b: (r.bottom - originY) / U };
    });
    small = W < 640; TB = small ? 42 : 36; floor = H - TB; D = Math.min((devicePixelRatio || 1) * U, 2.5);
    if (W * H * D * D > 6e6) D = Math.max(1, Math.sqrt(6e6 / (W * H))); shardCap = small ? 520 : 900;
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); plainText(ctx); buildSky(); buildStatue(); hamSpr = sprite(HAM_W, HAM_H, hammerArt);
    for (const o of things) {
      if (o.kind === "icon") { const p = iconAt(o.slot); o.x = p.x; o.y = p.y + (o.h - 73) / 2; }
      else if (o.kind === "bar") { o.y = floor + TB / 2 + .5; if (o.id === "clock") o.x = W - 4 - o.w / 2; }
      else { o.x = clamp(ow ? o.x * W / ow : o.x, o.w / 2, Math.max(o.w / 2, W - o.w / 2)); o.y = clamp(o.y, o.h / 2 + 60, Math.max(o.h / 2 + 60, floor - o.h / 2)); }
    }
    if (modal) { const age = modal.age; modal = windowModal(...modal.made); modal.age = age; }
  }

  /* ------------------------------------------------------------------ input */
  function listen() {
    const wake = () => { if (!paused) return false; paused = false; last = performance.now(); snd.start(); return true; };
    cv.addEventListener("pointerdown", (e) => {
      e.preventDefault(); cv.focus({ preventScroll: true }); lastPointer = e.pointerType === "mouse" ? "mouse" : "touch"; keyAim = null; snd.start();
      if (wake() || (e.pointerType === "mouse" && e.button === 1)) return; strike((e.clientX - originX) / U, (e.clientY - originY) / U);
    }, until);
    cv.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        if (lastPointer === "key" && Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return; lastPointer = "mouse";
        ham.x = ham.tx = (e.clientX - originX) / U; ham.y = ham.ty = (e.clientY - originY) / U;
      }
    }, until);
    cv.addEventListener("contextmenu", (e) => e.preventDefault(), until);
    cv.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false, ...until });
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (k === "m" || k === "M") { if (!e.repeat) setMuted(!muted); return; }
      if (k === " " || k === "Enter") {
        if (document.activeElement === muteBtn) return; if (document.activeElement === back) { if (k === " ") e.preventDefault(); return; }
      }
      if (dir) { e.preventDefault(); if (state === "play" && !paused) { lastPointer = "key"; if (!keyAim) aim(nearest()); else steer(...dir); } return; }
      if (k !== " " && k !== "Enter") return; e.preventDefault(); if (e.repeat) return; snd.start(); if (wake()) return;
      if (state === "play") { lastPointer = "key"; keyHit(); }
      else { lastPointer = "key"; const m = modal; strike(m ? m.x : W / 2, m ? m.y + m.h / 2 - (state === "title" ? 68 : 62) : H / 2, true); }
    }, until);
    muteBtn.addEventListener("click", (e) => { snd.start(); setMuted(!muted); if (e.detail) cv.focus({ preventScroll: true }); }, until);
    // a swing that slips off the desktop does not end the round. A thumb slips more, and taps slower
    back.addEventListener("click", (e) => {
      const busy = (state === "play" || state === "end") && !paused; if (e.detail && busy && ham.t < (lastPointer === "touch" ? .7 : .25)) e.preventDefault();
    }, until);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { if (state === "play" || state === "end") paused = true; if (ac) ac.suspend(); }
      else if (!paused && ac) { last = performance.now(); ac.resume(); }
    }, until);
    addEventListener("pointerup", () => { if (ac && !document.hidden) snd.start(); }, until);
    addEventListener("resize", layout, until);
  }

  /* ------------------------------------------------------------------- boot */
  setMuted(muted);
  Promise.all([document.fonts.load("20px " + FONT).catch(() => {}),
    new Promise((r) => { img.onload = img.onerror = r; img.src = "/images/greek-male-sculpture.png"; })]).then(() => {
    if (gone) return;
    layout(); listen(); cv.style.cursor = "none"; ham.x = ham.tx = W / 2 + 214; ham.y = ham.ty = modalY(214, "title") + 60; desktop();
    modal = windowModal("title"); last = performance.now(); raf = requestAnimationFrame(frame);
    if (process.env.NODE_ENV !== "production") window.__smash = {   // for browser tests on this PC
      get: () => ({ state, time, score, broken, statueHits, rage: rage(), stage: st.stage, combo, tier: end && end.tier, shards: shards.length, best,
        paused, stateT, things: things.map((o) => ({ kind: o.kind, x: o.x, y: o.y, w: o.w, h: o.h, hp: o.hp })), W, H, U, D, floor, header,
        sound: ac && ac.state, modal: modal && { x: modal.x, y: modal.y, w: modal.w, h: modal.h }, oyen: oyen.peek() }),
      set: (o) => { if ("time" in o) time = o.time; if ("broken" in o) broken = o.broken; if ("score" in o) score = o.score; },
    };
  });

  return () => {
    gone = true; stop.abort(); cancelAnimationFrame(raf); img.onload = img.onerror = null;
    if (ac) ac.close().catch(() => { /* already closed */ }); ac = bus = null;
    things = []; shards = []; timers = []; cv.width = cv.height = 0; cv.style.cursor = ""; live.textContent = "";
    if (process.env.NODE_ENV !== "production") delete window.__smash;
  };
}
