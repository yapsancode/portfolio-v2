import { createOyen } from "./oyen";

/**
 * Starts the game inside `root` and returns the function that ends it.
 * Everything it needs carries a `data-part` name. See TehTarikGame.tsx.
 * @param {HTMLElement} root
 */
export function mountTehTarik(root) {
  /* ============================================================
     Teh Tarik. One button: hold to pull, let go before it spills.
     Everything is drawn on a small canvas and scaled up, so one
     canvas pixel is about 3 screen pixels, like the desktop icons.
     ============================================================ */

  const parts = Object.fromEntries([...root.querySelectorAll("[data-part]")].map((e) => [e.dataset.part, e]));
  const $ = (name) => parts[name];
  const gone = new AbortController(), on = { signal: gone.signal }; // one signal takes every listener away
  const timers = new Set();
  const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); };
  const FONT = getComputedStyle(root).getPropertyValue("--font-vt323").trim() || '"VT323"';
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  /* ---------- tuning ---------- */
  const ROUND = 40;                       // seconds
  const SPILLS = 3;
  const ENDINGS = { human: 5000, bag: 1200 }; // score needed
  const G = 950;                          // gravity for the tea, canvas pixels per second squared

  /* ---------- the statue's lines ---------- */
  const LINES = {
    short: ["Kurang tarik ni.", "Itu tuang, bukan tarik.", "Eh, dah habis?", "Takut ke, boss?"],
    okay: ["Boss, kaw sikit!", "Boleh lah.", "Sikit lagi, boss.", "Tinggi lagi!"],
    kaw: ["Tu dia!", "Fuh, kaw!", "Cantik!", "Padu, boss!"],
    hot: ["Mak aih!", "Terer la, boss!", "Ini baru tarik!", "Jangan berhenti!"],
    spill: ["Adoi! Panas!", "Nasib baik tak pakai baju.", "Boss..."],
  };
  const bags = {};
  function line(kind) {
    if (!bags[kind]?.length) bags[kind] = LINES[kind].slice().sort(() => Math.random() - .5);
    return bags[kind].pop();
  }
  const RESULT = {
    human: { says: "Boss... roti canai satu.", verdict: "So kaw, he came to life." },
    bag: { says: "Bungkus, boss. Hidung pun jadi.", verdict: "Not bad. He's taking it to go." },
    pigeon: { says: "Merpati pun dah buat rumah.", verdict: "Too careful. A pigeon moved in." },
    bath: { says: "Saya order teh, bukan mandi.", verdict: "Three spills. Get him a towel." },
  };

  /* ============================================================
     Sound. Made here, starts on the first press, stays quiet.
     ============================================================ */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } },
  };
  const sound = {
    ac: null, muted: store.get("isyraf98:teh-tarik.mute") === "1",
    start() {
      if (this.ac) { if (this.ac.state !== "running" && !document.hidden) this.ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = this.ac = new AC();
      this.out = ac.createGain();
      this.out.gain.value = this.muted ? 0 : .3;
      this.out.connect(ac.destination);
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      // the pour: hissing water plus a soft note, both climbing with the pull
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      this.band = ac.createBiquadFilter(); this.band.type = "bandpass"; this.band.Q.value = 2.2;
      this.hiss = ac.createGain(); this.hiss.gain.value = 0;
      src.connect(this.band).connect(this.hiss).connect(this.out); src.start();
      this.osc = ac.createOscillator(); this.osc.type = "triangle";
      this.hum = ac.createGain(); this.hum.gain.value = 0;
      this.osc.connect(this.hum).connect(this.out); this.osc.start();
    },
    pour(on, x = 0, wob = 0, t = 0) {
      if (!this.ac) return;
      const now = this.ac.currentTime, shake = wob * Math.sin(t * 38) * .07;
      this.band.frequency.setTargetAtTime(500 + 2300 * x * x, now, .03);
      this.osc.frequency.setTargetAtTime(170 * 2 ** (x * 1.9 + shake), now, .015);
      this.hiss.gain.setTargetAtTime(on ? .26 : 0, now, .04);
      this.hum.gain.setTargetAtTime(on ? .24 + wob * .16 : 0, now, .04);
    },
    tone(f, dur, { type = "triangle", vol = .3, to = f, at = 0 } = {}) {
      if (!this.ac) return;
      const t = this.ac.currentTime + at, o = this.ac.createOscillator(), v = this.ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .008); v.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(v).connect(this.out); o.start(t); o.stop(t + dur + .02);
    },
    rush(dur, from, to, vol = .5, at = 0) {
      if (!this.ac) return;
      const t = this.ac.currentTime + at, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), v = this.ac.createGain();
      s.buffer = this.noise; f.type = "lowpass"; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
      s.connect(f).connect(v).connect(this.out); s.start(t, Math.random()); s.stop(t + dur);
    },
    clink(vol = .1) { this.tone(2093, .16, { type: "sine", vol }); this.tone(3322, .1, { type: "sine", vol: vol * .6 }); },
    kaw(n) { const r = 440 * 2 ** (Math.min(n, 6) * 2 / 12); [1, 1.26, 1.5, 2].forEach((m, i) => this.tone(r * m, .22, { vol: .24, at: i * .055 })); },
    spill() { this.rush(.6, 5000, 250, .7); this.tone(420, .5, { to: 90, vol: .3, type: "sawtooth" }); },
    coo() { [0, .22, .44].forEach((at, i) => this.tone(i === 1 ? 400 : 340, .19, { type: "sine", to: 300, vol: .3, at })); },
    slurp() { for (let i = 0; i < 5; i++) this.rush(.07, 900 + i * 500, 2200 + i * 500, .3, i * .075); },
    tune(notes, step = .11) { notes.forEach((n, i) => n && this.tone(262 * 2 ** (n / 12), step * 1.9, { vol: .26, at: i * step })); },
  };

  /* ============================================================
     Small sprites
     ============================================================ */
  function sprite(rows, pal) {
    const w = Math.max(...rows.map((r) => r.length)), c = make(w, rows.length), x = c.getContext("2d");
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
    return c;
  }
  const BIRD = { g: "#8d93aa", G: "#555b75", p: "#8a63b8", t: "#3f9a86", e: "#ff8a3a", o: "#e2b05a", w: "#c9cede", r: "#e8685e" };
  const pigeonSit = sprite([
    "...ggg........", "..ggggg.......", ".ogeggg.......", "...tppt.......", "...pttpgg.....", "..gggggwggg...",
    "..ggggwwwgggG.", "..gggGGwwgGGGG", "...ggggGGGG...", "....gggggg....", ".....r..r.....",
  ], BIRD);
  const pigeonFly = [sprite([
    "........GG....", ".......GggG...", "..ggg.GgggG...", ".ogeggGgggG...", "...tppggggg...", "...gttgggggGG.", "....gggggggGGG", ".....gggg.....",
  ], BIRD), sprite([
    "..............", "..ggg.........", ".ogeggg.......", "...tppggggg...", "...gttggggggGG", "....ggGgggG.GG", "......GgggG...", ".......GgG....", "........G.....",
  ], BIRD)];
  const nest = sprite([
    "..a....b.....a......b....", "abbabaabbabbaababbabaabba", ".cabbabcabbacbabbcabbabc.", "..ccabbcacbbaccbbacabcc..", "....cccacccbacccaccc.....",
  ], { a: "#8a6236", b: "#b98a50", c: "#543718" });

  /* tiny letters for the towel */
  const TYPE = { G: ["111", "100", "101", "101", "111"], O: ["111", "101", "101", "101", "111"], D: ["110", "101", "101", "101", "110"],
    M: ["10001", "11011", "10101", "10001", "10001"], R: ["111", "101", "110", "101", "101"], N: ["1001", "1101", "1011", "1001", "1001"], I: ["1", "1", "1", "1", "1"] };
  function tinyText(x, str, px, py, col) {
    x.fillStyle = col;
    for (const ch of str) { const g = TYPE[ch]; g.forEach((r, j) => [...r].forEach((b, i) => b === "1" && x.fillRect(px + i, py + j, 1, 1))); px += g[0].length + 1; }
  }
  /* the "Good Morning" towel found in every old kopitiam */
  const towel = (() => {
    const c = make(48, 40), x = c.getContext("2d");
    for (let j = 0; j < 40; j++) for (let i = 0; i < 48; i++) {
      const u = (i - 23.5) / 22, top = 1 + 11 * u * u, side = Math.abs(u) > .84, bottom = side ? 38 - (i % 3) * .7 : 19 + 2 * Math.cos(u * 9);
      if (Math.abs(u) > 1 || j < top || j > bottom) continue;
      const edge = j < top + 1 || j > bottom - 1 || Math.abs(u) > .96;
      x.fillStyle = edge ? "#aab2c8" : hash(i * 7 + (j >> 2)) > .82 ? "#dfe4ef" : "#f7f9ff";
      if (side && (j === 31 || j === 33)) x.fillStyle = "#d42a3c";
      x.fillRect(i, j, 1, 1);
    }
    tinyText(x, "GOOD", 16, 5, "#d42a3c"); tinyText(x, "MORNING", 9, 11, "#d42a3c");
    return c;
  })();

  /* filled pixel circle */
  function dot(x, cx, cy, r) {
    const R = Math.ceil(r);
    for (let j = -R; j <= R; j++) {
      const w = r * r - j * j; if (w < 0) continue;
      const h = Math.sqrt(w); const a = Math.round(cx - h), b = Math.round(cx + h);
      x.fillRect(a, Math.round(cy + j), Math.max(1, b - a), 1);
    }
  }

  /* ============================================================
     Steel mug, hand and forearm. Worked out pixel by pixel for an
     angle, then kept, so the mug can tip smoothly and stay crisp.
     ============================================================ */
  const MW = 92, MH = 74, OX = 74, OY = 40;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const MUG = { hw: 10.5, h: 22 }, CUP = { hw: 7, h: 18 };
  const mugs = new Map();
  function mugSprite(rad, glass = 0) { // 0 steel mug, 1 full glass, 2 after a sip
    const step = Math.round(rad / .05), id = step + glass * 1000; // steps of about 3 degrees
    if (mugs.has(id)) return mugs.get(id);
    const size = glass ? CUP : MUG, slim = MUG.hw - size.hw;
    const th = step * .05, c = Math.cos(th), s = Math.sin(th), tip = clamp(th / 1.7);
    const cv = make(MW, MH), x = cv.getContext("2d"), buf = new Array(MW * MH).fill(null);
    const fx = (slim - 18) * c - 10.5 * s, fy = (slim - 18) * s + 10.5 * c;        // the fist, on the handle
    let dx = lerp(-.96, -1, tip), dy = lerp(.28, .1, tip); { const n = Math.hypot(dx, dy); dx /= n; dy /= n; }
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const px = i + .5 - OX, py = j + .5 - OY, q = px * c + py * s, u = q - slim, v = -px * s + py * c; // u is shifted so the hand fits both
      let col = null;
      // forearm, then a dark sleeve that fades into the night
      const a = (px - fx) * dx + (py - fy) * dy, b = (px - fx) * dy * -1 + (py - fy) * dx, up = -b;
      const r = lerp(3.6, 5, clamp(a / 24)), k = -up / r;
      if (a > 0 && a < 25 && Math.abs(b) < r) col = k > .35 ? "#dca074" : k < -.4 ? "#8a5636" : "#bb7f53";
      const r2 = lerp(6.2, 7.6, clamp((a - 22) / 22)), k2 = -up / r2;
      if (a >= 22 && a < 46 && Math.abs(b) < r2 && (a - 28) / 17 < (BAYER[(j & 3) * 4 + (i & 3)] + .5) / 16)
        col = a < 25 ? "#5b67b4" : k2 > .3 ? "#363d7c" : k2 < -.4 ? "#161a3c" : "#242a5a";
      // mug body
      const hw = size.hw - .05 * v, n = q / hw, body = Math.abs(n) <= 1 && v >= 0 && v <= size.h + 1.8 * Math.sqrt(1 - n * n);
      if (body && glass) col = Math.abs(n) > .84 || v > size.h ? "#dfe9f8" : v < (glass > 1 ? 9 : 4) ? (glass > 1 && v < 7 ? "#4a4657" : "#ffe6bf")
        : n < -.45 ? "#e9a868" : n > .4 ? "#7d4218" : "#b96a30";
      else if (body) {
        col = n < -.8 ? "#5a6172" : n < -.55 ? "#98a1b3" : n < -.22 ? "#f1f5fb" : n < .12 ? "#bcc5d5" : n < .5 ? "#8b94a7" : n < .78 ? "#575e6f" : "#a08a7c";
        if (v > 17.4 && v < 18.6) col = n < -.55 ? "#4a5060" : n < .12 ? "#99a2b4" : "#474d5c";
        if (v > 2.4 && v < 3.6) col = n < .12 ? "#8b94a7" : "#474d5c";
      }
      // mouth
      const e = n * n + (v / 2.7) ** 2;
      if (e <= 1) col = e > .66 ? "#e4eaf4" : glass ? (glass > 1 ? "#4a4657" : "#fff0d6") : tip > .5 && py > MUG.hw * s - 8 ? "#c8763a" : "#23262f";
      // handle
      const qx = Math.max(Math.abs(u + 11) - 3, 0), qy = Math.max(Math.abs(v - 10.5) - 3, 0), ring = Math.abs(Math.hypot(qx, qy) - 3.8);
      if (q < -hw + .6 && ring < 1.35) col = v < 10.5 ? "#dbe2ed" : "#7d8699";
      // the fist round the handle: four fingers and a thumb
      const p1 = Math.max(Math.abs(u + 19.6) - 2, 0), p2 = Math.max(Math.abs(v - 10.5) - 4, 0);
      if (Math.hypot(p1, p2) < 3.8) col = "#a56c45";
      for (let f = 0; f < 4; f++) {
        const vy = 5 + f * 3.7, ux = clamp(u, -20.5, f === 3 ? -14.8 : -13.6), d = Math.hypot(u - ux, v - vy);
        if (d < 2.05) { const lit = (u - ux) * (-c) + (v - vy) * s * 0 - ((u - ux) * s + (v - vy) * c); col = f && d > 1.35 && v < vy ? "#6d4027" : lit > .5 ? "#e8b084" : "#c98c5f"; }
      }
      { const ux = clamp(u, -19.5, -12.8), d = Math.hypot(u - ux, v - (2.2 - (ux + 19.5) * .16)); if (d < 2) col = v < 1.6 ? "#e8b084" : "#c98c5f"; }
      buf[j * MW + i] = col;
    }
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const q = j * MW + i; let col = buf[q];
      if (!col) { // outline, except where the sleeve fades
        const near = [q - 1, q + 1, q - MW, q + MW].some((m) => buf[m] && !["#363d7c", "#161a3c", "#242a5a"].includes(buf[m]));
        if (near) col = "#15131c";
      }
      if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); }
    }
    mugs.set(id, cv);
    return cv;
  }

  /* ============================================================
     Layout. W x H canvas pixels, P screen pixels each.
     ============================================================ */
  const stage = $("stage"), canvas = $("game"), g = canvas.getContext("2d");
  let W = 130, H = 256, P = 3;
  const L = {};
  let blocks = 20, shownTime = -1;
  let back = null, front = null;                     // scenery behind and including the counter
  const S = .165, CROP = 722, SW = 122, SH = 124;    // statue scale and crop
  const sx = (x) => x * S, sy = (y) => (y - CROP) * S;
  const NECK = [sx(375), sy(935)], NOSE = [sx(226), sy(921)], MOUTH = [sx(243), sy(948)], CROWN = [sx(330), sy(750)];

  function layout() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    let p = Math.min(r.height / (r.height < 420 ? 212 : 248), r.width / 128) + .15;
    P = p >= 2 ? Math.floor(p) : p >= 1.5 ? 1.5 : 1;
    W = Math.ceil(r.width / P); H = Math.ceil(r.height / P);
    canvas.width = W; canvas.height = H;
    canvas.style.width = W * P + "px"; canvas.style.height = H * P + "px";
    g.imageSmoothingEnabled = false;
    const gap = clamp(W * .2, 54, 74);
    L.mug = Math.round(W / 2 - 19 - (gap - 54) * 1.5);
    L.head = Math.round(L.mug + gap);
    L.counter = H - 60;
    L.rim = L.counter - 27;
    L.reach = L.rim - 20 - 41;                       // how far the top mug can rise
    L.sx = Math.round(L.head - sx(320)); L.sy = H - 38 - SH;
    L.lamp = Math.round(L.mug + gap * .66);
    // the result window goes beside the customer, or under his face when an upright picture is too narrow for both
    L.endW = Math.min(330 * Math.max(1, P / 3), r.width - 16); L.endX = Math.max(8, (L.mug + 14) * P - L.endW);
    L.below = W <= 200 || (r.height > r.width && L.endX + L.endW > (L.head - 18) * P);
    L.snug = L.below && P < 3;                       // a lower window, so his mouth stays in view
    blocks = Math.max(1, Math.floor(($("time").clientWidth - 6) / 10)); shownTime = -1;
    root.style.setProperty("--t", Math.max(1, P / 3));
    scenery(); sky(r); placeEnd(); placeBubble(); seatOyen(true);
  }

  /* ============================================================
     Oyen. On the counter behind the customer, or by the leg of his
     chair when the picture is too narrow. When a window or the hint
     would hide him, he sits on top of it.
     ============================================================ */
  const oyen = createOyen(calm);
  let seen = "", home = { x: 0, y: 0 };
  function seatOyen(now) {
    const key = [W, H, P, $("hint").hidden, $("end").hidden].join();
    if (key === seen && !now) return;
    seen = key;
    const x = L.head + 76, frame = stage.getBoundingClientRect();
    home = W > 230 && x + 11 <= W ? { x, y: L.counter + 2 } : { x: Math.max(57, Math.round((60 + L.mug) / 2)), y: H - 4 };
    const spot = { ...home };
    for (const name of ["hint", "end"]) {
      if ($(name).hidden) continue;
      const r = $(name).getBoundingClientRect(), left = (r.left - frame.left) / P, right = (r.right - frame.left) / P;
      const top = Math.round((r.top - frame.top) / P), bottom = (r.bottom - frame.top) / P;
      if (right < home.x - 11 || left > home.x + 11 || top > home.y || bottom < home.y - 28 || top < 40) continue;
      spot.x = Math.round(name === "end" ? left + 15 : clamp(home.x, left + 11, right - 11)); spot.y = top;
      if (name === "hint" && W > 230) spot.x = Math.max(spot.x, L.mug - 6); // clear of the painted sign
      if (name === "hint" && top - 30 < L.counter) spot.x = L.mug + 30; // clear of the mugs
    }
    oyen.sitAt(spot, now);
  }
  function oyenSees() {
    const cup = show.serve ?? mug.up, [x, y] = onStatue(NOSE, true), flying = bird.mode === "fly", [a, b] = onStatue(CROWN, true);
    return {
      mug: { x: cup.x, y: cup.y }, lift: clamp((L.rim - 20 - cup.y) / L.reach), landing: phase === "swap" && pt > .15, statue: { x, y },
      pigeon: flying ? { x: bird.x + 7, y: bird.y + 4, flying } : bird.mode === "sit" ? { x: a, y: b - 5, flying } : null,
    };
  }

  /* the site's sky: black, a breath of blue and purple, tiny stars */
  function sky(r) {
    const c = $("sky"), d = Math.min(devicePixelRatio || 1, 2);
    c.width = r.width * d; c.height = r.height * d;
    const x = c.getContext("2d"); x.scale(d, d);
    const w = r.width, h = r.height, haze = (cx, cy, rad, col) => {
      const q = x.createRadialGradient(cx, cy, 0, cx, cy, rad); q.addColorStop(0, col); q.addColorStop(1, "transparent"); x.fillStyle = q; x.fillRect(0, 0, w, h);
    };
    x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
    haze(w * .7, h * .18, Math.max(w, h) * .55, "rgba(20,24,84,.62)"); haze(w * .16, h * .62, Math.max(w, h) * .45, "rgba(46,14,62,.55)");
    for (let i = 0, n = w * h / 5200; i < n; i++) {
      const big = hash(i + .3) > .78; x.fillStyle = `rgba(255,255,255,${(big ? .55 : .3) + hash(i + 9) * .25})`;
      x.fillRect(Math.round(hash(i) * w), Math.round(hash(i + 500) * h * .8), big ? 2 : 1, big ? 2 : 1);
    }
  }

  function box(x, col, a, b, w, h) { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), w, h); }

  function scenery() {
    const cy = L.counter, wide = W > 230;
    back = make(W, H); front = make(W, H);
    let x = back.getContext("2d");
    // the town, far away
    const ground = cy + 4;
    for (let i = 0, bx = -6; bx < W; i++) {
      const w = 9 + Math.floor(hash(i + 40) * 13), h = 12 + Math.floor(hash(i + 80) * 26);
      box(x, "#0a0c1e", bx, ground - h, w, h);
      for (let a = 2; a < w - 2; a += 3) for (let b = 3; b < h - 3; b += 4) if (hash(i * 31 + a * 7 + b) > .8) box(x, hash(a + b) > .5 ? "#4a4232" : "#252a4a", bx + a, ground - h + b, 1, 1);
      bx += w + (hash(i + 3) > .6 ? 3 : 0);
    }
    if (wide) { // two familiar towers
      for (const tx of [W - 62, W - 38]) {
        [[12, 62], [10, 74], [7, 82], [4, 88], [1, 99]].forEach(([w, h]) => box(x, "#0f1229", tx + 6 - w / 2, ground - h, w, h));
        for (let b = 6; b < 72; b += 3) box(x, b % 2 ? "#2b3158" : "#4a4434", tx + 3 + (b % 4), ground - b, 5, 1);
      }
      box(x, "#1a1f42", W - 51, ground - 40, 14, 2);
    }
    // stall roof
    const poles = wide ? [Math.max(10, L.mug - 142), Math.min(W - 13, L.head + 122)] : [2];
    for (const p of poles) { box(x, "#2a2e48", p, 0, 3, cy + 2); box(x, "#4a5078", p, 0, 1, cy + 2); }
    for (let i = 0, a = -4; a < W; i++, a += 11) {
      const c1 = i % 2 ? ["#2d4a9a", "#1d3270"] : ["#b9bccd", "#83879f"];
      box(x, c1[0], a, 0, 11, 9); box(x, c1[1], a, 9, 11, 2); box(x, c1[1], a + 1, 11, 9, 1); box(x, c1[1], a + 3, 12, 5, 1);
    }
    // counter
    x = front.getContext("2d");
    box(x, "#eef2f8", 0, cy, W, 1); box(x, "#a4adbe", 0, cy + 1, W, 2); box(x, "#6b7384", 0, cy + 3, W, 1); box(x, "#23262f", 0, cy + 4, W, 1);
    for (let i = 0; i < W; i += 1) if (hash(i >> 2) > .72) box(x, "#cdd5e2", i, cy + 1, 1, 1);
    box(x, "#17464a", 0, cy + 5, W, 42);
    for (let a = L.mug % 26 - 26; a < W; a += 26) { box(x, "#0e3034", a, cy + 5, 1, 42); box(x, "#23636a", a + 1, cy + 5, 1, 42); }
    box(x, "#0e3034", 0, cy + 5, W, 2); box(x, "#0c282c", 0, cy + 43, W, 4);
    box(x, "#12131c", 0, cy + 47, W, H);
    for (let b = cy + 47, k = 0; b < H; b += 5, k++) for (let a = (k % 2) * 12 - 12; a < W; a += 24) box(x, "#191b28", a, b, 12, 5);
    // painted sign
    const words = wide ? ["TEH TARIK"] : ["TEH", "TARIK"], tx = wide ? L.mug - 84 : 4, sw = wide ? 69 : 41, sh = words.length * 12 + 3;
    box(x, "#0a2023", tx - 1, cy + 9, sw + 2, sh + 4); box(x, "#ffe2a0", tx, cy + 10, sw, sh + 2); box(x, "#c02828", tx + 1, cy + 11, sw - 2, sh);
    x.font = `16px ${FONT}`; x.textAlign = "center";
    words.forEach((q, i) => { for (const [d, col] of [[1, "#6d1212"], [0, "#fff3cf"]]) { x.fillStyle = col; x.fillText(q, tx + Math.floor(sw / 2) + d, cy + 22 + i * 12 + d); } });
    if (wide) {
      urn(x, L.mug - 118, cy);
      for (let i = 0; i < 4; i++) cup(x, L.mug - 90 + i * 8, cy);
      can(x, L.head + 88, cy); can(x, L.head + 99, cy);
      stool(x, L.mug - 116, H - 7, "#2766c4", "#5c96ec", "#143a78"); stool(x, L.mug - 142, H - 3, "#d8a51c", "#ffdc62", "#7d5c08");
      stool(x, L.head + 90, H - 6, "#2766c4", "#5c96ec", "#143a78");
      if (L.mug > 170) stool(x, L.mug - 176, H - 7, "#c8262f", "#f2636a", "#6d0f16");
    }
  }
  function urn(x, a, y) {
    const tone = ["#4f5564", "#8f98ab", "#eef2f9", "#c0c8d6", "#98a1b3", "#7a8294", "#565c6b", "#8f7a6c"];
    for (let i = 0; i < 26; i++) box(x, tone[Math.floor(i / 26 * 8)], a + i, y - 36, 1, 34);
    for (let i = 0; i < 20; i++) box(x, tone[Math.floor(i / 20 * 8)], a + 3 + i, y - 40, 1, 4);
    box(x, "#15131c", a + 11, y - 44, 4, 4); box(x, "#474d5c", a, y - 31, 26, 1); box(x, "#474d5c", a, y - 8, 26, 1); box(x, "#15131c", a + 2, y - 2, 22, 2);
    box(x, "#d6b24a", a + 10, y - 14, 6, 3); box(x, "#8a6a1a", a + 12, y - 11, 2, 3); box(x, "#c02828", a + 12, y - 16, 2, 2);
  }
  function cup(x, a, y) { box(x, "rgba(200,215,240,.32)", a, y - 11, 7, 11);
    box(x, "rgba(240,246,255,.75)", a, y - 11, 1, 11); box(x, "rgba(240,246,255,.5)", a + 6, y - 11, 1, 11);
    box(x, "rgba(240,246,255,.75)", a, y - 11, 7, 1);
  }
  function can(x, a, y) { box(x, "#9aa3b5", a, y - 12, 9, 12); box(x, "#f3ead2", a, y - 10, 9, 8);
    box(x, "#2456a8", a, y - 7, 9, 3); box(x, "#dfe6f0", a, y - 12, 9, 1);
    box(x, "#b9ae92", a + 7, y - 10, 2, 3);
  }
  function stool(x, a, y, c, l, d) {
    box(x, "#07070c", a - 1, y - 1, 24, 2);
    box(x, d, a + 5, y - 19, 2, 17); box(x, d, a + 15, y - 19, 2, 17);
    box(x, c, a + 2, y - 20, 3, 20); box(x, c, a + 17, y - 20, 3, 20); box(x, l, a + 2, y - 20, 1, 20); box(x, d, a + 4, y - 9, 14, 2);
    box(x, c, a, y - 24, 22, 5); box(x, l, a, y - 25, 22, 1); box(x, d, a, y - 20, 22, 1); box(x, d, a + 9, y - 23, 4, 1);
  }

  /* ============================================================
     The customer
     ============================================================ */
  const HEAD = [[185, 700], [480, 700], [480, 895], [432, 910], [400, 905], [350, 915], [318, 938], [284, 966], [262, 976], [185, 976]];
  const HAIR = [[185, 700], [480, 700], [480, 915], [385, 915], [350, 900], [336, 868], [300, 862], [282, 835], [232, 842], [205, 838], [185, 800]];
  const statue = { body: null, head: null, skinB: null, skinH: null, glowB: null, glowH: null, stains: [], human: 0, wet: 0, foam: false,
    lean: 0, leanV: 0, tilt: 0, tiltV: 0, wantLean: 0, wantTilt: 0, jolt: 0, dirty: true };
  const trace = (x, pts, lift = 0) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? "lineTo" : "moveTo"](sx(a), sy(b > 850 ? b - lift : b))); x.closePath(); };

  const marble = new Image();
  marble.onload = () => {
    const cut = (isHead) => {
      const c = make(SW, SH), x = c.getContext("2d");
      x.imageSmoothingQuality = "high";
      if (isHead) { x.save(); trace(x, HEAD); x.clip(); }
      x.drawImage(marble, 0, CROP, 736, 750, 0, 0, 736 * S, 750 * S);
      if (isHead) x.restore();
      else {
        x.globalCompositeOperation = "destination-out"; trace(x, HEAD, 26); x.fill();
        x.clearRect(0, 118, 31, 10); x.clearRect(90, 118, 40, 10); // forearms end behind the armrests
      }
      // lift the shadows and warm the side facing the lamp
      const keep = make(SW, SH); keep.getContext("2d").drawImage(c, 0, 0);
      x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(120,134,190,.13)"; x.fillRect(0, 0, SW, SH);
      const q = x.createRadialGradient(22, 0, 0, 22, 0, 96); q.addColorStop(0, "rgba(255,206,140,.8)"); q.addColorStop(1, "rgba(255,180,90,0)");
      x.fillStyle = q; x.globalCompositeOperation = "soft-light"; x.fillRect(0, 0, SW, SH); x.globalAlpha = .2; x.globalCompositeOperation = "color"; x.fillRect(0, 0, SW, SH);
      x.globalAlpha = 1; x.globalCompositeOperation = "destination-in"; x.drawImage(keep, 0, 0);
      return c;
    };
    const glow = (src) => { const c = make(SW + 2, SH + 2), x = c.getContext("2d");
      for (const [a, b] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(src, a, b);
      x.globalCompositeOperation = "source-in"; x.fillStyle = "rgba(96,116,214,.75)"; x.fillRect(0, 0, SW + 2, SH + 2); return c; };
    statue.body = cut(false); statue.head = cut(true);
    statue.glowB = glow(statue.body); statue.glowH = glow(statue.head);
    statue.skinB = make(SW, SH); statue.skinH = make(SW, SH); statue.dirty = true;
  };
  marble.src = "/images/greek-male-sculpture.png";

  const tmp = make(SW, SH);
  function reskin() {
    const wave = lerp(-6, SH + 6, statue.human);
    for (const [part, base, out] of [["head", statue.head, statue.skinH], ["body", statue.body, statue.skinB]]) {
      const x = out.getContext("2d");
      x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, SW, SH); x.drawImage(base, 0, 0);
      if (statue.human > 0) {
        const t = tmp.getContext("2d");
        t.globalCompositeOperation = "source-over"; t.clearRect(0, 0, SW, SH); t.drawImage(base, 0, 0);
        t.globalCompositeOperation = "color"; t.globalAlpha = .72; t.fillStyle = "#b5835c"; t.fillRect(0, 0, SW, SH); t.globalAlpha = 1;
        t.globalCompositeOperation = "soft-light"; t.fillStyle = "#e8d6c4"; t.fillRect(0, 0, SW, SH);
        if (part === "head") { // brown curls, keeping the carving
          t.save(); trace(t, HAIR); t.clip(); t.globalCompositeOperation = "source-over"; t.clearRect(0, 0, SW, SH); t.drawImage(base, 0, 0);
          t.globalCompositeOperation = "multiply"; t.fillStyle = "#7c4e36"; t.fillRect(0, 0, SW, SH); t.restore();
        }
        else { t.globalCompositeOperation = "color"; t.fillStyle = "#3f9a6a"; trace(t, [[182, 1385], [232, 1355], [330, 1400], [420, 1440], [520, 1448], [520, 1475], [182, 1475]]); t.fill(); }
        t.globalCompositeOperation = "destination-in"; t.drawImage(base, 0, 0);
        x.save(); x.beginPath(); x.rect(0, 0, SW, wave); x.clip(); x.clearRect(0, 0, SW, wave); x.drawImage(tmp, 0, 0); x.restore();
        if (statue.human < 1) { x.globalCompositeOperation = "source-atop"; x.fillStyle = "#fff6d8"; x.fillRect(0, wave - 1, SW, 2); }
      }
      x.globalCompositeOperation = "source-atop";
      if (statue.wet > 0) { x.fillStyle = `rgba(150,82,34,${statue.wet * .5})`; x.fillRect(0, 0, SW, SH); }
      for (const s of statue.stains) {
        if (s.head !== (part === "head") || (statue.human > 0 && s.y < wave + 6)) continue; // waking up washes it off
        const a = Math.round(s.x), b = Math.round(s.y), w = s.r > 2 ? 2 : 1;
        x.fillStyle = "rgba(142,72,26,.82)"; dot(x, s.x, s.y, s.r); x.fillRect(a, b, w, Math.round(s.len)); if (s.len > 3) x.fillRect(a - 1, b + Math.round(s.len) - 2, w + 1, 2);
        x.fillStyle = "rgba(196,114,54,.8)"; x.fillRect(a, b, 1, Math.round(s.len)); if (s.r > 1.6) { x.fillStyle = "#f3bd84"; x.fillRect(a - 1, b - 1, 1, 1); }
      }
    }
    statue.dirty = false;
  }

  /* red plastic chair, seen from behind, with slippers under it */
  function chairBack(human) {
    const c = make(SW, 162), x = c.getContext("2d"), R = "#d2232f", LT = "#f7636a", D = "#981520", K = "#4d0910";
    // cloth, heels and slippers under the seat
    for (let i = 0; i < 34; i++) for (let j = 0; j < 20; j++) {
      const a = 44 + i, fold = Math.sin(i * .9 + Math.sin(i * .3) * 2);
      let col = fold > .5 ? "#8d92a8" : fold > -.3 ? "#6a6f86" : "#474b60";
      if (human) { const v = i % 7 < 2, h = j % 7 < 2; col = v && h ? "#f0d9a0" : v ? "#8c2f3a" : h ? "#4f9d74" : fold > -.3 ? "#1f5c48" : "#174536"; }
      box(x, col, a, 131 + j, 1, 1);
    }
    for (const a of [48, 65]) {
      box(x, human ? "#b57548" : "#9ba0b6", a, 150, 8, 5); box(x, human ? "#d09664" : "#c5cadb", a + 1, 150, 3, 5);
      box(x, "#f2f5fb", a - 2, 155, 12, 1); box(x, "#1b4fa8", a - 2, 156, 12, 2); box(x, "#1b4fa8", a, 154, 1, 1); box(x, "#1b4fa8", a + 7, 154, 1, 1);
    }
    const leg = (a, w, y0, y1, skew) => {
      for (let y = y0; y < y1; y++) {
        const q = a + Math.round((y - y0) * skew); box(x, K, q - 1, y, w + 2, 1); box(x, R, q, y, w, 1);
        box(x, LT, q, y, 1, 1); box(x, D, q + w - 1, y, 1, 1);
      }
    };
    leg(13, 5, 119, 159, -.05); leg(104, 5, 119, 159, .05); leg(32, 5, 128, 158, -.08); leg(85, 5, 128, 158, .08);
    // seat edge, armrests, back
    box(x, K, 26, 125, 70, 8); box(x, R, 27, 126, 68, 5); box(x, LT, 27, 126, 68, 1); box(x, D, 27, 130, 68, 2);
    for (const [a, w] of [[7, 27], [88, 27]]) { box(x, K, a, 111, w, 9); box(x, K, a - 1, 112, w + 2, 7); box(x, R, a, 112, w, 7); box(x, LT, a, 112, w, 2); box(x, D, a, 117, w, 2); }
    for (let i = 0; i < 62; i++) {
      const u = (i - 30.5) / 31, top = 106 + Math.round(4 * u * u * u * u), a = 30 + i;
      box(x, K, a, top - 1, 1, 24); box(x, R, a, top, 1, 129 - top); box(x, LT, a, top, 1, 2); box(x, D, a, 126, 1, 3);
      if (Math.abs(u) > .96) box(x, K, a, top, 1, 129 - top);
      const slot = (i + 4) % 9; if (Math.abs(u) < .8 && slot < 3) { x.clearRect(a, 112, 1, 12); box(x, K, a, 111, 1, 1); if (slot === 0) box(x, D, a, 112, 1, 12); }
    }
    return c;
  }
  const chairs = [chairBack(false), chairBack(true)];

  /* canvas position of a point on the statue */
  function onStatue([x, y], head) {
    if (head) { const c = Math.cos(statue.tilt), s = Math.sin(statue.tilt), a = x - NECK[0], b = y - NECK[1]; x = NECK[0] + a * c - b * s; y = NECK[1] + a * s + b * c; }
    const c = Math.cos(statue.lean), s = Math.sin(statue.lean), a = x - 14, b = y - 158;
    return [L.sx + 14 + a * c - b * s, L.sy + 158 + a * s + b * c];
  }

  function drawStatue(t) {
    if (!statue.body) return;
    if (statue.dirty) reskin();
    g.save();
    g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(L.sx + 6, L.sy + 157, 110, 4);
    g.translate(L.sx + 14 + Math.round(statue.jolt), L.sy + 158); g.rotate(statue.lean); g.translate(-14, -158);
    g.drawImage(statue.glowB, -1, -1);
    const head = (f) => { g.save(); g.translate(...NECK); g.rotate(statue.tilt); g.translate(-NECK[0], -NECK[1]); f(); g.restore(); };
    head(() => g.drawImage(statue.glowH, -1, -1));
    g.drawImage(statue.skinB, 0, 0);
    head(() => {
      g.drawImage(statue.skinH, 0, 0);
      if (statue.human >= 1) {
        const blink = t % 2.6 < .12; box(g, "#3a2016", 37, 21, 5, 1);
        box(g, blink ? "#8a5636" : "#fff", 38, 23, 3, blink ? 1 : 2);
        if (!blink) box(g, "#1a0f0a", 38, 23, 1, 2);
      }
      if (statue.foam) { // a proper foam moustache
        const [mx, my] = MOUTH; g.fillStyle = "#d9a871"; dot(g, mx - 1, my - 1, 2.6); dot(g, mx + 3, my, 2.4);
        g.fillStyle = "#fff4de"; dot(g, mx - 1.5, my - 2, 2.2); dot(g, mx + 2.5, my - 1, 2);
      }
      if (show.towel) g.drawImage(towel, Math.round(CROWN[0] - 25), Math.round(CROWN[1] - 6 - show.towelY));
      if (show.nest) g.drawImage(nest, Math.round(CROWN[0] - 12), Math.round(CROWN[1] - 1));
      if (bird.mode === "sit") g.drawImage(pigeonSit, Math.round(CROWN[0] - 7), Math.round(CROWN[1] - (show.nest ? 9 : 8) + (Math.sin(t * 2.4) > .93 ? 1 : 0)));
    });
    g.drawImage(chairs[statue.human > .85 ? 1 : 0], 0, 0);
    g.restore();
    if (bird.mode === "fly") g.drawImage(pigeonFly[Math.floor(t * 12) % 2], Math.round(bird.x), Math.round(bird.y));
  }

  /* takeaway tea, tied to the only thing that sticks out */
  function drawBag() {
    if (!show.bag) return;
    let [nx, ny] = onStatue(NOSE, true); const fly = clamp(show.bagT / .34), swing = Math.sin(show.bagT * 5) * (.07 + .4 * Math.exp(-show.bagT * 1.3));
    if (fly < 1) { nx = lerp(L.mug, nx, fly); ny = lerp(L.counter - 20, ny, fly) - Math.sin(fly * Math.PI) * 34; }
    g.save(); g.translate(Math.round(nx) + 1, Math.round(ny) - 1); g.rotate(swing);
    box(g, "#ff5a96", 0, 0, 1, 11); box(g, "#ff5a96", 2, 1, 1, 10); box(g, "#ff9cc0", -1, 10, 5, 2);
    for (let j = 0; j < 22; j++) {
      const w = j < 4 ? 2 + j * 1.6 : 8.6 - Math.max(0, j - 17) ** 1.6 * .5, tea = j > 6;
      const a = Math.round(1.5 - w), n = Math.round(w * 2);
      box(g, tea ? "#b96a30" : "rgba(225,235,250,.42)", a, 12 + j, n, 1);
      box(g, "rgba(255,255,255,.75)", a, 12 + j, 1, 1); box(g, tea ? "#7d4218" : "rgba(225,235,250,.6)", a + n - 2, 12 + j, 2, 1);
      if (j === 7 || j === 8) box(g, "#ffe3b8", a + 1, 12 + j, n - 3, 1);
      if (tea && j < 17) box(g, "#e9a868", a + 2, 12 + j, 2, 1);
    }
    for (let j = 0; j < 14; j++) box(g, j % 4 < 2 ? "#e0303c" : "#fff", 4 + Math.round(j * .28), 17 - j, 2, 1);
    g.restore();
  }

  /* ============================================================
     Game state
     ============================================================ */
  let mode = "start";        // start, play, finale, end
  let phase = "ready";       // ready, pull, land, swap, spill
  let now = 0, pt = 0;       // time, time in this phase
  let clock = ROUND, ticking = false, paused = false;
  let score = 0, streak = 0, spills = 0, longest = 0, lastPress = 0, usedPress = 0, held = false;
  let taught = false, cued = false, idle = 0, tick = 0;
  let best = +store.get("isyraf98:teh-tarik.best") || 0;
  let pull = { t: 0, D: 2.4, W: .5, max: 2.8, k: 0, wob: 0 };
  const mug = { up: { x: 0, y: 0, th: 0, foam: 0 }, low: { x: 0, y: 0, th: 0, foam: 0 } };
  let from = null;           // where the mugs were when the swap began
  let stream = [], bits = [], steam = [];
  let emitting = false, wavePhase = 0, foamAim = 0, catchX = 0;
  let lampA = 0, lampV = 0, shake = 0;
  let endT = 0, ending = null, armed = false;
  const show = {};
  const bird = { mode: "sit", x: 0, y: 0, vx: 0, vy: 0 };

  const upRest = () => ({ x: L.mug - 21, y: L.rim - 25 });
  const lowRest = () => ({ x: L.mug, y: L.rim });

  function resetProps() {
    Object.assign(show, { towel: false, towelY: 0, nest: false, bag: false, bagT: 0, glass: 0, glassX: 0, foam: 0, hands: 1, serve: null });
    Object.assign(statue, { stains: [], human: 0, wet: 0, foam: false, dirty: true, wantLean: 0, wantTilt: 0 });
  }
  function restMugs() {
    Object.assign(mug.up, upRest(), { th: 0, foam: 1.5 }); Object.assign(mug.low, lowRest(), { th: 0, foam: 1.5 });
  }
  function go(p) { phase = p; pt = 0; }

  function startRound(fresh) {
    mode = "play"; clock = ROUND; ticking = false;
    score = 0; streak = 0; spills = 0; longest = 0; idle = 0; foamAim = 0; armed = false;
    $("end").hidden = true; $("hint").hidden = false; // until a pull really begins
    resetProps(); hud(); oyen.end(null); if (fresh) seatOyen(true); // no hopping past the mugs
    if (fresh) { stream = []; bits = []; restMugs(); go("ready"); say("Lagi satu, boss.", 2); }
  }

  /* pulls get quicker as the round goes on, and no two spill at the same height */
  function beginPull(auto) {
    const e = clamp((ROUND - clock) / ROUND), base = lerp(2.45, 1.32, e);
    pull = { t: 0, D: auto ? 9 : base * rnd(.84, 1.16), W: lerp(.54, .34, e), max: base * 1.2, k: 0, wob: 0 };
    cued = false; go("pull"); if (!auto) $("hint").hidden = true;
  }
  function takeOver() { // the player presses while the start screen is showing off
    const t = pull.t; beginPull(); pull.t = Math.min(t, .5);
  }

  function grade() {
    const sweet = pull.D - pull.W, k = pull.k;
    longest = Math.max(longest, k);
    emitting = false; go("land"); stage.querySelector('[data-pop="cue"]')?.remove();
    sound.clink();
    if (pull.t >= sweet) {
      streak++; taught = true;
      const close = (pull.t - sweet) / pull.W, mult = Math.min(streak, 5), pts = Math.round((100 + 50 * close) / 5) * 5 * mult;
      oyen.kaw();
      add(pts); pop(`<b>Kaw!</b>${mult > 1 ? " x" + mult : ""}<br>+${pts}`, "");
      say(line(streak >= 3 ? "hot" : "kaw"), 1.3);
      sound.kaw(streak); statue.tiltV -= 2.6; lampV += .9; foamAim = clamp(foamAim + .16);
      for (let i = 0; i < 14; i++) bits.push({ x: mug.low.x + rnd(-7, 7), y: mug.low.y - 3, vx: rnd(-46, 46), vy: rnd(-120, -40), r: rnd(.6, 1.7), kind: "foam", life: .7 });
    } else {
      const x = pull.t / sweet, pts = Math.max(5, Math.round(60 * x * x / 5) * 5);
      streak = 0; add(pts); pop(`+${pts}`, "");
      say(line(x < .62 ? "short" : "okay"), 1.3); if (x < .62) oyen.short();
      sound.tone(x < .62 ? 260 : 330, .16, { to: x < .62 ? 190 : 390, vol: .25 });
      foamAim = clamp(foamAim + .05 * x);
    }
  }

  function spillTea() {
    spills++; streak = 0; foamAim = Math.max(0, foamAim - .2); emitting = false; usedPress = lastPress;
    go("spill"); hud(); hideBubble(); stage.querySelector('[data-pop="cue"]')?.remove();
    pop("Tumpah!", "bad"); sound.spill(); lampV += 2.4;
    oyen.spill({ x: home.x + 76 < W && home.y < H - 4 ? home.x + 62 : W + 24, y: home.y }); // over the milk cans, or out of the picture
    if (!calm.matches) shake = 1;
    // everything in the air goes for the customer
    const shots = stream.filter((_, i) => i % 2 === 0).map((s) => [s.x, s.y]);
    for (let i = 0; i < 46; i++) shots.push([mug.up.x + rnd(-2, 8), mug.up.y + rnd(4, 14)]);
    stream = [];
    for (const [x, y] of shots) {
      const head = Math.random() < .42, at = head ? [rnd(36, 66), rnd(6, 34)] : [rnd(24, 92), rnd(52, 96)], T = rnd(.24, .5);
      const [tx, ty] = onStatue(at, head);
      bits.push({ x, y, vx: (tx - x) / T, vy: (ty - y) / T - 700 * T / 2, r: rnd(.8, 1.7) + (Math.random() < .3 ? 1.3 : 0), kind: "splash", life: T, at, head });
    }
  }

  function add(n) { score += n; hud(); const s = $("score"); s.removeAttribute("data-bump"); void s.offsetWidth; s.setAttribute("data-bump", ""); }

  function finale() {
    mode = "finale"; endT = 0; emitting = false; held = false;
    ending = spills >= SPILLS ? "bath" : score >= ENDINGS.human ? "human" : score >= ENDINGS.bag ? "bag" : "pigeon";
    show.foam = ending === "human" ? lerp(12, 24, clamp((score - ENDINGS.human) / 2000)) : 1;
    show.glassX = L.mug; statue.wantTilt = 0; statue.wantLean = 0;
    hideBubble();
  }

  /* ============================================================
     Ending, a short scene before the result window
     ============================================================ */
  const once = {};
  function at(t, key, f) { if (endT >= t && !once[key]) { once[key] = true; f(); } }
  function stepFinale(dt) {
    if (endT === 0) for (const k in once) delete once[k];
    endT += dt;
    show.hands = 1 - smooth((endT - .1) / .35);
    if (ending === "bath") {
      show.hands = 1 - smooth((endT - .5) / .35);
      at(.55, "towel", () => { show.towel = true; show.towelY = 90; });
      if (show.towel) {
        show.towelY = Math.max(0, 90 - ((endT - .55) / .32) ** 2 * 90);
        at(.87, "land", () => { oyen.end("bath"); statue.tiltV -= 2; sound.rush(.12, 900, 200, .5); say(RESULT.bath.says, 99); });
      }
      statue.wet = lerp(statue.wet, 1, dt * 2.5); statue.dirty = true;
      at(1.75, "end", showEnd);
      return;
    }
    if (ending === "pigeon") {
      at(.25, "glass", () => { show.glass = 1; sound.clink(.14); });
      if (show.glass) show.glassX = lerp(L.mug, L.sx - 1, smooth((endT - .45) / .4));
      at(.85, "stop", () => sound.clink(.08));
    }
    if (ending === "human") { // his arms are marble, so the glass comes to him
      const up = smooth((endT - .35) / .3), over = smooth((endT - .62) / .4) * (1 - smooth((endT - 1.62) / .35)), down = smooth((endT - 1.95) / .25);
      const sip = smooth((endT - 1.02) / .15) * (1 - smooth((endT - 1.5) / .15)), [mx, my] = onStatue(MOUTH, true);
      show.serve = endT < .35 || down >= 1 ? null : { x: lerp(L.mug, mx - 7, over), y: lerp(L.counter - 27 + (1 - up + down) * 60, my, over), th: sip * .62, front: over > 0 };
      statue.wantLean = -.05 * over; statue.wantTilt = .16 * sip;
      at(1.12, "sip", () => { statue.foam = true; sound.slurp(); });
      at(1.75, "wake", () => { oyen.end("human"); sound.tune([0, 4, 7, 12, 0, 16, 0, 19]); lampV += 1; });
      if (once.wake && statue.human < 1) { statue.human = clamp((endT - 1.75) / .8); statue.dirty = true; }
      at(2.45, "says", () => { say(RESULT.human.says, 99); statue.tiltV += 3; });
      at(3.1, "end", showEnd);
    } else if (ending === "bag") {
      at(.45, "bag", () => { show.bag = true; sound.rush(.3, 600, 2400, .18); });
      at(.79, "hook", () => { oyen.end("bag"); statue.tiltV -= 4; sound.tune([7, 0, 4], .1); });
      at(1.15, "says", () => say(RESULT.bag.says, 99));
      at(L.snug ? 2.9 : 2, "end", showEnd); // there the window hides the bag, so it waits a little
    } else {
      at(.7, "bird", () => { Object.assign(bird, { mode: "come", x: W + 10, y: L.sy - 40 }); sound.rush(.5, 1500, 600, .16); });
      at(1.45, "sit", () => { oyen.end("pigeon"); bird.mode = "sit"; show.nest = true; statue.tiltV -= 2; sound.coo(); });
      at(1.75, "says", () => say(RESULT.pigeon.says, 99));
      at(2.4, "end", showEnd);
    }
    if (show.bag) show.bagT += dt;
    if (bird.mode === "come" || (bird.mode === "fly" && bird.home)) {
      bird.mode = "fly"; bird.home = true;
      const k = smooth((endT - .7) / .75), [hx, hy] = onStatue([CROWN[0] - 7, CROWN[1] - 9], true);
      bird.x = lerp(W + 10, hx, k); bird.y = lerp(L.sy - 46, hy, k * k) - Math.sin(k * Math.PI) * 6;
    }
  }

  function showEnd() {
    mode = "end"; endT = 0;
    const isBest = score > best;
    if (isBest) { best = score; store.set("isyraf98:teh-tarik.best", best); }
    const n = longest ? 1 + longest * 7 : 0;    // a spilled pull does not count
    $("verdict").textContent = ending === "pigeon" && spills ? "He wore more than he drank. A pigeon moved in." : RESULT[ending].verdict;
    $("final").textContent = score.toLocaleString("en");
    $("best").textContent = best.toLocaleString("en"); $("best").toggleAttribute("data-new", isBest && score > 0);
    $("longest").textContent = n ? n.toFixed(1) + " selipar" : "all over him";
    $("feet").toggleAttribute("data-none", !n);
    $("feet").replaceChildren(...Array.from({ length: Math.round(n) }, () => $("slipper").cloneNode(true)));
    $("end").hidden = false; placeEnd(); $("again").focus({ preventScroll: true });
  }
  function placeEnd() {
    const e = $("end"); if (e.hidden) return;
    e.toggleAttribute("data-snug", L.snug); e.style.width = L.endW + "px";
    const r = stage.getBoundingClientRect(), h = e.offsetHeight, w = L.endW;
    if (!L.below) { e.style.left = L.endX + "px"; e.style.top = Math.max(8, Math.min((r.height - h) / 2, r.height - h - 8)) + "px"; }
    else { e.style.left = (r.width - w) / 2 + "px"; e.style.top = r.height - h - 10 + "px"; }
  }
  function again() { if (mode === "end" && armed) { usedPress = ++lastPress; startRound(true); $("again").blur(); } }

  /* ============================================================
     Words
     ============================================================ */
  let sayLeft = 0;
  function say(text, secs) { const b = $("bubble"); b.removeAttribute("data-show"); b.textContent = text; void b.offsetWidth; b.setAttribute("data-show", ""); sayLeft = secs; placeBubble(); }
  function hideBubble() { $("bubble").removeAttribute("data-show"); sayLeft = 0; }
  function placeBubble() {
    const b = $("bubble"), wide = W > 200, done = mode === "finale" || mode === "end", right = W * P - (wide ? 8 : 9);
    let left = (L.mug + (wide ? 18 : 8)) * P;
    if (done) left = L.below ? 6 : Math.max(left, L.endX + L.endW + 9); // clear of the result window
    const fit = (max) => {
      b.style.maxWidth = Math.min(max, right - left) + "px"; b.style.left = "0px"; b.style.width = "";
      const q = document.createRange(); q.selectNodeContents(b); b.style.width = Math.ceil(q.getBoundingClientRect().width) + 19 + "px"; // hug the words
      return Math.round((L.sy - 11 - (bird.mode === "sit" ? 6 : 0) - (show.towel ? 2 : 0)) * P - b.offsetHeight);
    };
    let top = fit(wide ? 300 : 236);
    if (wide && top < 4) top = fit(340); // a low picture: one long line, and never cut off at the top
    const aim = top < 4 && bird.mode === "sit" ? 15 : -2; // no room above the pigeon, so the tail comes down behind it
    const w = b.offsetWidth, hx = (L.head + aim) * P, x = clamp(hx - w / 2, left, right - w);
    b.style.left = Math.round(x) + "px"; b.style.top = Math.max(4, top) + "px";
    b.style.setProperty("--tail", clamp(hx - x, 18, w - 18) + "px");
  }
  function pop(html, cls) {
    const p = document.createElement("div"); p.dataset.pop = cls || "points"; p.innerHTML = html;
    const y = cls === "cue" ? L.rim - 44 : L.rim - 34, half = 84;
    p.style.left = clamp((L.mug + 6) * P, half, W * P - half) + "px"; p.style.top = y * P + "px";
    stage.append(p); p.addEventListener("animationend", () => p.remove()); later(() => p.remove(), 1500);
  }
  function hud() {
    $("score").textContent = score.toLocaleString("en");
    $("cups").setAttribute("aria-label", `${SPILLS - spills} spills left`);
    [...$("cups").children].forEach((c, i) => c.toggleAttribute("data-gone", i >= SPILLS - spills));
  }

  /* ============================================================
     One small step of time
     ============================================================ */
  function step(dt) {
    now += dt; pt += dt;
    if (mode === "end") { endT += dt; if (endT > .45 && !held) armed = true; if (show.bag) show.bagT += dt; }
    else if (mode === "finale") stepFinale(dt);
    else stepGame(dt);
    stepTea(dt); stepStatue(dt);
    if (sayLeft > 0 && (sayLeft -= dt) <= 0) hideBubble();
    shake = Math.max(0, shake - dt * 3.2);
    lampV += (-lampA * 26 - lampV * 1.5) * dt; lampA += lampV * dt;
    if (calm.matches) lampA = 0;
  }

  function stepGame(dt) {
    const auto = mode === "start";
    if (ticking) {
      clock = Math.max(0, clock - dt);
      if (clock < 5 && clock > 0 && Math.ceil(clock) !== tick) { tick = Math.ceil(clock); sound.tone(880, .05, { type: "square", vol: .06 }); }
    }
    const { up, low } = mug, U = upRest(), Lo = lowRest();
    if (phase === "ready") {
      Object.assign(up, U); Object.assign(low, Lo); up.th = low.th = 0;
      up.y += Math.sin(now * 3) * .6;
      if (!auto && clock <= 0) return finale();
      if (auto ? pt > .55 : held && lastPress !== usedPress) {
        usedPress = lastPress; idle = 0;
        if (!auto) ticking = true;
        beginPull(auto);
      } else if (!auto && ticking && (idle += dt) > 3) { idle = -4; say("Boss? Teh saya?", 1.8); }
    }
    if (phase === "pull") {
      pull.t += dt;
      const sweet = pull.D - pull.W;
      pull.k = 1 - (1 - clamp(pull.t / pull.max)) ** 1.6;
      pull.wob = clamp((pull.t - sweet + .7) / .7) ** .8 * .5 + clamp((pull.t - sweet) / pull.W) * .5; // half before, half inside the good part
      const inTime = smooth(pull.t / .13), hot = pull.t >= sweet, buzz = hot && !calm.matches ? Math.sin(now * 62) * .9 : 0;
      const th = lerp(0, 1.66 + pull.k * .2, inTime), lipX = L.mug - 9 - 7 * pull.k + buzz, lipY = L.rim - 20 - L.reach * pull.k;
      up.th = th;
      up.x = lerp(U.x, lipX - MUG.hw * Math.cos(th), inTime); up.y = lerp(U.y, lipY - MUG.hw * Math.sin(th), inTime);
      low.y = Lo.y + pull.k * 5; low.x += (Lo.x + clamp(catchX, -8, 8) - low.x) * Math.min(1, dt * 11); low.th = clamp(catchX * -.012, -.1, .1);
      low.foam = Math.max(low.foam, lerp(1.5, 4 + foamAim * 10 + pull.k * 7, smooth(pull.t / 1.4)));
      up.foam = Math.max(0, up.foam - dt * 40);
      emitting = inTime > .8;
      sound.pour(!auto, clamp(pull.t / pull.D), pull.wob, now);
      if (hot && !cued && !auto) { cued = true; if (!taught) pop("Let go!", "cue"); }
      if (hot && Math.random() < dt * 42) {
        const s = stream[Math.floor(rnd(.1, .8) * stream.length)];
        if (s) bits.push({ x: s.x + rnd(-3, 3), y: s.y, vx: rnd(-30, 30), vy: s.vy * .5, r: rnd(.6, 1.4), kind: "tea", life: 2 });
      }
      if (auto) { if (pull.t > 1.15) { emitting = false; go("land"); } }
      else if (pull.t >= pull.D) spillTea();
      else if (!held) grade();
    } else if (phase !== "ready") sound.pour(false, pull.k);
    if (phase === "land") {
      up.th = lerp(up.th, 0, Math.min(1, dt * 16)); up.y += dt * 40;
      low.x += (Lo.x - low.x) * Math.min(1, dt * 9); low.th *= .9;
      if (pt > .28) { from = { up: { ...up }, low: { ...low } }; go("swap"); }
    } else if (phase === "swap") { // the full mug goes up, the empty one comes down
      const q = clamp(pt / .3), k = smooth(q), arc = Math.sin(q * Math.PI);
      if (q < 1) {
        up.x = lerp(from.up.x, Lo.x, k) + arc * 9; up.y = lerp(from.up.y, Lo.y, k); up.th = lerp(from.up.th, 0, k);
        low.x = lerp(from.low.x, U.x, k) - arc * 7; low.y = lerp(from.low.y, U.y, k); low.th = 0;
      } else {
        [mug.up, mug.low] = [low, up]; mug.low.foam = 1.5; Object.assign(mug.up, U); Object.assign(mug.low, Lo); go("ready"); if (!auto) sound.clink(.05);
      }
    } else if (phase === "spill") {
      up.th = lerp(up.th, pt < .25 ? 2.3 : 0, Math.min(1, dt * 12));
      if (pt > .3) { up.x = lerp(up.x, U.x, Math.min(1, dt * 7)); up.y = lerp(up.y, U.y, Math.min(1, dt * 7)); }
      low.x += (Lo.x - low.x) * Math.min(1, dt * 7); low.y += (Lo.y - low.y) * Math.min(1, dt * 7); low.foam = Math.max(1.5, low.foam - dt * 12);
      if (pt > .3 && pt - dt <= .3) { say(spills === 1 ? "Adoi! Panas!" : line("spill"), 1.5); statue.leanV += 1.1; statue.tiltV += 3; sound.rush(.3, 2600, 400, .4); }
      if (pt > .95) { if (spills >= SPILLS) finale(); else go("ready"); }
    }
    const lift = phase === "pull" ? pull.k : 0;
    statue.wantTilt = lift * .34 - .02; statue.wantLean = -lift * lift * .1;
  }

  /* the stream is a chain of falling blobs of tea. Shake the lip and the bend travels down by itself. */
  let owed = 0;
  function stepTea(dt) {
    const { up, low } = mug, top = low.y - low.foam * .5;
    if (emitting) {
      const c = Math.cos(up.th), s = Math.sin(up.th), lx = up.x + MUG.hw * c, ly = up.y + MUG.hw * s, v0 = 34;
      const T = (Math.sqrt(v0 * v0 + 2 * G * Math.max(6, top - ly)) - v0) / G, w = pull.wob;
      owed += dt;
      while (owed >= 1 / 120) {
        owed -= 1 / 120; wavePhase += (1 / 120) * lerp(13, 25, w);
        const sway = (1.2 + 17 * w + 18 * w * w * w) * (Math.sin(wavePhase) + .45 * Math.sin(wavePhase * 1.83 + 1));
        stream.push({ x: lx - .5, y: ly - 1, vx: (L.mug + 1 - lx) / T + sway / Math.max(.35, T) * .55, vy: v0, b: now - owed, gap: !stream.length || stream[stream.length - 1].end });
      }
    } else if (stream.length) stream[stream.length - 1].end = true;
    let land = null;
    for (const p of stream) {
      p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > top) {
        land ??= p.x;
        if (Math.abs(p.x - low.x) < 11) {
          p.dead = p.y > top + 5;
          if (p.dead && Math.random() < .16 + pull.wob * .3)
            bits.push({ x: p.x + rnd(-3, 3), y: top - 1, vx: rnd(-34, 34), vy: rnd(-75, -20),
            r: rnd(.5, 1.1), kind: Math.random() < .5 ? "foam" : "tea", life: .5 });
        } else if (p.y > L.counter) { p.dead = true; if (Math.random() < .5) bits.push({ x: p.x, y: L.counter - 1, vx: rnd(-40, 40), vy: rnd(-70, -20), r: .8, kind: "tea", life: .5 }); }
      }
    }
    if (stream.some((p) => p.dead)) { stream = stream.filter((p) => !p.dead); if (stream[0]) stream[0].gap = true; }
    catchX = lerp(catchX, land === null ? 0 : land - L.mug, Math.min(1, dt * 12));

    for (const b of bits) {
      b.life -= dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.kind === "splash") { if (b.life <= 0) stain(b); }
      else if (b.kind === "drop" && oyen.covers(b.x, b.y)) b.life = 0; // never on the cat
      else if (b.y > L.counter && b.vy > 0 && b.kind !== "drop") b.life = 0;
    }
    bits = bits.filter((b) => b.life > 0);
    if (Math.random() < dt * (emitting ? 16 : 7) && steam.length < 40 && show.hands > .5) steam.push({ x: low.x + rnd(-6, 6), y: top - 3, t: 0, s: rnd(0, 9), v: rnd(11, 20) });
    if (show.glass && Math.random() < dt * 8) steam.push({ x: show.glassX + rnd(-4, 4), y: L.counter - 18 - show.foam, t: 0, s: rnd(0, 9), v: rnd(9, 15) });
    for (const s of steam) { s.t += dt; s.y -= s.v * dt; }
    steam = steam.filter((s) => s.t < 1.7);
  }
  function stain(b) {
    if (statue.stains.length > 130) return;
    statue.stains.push({ head: b.head, x: b.at[0], y: b.at[1], r: b.r + rnd(0, .8), len: 0, max: Math.random() < .62 ? rnd(5, 34) : 0 }); statue.dirty = true;
    const [x, y] = onStatue(b.at, b.head);
    if (Math.random() < .5) bits.push({ x, y, vx: rnd(-50, 40), vy: rnd(-90, -10), r: .8, kind: "drop", life: .5 });
  }

  function stepStatue(dt) {
    statue.leanV += ((statue.wantLean - statue.lean) * 130 - statue.leanV * 13) * dt; statue.lean += statue.leanV * dt;
    statue.tiltV += ((statue.wantTilt - statue.tilt) * 170 - statue.tiltV * 15) * dt; statue.tilt += statue.tiltV * dt;
    statue.lean = clamp(statue.lean, -.14, .07);
    let moving = false; for (const s of statue.stains) if (s.len < s.max) { s.len += dt * 13; moving = true; } if (moving) statue.dirty = true;
    if (mode === "play" && bird.mode === "sit" && (ticking || show.nest === false && phase === "pull")) {
      Object.assign(bird, { mode: "fly", home: false }, { x: L.sx + CROWN[0] - 7, y: L.sy + CROWN[1] - 8, vx: 60, vy: -30 });
      sound.rush(.35, 1800, 700, .14);
    }
    if (bird.mode === "fly" && !bird.home) { bird.x += bird.vx * dt; bird.y += bird.vy * dt; bird.vy -= 60 * dt; if (bird.y < -20 || bird.x > W + 20) bird.mode = "away"; }
  }

  /* ============================================================
     Drawing
     ============================================================ */
  const rowA = [], rowB = [], rowN = [];
  function drawStream() {
    if (stream.length < 2) return;
    const { low } = mug, end = Math.round(low.y - low.foam * .5) + 1;
    rowA.length = rowB.length = rowN.length = 0;
    for (let i = 1; i < stream.length; i++) {
      const a = stream[i], b = stream[i - 1]; // a is newer, higher
      if (a.gap) continue;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 2));
      for (let j = 0; j <= n; j++) {
        const q = j / n, y = lerp(a.y, b.y, q), x = lerp(a.x, b.x, q), vy = lerp(a.vy, b.vy, q), born = lerp(a.b, b.b, q), r = Math.floor(y);
        if (r < 0 || r >= H) continue;
        const w = Math.max(3, 9.4 * (34 / vy) ** .34) * (1 + .13 * Math.sin(born * 47) + .08 * Math.sin(born * 91)) / 2;
        if (rowA[r] === undefined) { rowA[r] = x - w; rowB[r] = x + w; rowN[r] = born; } else { rowA[r] = Math.min(rowA[r], x - w); rowB[r] = Math.max(rowB[r], x + w); }
      }
    }
    const hot = clamp(pull.wob * 2 - 1) * (phase === "pull" ? 1 : 0);
    for (let y = 0; y < rowA.length; y++) {
      if (rowA[y] === undefined) continue;
      const a = rowA[y], b = rowB[y], w = b - a, n = rowN[y];
      if (y > end && Math.abs((a + b) / 2 - low.x) < 11) continue;
      g.fillStyle = "#5e2d0e"; g.fillRect(a - .8, y, w + 1.6, 1);
      g.fillStyle = "#c8763a"; g.fillRect(a, y, w, 1);
      g.fillStyle = "#98501f"; g.fillRect(b - w * .32, y, w * .32, 1);
      g.fillStyle = hot > .1 ? "#ffcf8a" : "#eda766"; g.fillRect(a + w * .14, y, Math.max(1, w * .26), 1);
      if (Math.sin(n * 58) + Math.sin(n * 23.7) > .55) { g.fillStyle = "#fff0d2"; g.fillRect(a + w * .2, y, Math.max(1, w * .17), 1); }
    }
  }

  function drawFoam(cx, cy, half, h, t) {
    if (h < 1) return;
    const rows = Math.max(1, Math.round(h / 3)), all = [];
    for (let l = 0; l < rows; l++) {
      const q = l / rows, w = half * Math.sqrt(1 - q * q * .94), n = Math.max(1, Math.round(w / 1.8)), sway = Math.sin(t * 5 - l * .35) * l * .13;
      for (let i = 0; i < n; i++) all.push([cx + sway + (n === 1 ? 0 : lerp(-w + 1.5, w - 1.5, i / (n - 1))) + (hash(l * 9 + i) - .5) * 1.4, cy - l * 3 - 1, 2 + hash(l * 5 + i * 3) * 1.2]);
    }
    g.fillStyle = "#b9804a"; for (const [x, y, r] of all) dot(g, x, y + 1, r + .5);
    g.fillStyle = "#ffe6bf"; for (const [x, y, r] of all) dot(g, x, y, r);
    g.fillStyle = "#e8c08c"; all.forEach(([x, y], i) => { if (hash(i + 2) > .55) g.fillRect(Math.round(x + 1), Math.round(y + 1), 1, 1); });
    g.fillStyle = "#fffaf0"; all.forEach(([x, y, r], i) => { if (hash(i) > .3) g.fillRect(Math.round(x - r * .5), Math.round(y - r * .5), 1, 1); });
  }

  function drawMug(m, dy = 0) { g.drawImage(mugSprite(m.th), Math.round(m.x) - OX, Math.round(m.y + dy) - OY); }

  function drawServe(t, inFront) {
    const m = show.serve; if (!m || m.front !== inFront) return;
    if (m.th < .3 && !statue.foam) drawFoam(m.x, m.y + 1, CUP.hw - 1, show.foam, t);
    g.drawImage(mugSprite(m.th, statue.foam ? 2 : 1), Math.round(m.x) - OX, Math.round(m.y) - OY);
  }

  function drawGlass(t) {
    if (!show.glass) return;
    const x = Math.round(show.glassX), y = L.counter + 1, w = 7, h = 19;
    drawFoam(x, y - h + 3, w - 1, Math.max(2, show.foam), t);
    box(g, "#b96a30", x - w + 1, y - h + 3, w * 2 - 2, h - 5); box(g, "#e9a868", x - w + 2, y - h + 5, 2, h - 9); box(g, "#7d4218", x + w - 4, y - h + 3, 3, h - 5);
    box(g, "#e6eefb", x - w, y - h, 1, h); box(g, "#a9b6cf", x + w - 1, y - h, 1, h); box(g, "#e6eefb", x - w, y - 2, w * 2, 2);
    box(g, "#e6eefb", x - w - 4, y - 15, 4, 1); box(g, "#e6eefb", x - w - 4, y - 15, 1, 9); box(g, "#a9b6cf", x - w - 4, y - 6, 4, 1);
  }

  function drawLamp() {
    const x = L.lamp, cs = Math.cos(lampA), sn = Math.sin(lampA), bx = x - sn * 17, by = 11 + cs * 20;
    const o = Math.round(x - sn * 17);
    for (let j = 0; j < 14; j++) box(g, "#2a2620", x - sn * j * 1.3, 11 + j, 1, 1);
    for (const [col, a, b, w, h] of [["#1d5a3c", -2, 12, 5, 2], ["#2c7d55", -6, 14, 13, 2],
      ["#2c7d55", -9, 16, 19, 2], ["#4fae7e", -8, 16, 5, 1], ["#123c28", -10, 18, 21, 1],
      ["#ffd27a", -3, 19, 7, 3], ["#fff6d8", -2, 19, 5, 3], ["#ffd27a", -1, 22, 3, 1]])
      box(g, col, o + a, 11 + b, w, h);
    g.save(); g.globalCompositeOperation = "lighter";
    let q = g.createRadialGradient(bx, by, 0, bx, by, 30);
      q.addColorStop(0, "rgba(255,190,90,.42)"); q.addColorStop(1, "rgba(255,160,60,0)");
      g.fillStyle = q; g.fillRect(bx - 30, by - 30, 60, 60);
    q = g.createRadialGradient(bx, by, 10, bx - sn * 60, by + 60, H * .72);
      q.addColorStop(0, "rgba(255,176,84,.17)"); q.addColorStop(1, "rgba(255,150,60,0)");
      g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.restore();
  }

  function draw() {
    const t = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    if (shake > 0) g.translate(Math.round(rnd(-2, 2) * shake), Math.round(rnd(-2, 2) * shake));
    statue.jolt = shake > 0 ? rnd(-1.5, 1.5) * shake : 0;
    g.drawImage(back, 0, 0);
    const away = 1 - show.hands, duck = away * 70, { up, low } = mug;
    const hands = () => {
      if (away >= 1) return;
      const froth = (m) => { if (m.foam > 1.6 && Math.abs(m.th) < .5) drawFoam(m.x, m.y + duck + 1, MUG.hw - 1.5, m.foam, t); };
      const lower = () => { drawMug(low, duck); froth(low); };
      if (phase === "swap" || away > 0) { lower(); drawMug(up, duck); froth(up); }
      else { drawMug(up, duck); drawStream(); lower(); }
    };
    if (away > 0) hands();
    drawServe(t, false);
    g.drawImage(front, 0, 0);
    if (away === 0) hands();
    drawGlass(t);
    for (const s of steam) {
      g.fillStyle = `rgba(255,240,224,${Math.sin(s.t / 1.7 * Math.PI) * .085})`;
      const x = s.x + Math.sin(s.t * 2.4 + s.s) * (1 + s.t * 3);
      dot(g, x, s.y, 1.6 + s.t * 2.2); dot(g, x + 1, s.y - 1, 1 + s.t * 1.2);
    }
    drawStatue(t); drawBag(); drawServe(t, true); oyen.draw(g);
    for (const b of bits) {
      const foam = b.kind === "foam";
      if (b.r > 1.2) { g.fillStyle = foam ? "#d9a871" : "#6b3410"; dot(g, b.x, b.y + .7, b.r); }
      g.fillStyle = foam ? "#fff0d6" : "#cf7d3f"; dot(g, b.x, b.y, b.r); if (b.r > 1.5) { g.fillStyle = foam ? "#fff" : "#ffcf94"; g.fillRect(Math.round(b.x - 1), Math.round(b.y - 1), 1, 1); }
    }
    drawLamp();
  }

  /* ============================================================
     Running and input
     ============================================================ */
  let last = 0, acc = 0, raf = 0;
  function advance(sec) { acc += sec; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } }
  function frame(ms) {
    const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms;
    if (!paused) advance(dt);
    seatOyen(); oyen.step(dt, oyenSees());
    const bars = Math.ceil(clock / ROUND * blocks), low = clock < 6 && mode === "play"; // whole blocks only
    if (bars !== shownTime) { shownTime = bars; $("time").firstElementChild.style.width = bars * 10 + "px"; }
    $("time").toggleAttribute("data-low", low);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function press() {
    sound.start();
    if (paused) { paused = false; $("hint").hidden = true; $("hint").textContent = HINT; }
    held = true; lastPress++;
    if (mode === "start") {
      startRound(false);
      if (phase === "pull") { usedPress = lastPress; ticking = true; takeOver(); }
    }
  }
  function release() { held = false; if (sound.ac && sound.ac.state !== "running" && !document.hidden) sound.ac.resume(); }
  const HINT = $("hint").textContent;

  function pause() {
    held = false; finger = null;
    sound.pour(false);
    if (paused || mode !== "play" || !ticking) return;
    // drop the pull that was in progress, it costs nothing
    if (phase === "pull") { emitting = false; stream = []; restMugs(); go("ready"); }
    paused = true; $("hint").textContent = "Paused. Hold to carry on."; $("hint").hidden = false;
  }

  let finger = null;
  root.addEventListener("pointerdown", (e) => {
    if (e.button || finger !== null || e.target.closest("a, button") || $("end").contains(e.target)) return;
    finger = e.pointerId; press();
  }, on);
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => { if (e.pointerId === finger) { finger = null; release(); } }, on);
  // a press on the link or the mute button that ends somewhere else must not keep Space and Enter
  let pressed = null;
  for (const n of ["back", "mute"]) $(n).addEventListener("pointerdown", () => { pressed = $(n); }, on);
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { pressed?.blur(); pressed = null; }, on);
  root.addEventListener("contextmenu", (e) => { if (!e.target.closest("a")) e.preventDefault(); }, on);
  root.addEventListener("touchstart", (e) => { if (!e.target.closest("a, button")) e.preventDefault(); }, { ...on, passive: false });

  const isHold = (e) => e.code === "Space" || e.key === "Enter";
  const busy = () => [$("mute"), $("back")].includes(document.activeElement); // Space and Enter belong to that control
  let key = null;
  addEventListener("keydown", (e) => {
    if (e.key?.toLowerCase() === "m" && !e.repeat && !e.ctrlKey && !e.metaKey) return toggleMute();
    if (!isHold(e) || busy()) return;
    e.preventDefault();
    if (e.repeat || key || finger !== null) return;
    key = e.code;
    if (mode === "end") { if (armed) again(); return; }
    press();
  }, on);
  addEventListener("keyup", (e) => { if (isHold(e) && !busy()) e.preventDefault(); if (e.code === key) { key = null; release(); } }, on);

  function toggleMute() {
    sound.muted = !sound.muted; store.set("isyraf98:teh-tarik.mute", sound.muted ? "1" : "0"); showMute();
    if (sound.ac) sound.out.gain.setTargetAtTime(sound.muted ? 0 : .3, sound.ac.currentTime, .02);
  }
  function showMute() { $("mute").setAttribute("aria-pressed", sound.muted); }
  $("mute").addEventListener("click", (e) => { toggleMute(); if (e.detail) $("mute").blur(); }, on); // after a mouse click, Space goes back to the game
  $("again").addEventListener("click", again, on);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { pause(); key = null; sound.ac?.suspend(); } else if (sound.ac) sound.ac.resume();
  }, on);
  addEventListener("blur", () => { key = null; pause(); }, on);
  addEventListener("pointermove", (e) => { if (e.pointerId === finger && e.pointerType === "mouse" && !(e.buttons & 1)) { finger = null; release(); } }, on);
  addEventListener("resize", layout, on);

  /* ---------- go ---------- */
  resetProps(); hud(); showMute(); layout(); restMugs();
  say("Boss, teh tarik satu.", 4);
  later(function wait() {
    if (mode !== "start") return;
    say("Dah 2,000 tahun saya tunggu.", 3.5);
    later(() => mode === "start" && say("Boss, teh tarik satu.", 4), 6000);
    later(wait, 13000);
  }, 6000);
  document.fonts?.load(`16px ${FONT}`).then(() => { if (!gone.signal.aborted) layout(); });
  raf = requestAnimationFrame(frame);

  /* for the local test scripts only, never in the published site */
  if (process.env.NODE_ENV !== "production") window.__tehTarik = {
    get s() { return { mode, phase, clock, score, streak, spills, longest, armed, paused, held, ending,
      t: pull.t, D: pull.D, W: pull.W, wob: pull.wob, k: pull.k, best, W_: W, H_: H, P }; },
    get oyen() { return oyen.state; }, get layout() { return { ...L, W, H, P }; }, get mugs() { return [mug.up, mug.low].map((m) => ({ ...m })); },
    get hands() { return show.hands; }, get face() { return onStatue(NOSE, true); }, get audio() { return sound.ac?.state; },
    set(o) { if ("clock" in o) clock = o.clock; if ("score" in o) score = o.score; if ("spills" in o) spills = o.spills; hud(); },
    hold(v) { if (v) press(); else release(); }, advance, startRound, freeze(v) { paused = v; },
  };

  /* ---------- leaving: put the page back the way it was ---------- */
  return () => {
    gone.abort(); cancelAnimationFrame(raf);
    for (const id of timers) clearTimeout(id);
    marble.onload = null;
    sound.ac?.close().catch(() => {});
    for (const p of stage.querySelectorAll("[data-pop]")) p.remove();
    hideBubble(); $("bubble").textContent = ""; $("feet").replaceChildren();
    $("hint").textContent = HINT; $("hint").hidden = false; $("end").hidden = true;
    if (process.env.NODE_ENV !== "production") delete window.__tehTarik;
  };
}
