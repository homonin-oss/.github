// Plates for the homonin-oss profile, drawn in the language of the Homonin
// posters: Vesalius and Cajal engravings in a 1-bit Bayer dither, Latin ring
// text, Cormorant italic headlines, mono margin labels, ECG in the margins.
// Each plate returns { frames: Frame[], delays: ms[], preview }.

const DISPLAY = '"Cormorant Garamond"';
const UI = 'Jost';
const MONO = '"JetBrains Mono"';
const M = (p) => 'http://plates.local/media/' + p;
const TAU = Math.PI * 2;

async function loadFonts() {
  const faces = [
    ['Cormorant Garamond', 'CormorantGaramond-500-italic', 'italic', 500],
    ['Cormorant Garamond', 'CormorantGaramond-500-normal', 'normal', 500],
    ['Jost', 'Jost-400-normal', 'normal', 400],
    ['JetBrains Mono', 'JetBrainsMono', 'normal', 400],
  ];
  for (const [fam, file, style, weight] of faces) {
    const ff = new FontFace(fam, `url(http://plates.local/fonts/${file}.woff2)`, { style, weight: String(weight) });
    document.fonts.add(await ff.load());
  }
}

// Poster frame: double rule, orange registration marks, mono header and footer.
function chrome(f, { left = '', mid = '', right = '', foot = [] } = {}) {
  box(f, 12, 12, f.w - 25, f.h - 25, C.LINE);
  box(f, 18, 18, f.w - 37, f.h - 37, C.FAINT);
  for (const [x, y] of [[18, 18], [f.w - 19, 18], [18, f.h - 19], [f.w - 19, f.h - 19]]) regmark(f, x, y, 7, C.ACC);
  const mono = `11px ${MONO}`;
  if (left) text(f, left, 40, 40, mono, C.MUT, { track: 2.5 });
  if (mid) text(f, mid, f.w / 2, 40, mono, C.MUT, { track: 2.5, align: 'center' });
  if (right) text(f, right, f.w - 40, 40, mono, C.MUT, { track: 2.5, align: 'right' });
  line(f, 40, 50, f.w - 40, 50, C.LINE);
  if (foot.length) {
    const y = f.h - 52, cw = (f.w - 80) / foot.length;
    line(f, 40, y, f.w - 40, y, C.LINE);
    foot.forEach((s, i) => {
      if (i) line(f, 40 + i * cw, y, 40 + i * cw, f.h - 32, C.LINE);
      text(f, s, 40 + i * cw + 10, y + 15, `10px ${MONO}`, C.FAINT, { track: 2 });
    });
  }
}

// A dithered engraving (dark ink on paper, so inverted) with the radial bloom.
async function engraving(src, w, h, { crop = null, bloom = 0.6, s = 2, gamma = 1.1 } = {}) {
  const img = await loadImg(M(src));
  const lw = Math.round(w / s), lh = Math.round(h / s);
  const L = autocontrast(lumField(img, lw, lh, { invert: true, crop }), 0.01);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const dx = (x / lw - 0.5) * 2, dy = (y / lh - 0.5) * 2, r = Math.sqrt(dx * dx + dy * dy);
    L[y * lw + x] = Math.pow(L[y * lw + x], gamma) * Math.max(0, Math.min(1, (1 - r) / (1 - bloom)));
  }
  return { L, lw, lh, s };
}
function drawEngraving(f, E, ox, oy, { band = null } = {}) {
  // band: [y0, y1] in frame pixels where ink turns orange (the read line)
  for (let y = 0; y < E.lh; y++) for (let x = 0; x < E.lw; x++) {
    if (!(E.L[y * E.lw + x] > bayer(x, y))) continue;
    const Y = oy + y * E.s;
    const c = band && Y >= band[0] && Y < band[1] ? C.ACC : C.INK;
    f.rect(ox + x * E.s, Y, E.s, E.s, c);
  }
}

// Text set on a circle, reading clockwise, starting at angle a0.
function ringText(f, str, cx, cy, r, a0, font, c, { track = 0, arc = 0 } = {}) {
  const probe = canvas(8, 8).getContext('2d'); probe.font = font;
  if (arc) { const w0 = [...str].reduce((a, ch) => a + probe.measureText(ch).width, 0); track = (arc * r - w0) / [...str].length; }
  const size = Math.ceil(r * 2 + 80), cv = canvas(size, size), g = cv.getContext('2d');
  g.font = font; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let a = a0;
  for (const ch of str) {
    const w = probe.measureText(ch).width + track, da = w / r;
    g.save(); g.translate(size / 2, size / 2); g.rotate(a + da / 2 + Math.PI / 2);
    g.fillText(ch, 0, -r); g.restore();
    a += da;
  }
  f.stamp(cv, c, Math.round(cx - size / 2), Math.round(cy - size / 2), 120);
  return a - a0;
}

// ECG: one beat as a function of phase u in [0, 1).
function ecg(u) {
  const g = (m, s, a) => a * Math.exp(-((u - m) ** 2) / (2 * s * s));
  return g(0.18, 0.025, 0.12) - g(0.36, 0.008, 0.12) + g(0.4, 0.012, 1) - g(0.44, 0.01, 0.28) + g(0.66, 0.045, 0.26);
}
function ecgTrace(f, x0, x1, yc, amp, period, shift, c, { head = true } = {}) {
  let prev = null;
  for (let x = x0; x <= x1; x++) {
    const u = (((x - x0 + shift) / period) % 1 + 1) % 1;
    const y = Math.round(yc - ecg(u) * amp);
    if (prev) line(f, prev[0], prev[1], x, y, c);
    prev = [x, y];
  }
  if (head) disc(f, prev[0], prev[1], 2, C.ACC);
}

// ---------------------------------------------------------------------------
// Shared helpers for the data plates.
const loadScript = (url) => new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = url; s.onload = res; s.onerror = () => rej(new Error('load ' + url)); document.head.appendChild(s);
});
const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const mulberry = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const u8b = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const HEX = { l2: '#3a332d', t: '#e8e2d9', d: '#8f877c', a: '#f97f3a' };

// Snap a smooth canvas to the house palette, one index per pixel.
function quantize(cv) {
  const W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data, f = new Frame(W, H), cache = new Map();
  for (let i = 0; i < W * H; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], key = (r << 16) | (g << 8) | b;
    let c = cache.get(key);
    if (c === undefined) {
      let best = 1e9; c = 0;
      for (let p = 0; p < 8; p++) { const P = PALETTE[p], e = 0.3 * (r - P[0]) ** 2 + 0.59 * (g - P[1]) ** 2 + 0.11 * (b - P[2]) ** 2; if (e < best) { best = e; c = p; } }
      cache.set(key, c);
    }
    f.px[i] = c;
  }
  return f;
}

// The Z-Anatomy body as a dither of vertex density; one system in orange.
let AF = null;
async function anatomyData() {
  if (AF) return AF;
  await loadScript('http://plates.local/ui/anatomy/figdata.js');
  const G = window.AFIG, grids = {};
  AF = { G, M: G.meta, grid: (v, s) => grids[v + s] || (grids[v + s] = u8b(G[v][s])) };
  return AF;
}
function bodyFrame(f, A, cx, oy, h, cell, hot, { clip = null, keep = 1 } = {}) {
  const { M, grid } = A, mpx = (M.Y1 - M.Y0) / h, wM = M.X1 - M.X0, half = Math.ceil(wM / 2 / mpx);
  for (let py = 0, j = 0; py < h; py += cell, j++) for (let px = -half, i = 0; px < half; px += cell, i++) {
    const X = cx + px, Y = oy + py; if (clip && !clip(X, Y)) continue;
    const gx = Math.floor((px * mpx + wM / 2) / wM * M.GW), gy = Math.floor(py / h * M.GH); if (gx < 0 || gx >= M.GW || gy >= M.GH) continue;
    let v = 0, hv = 0;
    for (const s of M.sys) { const q = grid('grid', s)[gy * M.GW + gx] / 255; if (s === hot) hv = q; else v = Math.max(v, q); }
    const th = bayer(i, j);
    if (hv * 1.3 > th && hv >= v * 0.8) f.rect(X, Y, cell, cell, C.ACC);
    else if (Math.max(v, hv) * 1.25 * keep > th) f.rect(X, Y, cell, cell, C.INK);
  }
}

const PLATES = {};

// ---------------------------------------------------------------------------
// I. TABULA CORPORIS: every finding, placed on one body. Six sources orbit
// the figure; each in turn sends a finding inward, which lands with a ripple
// and holds as a registration mark. The heart answers the ECG beside it.
PLATES['homonin-corpus'] = async () => {
  const W = 1280, H = 640, N = 144;
  const E = await engraving('dither/vesalius_muscle2.jpg', 250, 430, { crop: [60, 60, 900, 1520], bloom: 0.72, s: 1, gamma: 1.25 });
  const cx = 905, cy = 320, ox = cx - 125, oy = cy - 218;
  const SRC = ['SCAN', 'SIGNAL', 'SLIDE', 'PAPER', 'NOTE', 'GENOME'];
  const base = new Frame(W, H);
  chrome(base, { left: 'HOMONIN', mid: 'TABULA CORPORIS', right: 'IRVINE, CALIFORNIA' });
  const fy = H - 52, cw = (W - 80) / 6;
  line(base, 40, fy, W - 40, fy, C.LINE);
  for (let k = 1; k < 6; k++) line(base, 40 + k * cw, fy, 40 + k * cw, H - 32, C.LINE);
  text(base, 'MEDICAL INTELLIGENCE, ENGINEERED', 64, 152, `12px ${MONO}`, C.ACC, { track: 3 });
  text(base, 'Every finding,', 60, 244, `italic 500 80px ${DISPLAY}`, C.INK);
  text(base, 'placed on', 60, 322, `italic 500 80px ${DISPLAY}`, C.INK);
  text(base, 'one body.', 60, 400, `italic 500 80px ${DISPLAY}`, C.ACC);
  text(base, 'A workbench for medicine built around one body.', 64, 452, `19px ${UI}`, C.DIM);
  circle(base, cx, cy, 196, C.LINE);
  circle(base, cx, cy, 226, C.LINE, { dash: 2, gap: 4 });
  for (let k = 0; k < 72; k++) { const a = k / 72 * TAU, r0 = k % 6 ? 252 : 247; line(base, cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), cx + 257 * Math.cos(a), cy + 257 * Math.sin(a), C.FAINT); }
  const LAND = [[cx - 6, cy - 172], [cx - 24, cy - 88], [cx + 42, cy - 118], [cx - 8, cy - 26], [cx - 62, cy + 34], [cx + 18, cy + 100]];
  const HEART = [cx + 8, cy - 100];
  const RING = 'CORPVS · SIGNVM · MACHINA · ';
  const frames = [], delays = [];
  for (let i = 0; i < N; i++) {
    const t = i / N, f = base.clone();
    // ECG: eight beats per loop; the head's phase drives the heart
    const per = 130, shift = i * per * 8 / N;
    ecgTrace(f, 64, 470, 524, 38, per, shift, C.MUT);
    const uh = (((470 - 64 + shift) / per) % 1 + 1) % 1, beat = uh > 0.38 && uh < 0.52 ? 1 - Math.abs(uh - 0.42) / 0.1 : 0;
    // glows: [x, y, r] where ink turns orange
    const glows = [];
    if (beat > 0) glows.push([HEART[0], HEART[1], 6 + 12 * beat]);
    const fired = [];
    for (let k = 0; k < 6; k++) {
      const ph = ((t - k / 6) % 1 + 1) % 1, [lx, ly] = LAND[k];
      if (ph >= 0.08 && ph < 0.2) glows.push([lx, ly, 22 * Math.sin((ph - 0.08) / 0.12 * Math.PI)]);
      fired.push(ph);
    }
    const scanY = oy + 10 + t * 410;
    for (let y = 0; y < E.lh; y++) for (let x = 0; x < E.lw; x++) {
      if (!(E.L[y * E.lw + x] > bayer(x, y))) continue;
      const X = ox + x, Y = oy + y;
      let c = Y >= scanY && Y < scanY + 5 ? C.ACC : C.INK;
      for (const [gx, gy, gr] of glows) if ((X - gx) ** 2 + (Y - gy) ** 2 < gr * gr) { c = C.ACC; break; }
      f.set(X, Y, c);
    }
    line(f, ox + 10, Math.round(scanY + 2), ox + 240, Math.round(scanY + 2), C.ACC, { dash: 1, gap: 3 });
    const rep = TAU / 3, a0 = -Math.PI / 2 + t * rep;
    for (let k = 0; k < 3; k++) ringText(f, RING, cx, cy, 211, a0 + k * rep, `500 12px ${MONO}`, C.MUT, { arc: rep });
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + k / 6 * TAU - t * TAU / 6, sx = cx + 240 * Math.cos(a), sy = cy + 240 * Math.sin(a);
      const ph = fired[k], [lx, ly] = LAND[k], live = ph < 0.62;
      f.rect(Math.round(sx) - 5, Math.round(sy) - 5, 11, 11, C.BG);
      box(f, Math.round(sx) - 4, Math.round(sy) - 4, 8, 8, live ? C.ACC : C.MUT);
      if (ph < 0.08) {
        const e = ease(ph / 0.08), px = sx + (lx - sx) * e, py = sy + (ly - sy) * e;
        line(f, sx, sy, px, py, C.ACC, { dash: 1, gap: 4 });
        disc(f, Math.round(px), Math.round(py), 3, C.ACC);
      } else if (ph < 0.62) {
        if (ph < 0.2) circle(f, lx, ly, Math.round(4 + (ph - 0.08) / 0.12 * 28), C.ACC, { dash: 2, gap: 3 });
        // hold, then dissolve through the Bayer matrix
        const keep = ph < 0.5 ? 1 : 1 - (ph - 0.5) / 0.12;
        const g = new Frame(f.w, f.h);
        regmark(g, lx, ly, 9, C.ACC); line(g, lx + 9, ly, lx + 34, ly, C.ACC);
        g.rect(lx + 35, ly - 8, SRC[k].length * 8 + 8, 16, C.AINK);
        text(g, SRC[k], lx + 39, ly + 4, `10px ${MONO}`, C.ACC, { track: 2 });
        for (let y = ly - 12; y < ly + 12; y++) for (let x = lx - 12; x < lx + 45 + SRC[k].length * 8; x++) {
          const c = g.get(x, y); if (!c || keep <= bayer(x, y)) continue;
          f.set(x, y, c === C.AINK ? C.BG : c);
        }
      }
      // the source's footer cell lights while its finding is live
      text(f, SRC[k], 40 + k * cw + 10, fy + 15, `10px ${MONO}`, live ? C.ACC : C.FAINT, { track: 2 });
    }
    frames.push(f); delays.push(50);
  }
  return { frames, delays, preview: 10 };
};

// ---------------------------------------------------------------------------
// II. MEMBRA DISIECTA: the problem in one plate. Ten kinds of record sit
// apart, each alive in its own box; then threads carry them to one body,
// the line of type closes up, and they drift apart again.
PLATES['homonin-problem'] = async () => {
  const W = 1280, H = 560, N = 160;
  const A = await anatomyData();
  const base = new Frame(W, H);
  chrome(base, { left: 'HOMONIN', mid: 'MEMBRA DISIECTA', right: 'THE PROBLEM' });
  text(base, 'WHERE MEDICINE KEEPS WHAT IT KNOWS', 64, 112, `12px ${MONO}`, C.ACC, { track: 3 });
  text(base, 'Medicine knows', 60, 186, `italic 500 66px ${DISPLAY}`, C.INK);
  text(base, 'a great deal.', 60, 248, `italic 500 66px ${DISPLAY}`, C.INK);
  text(base, 'Scans, signals, slides, papers and notes live apart.', 64, 352, `17px ${UI}`, C.DIM);
  text(base, 'Homonin gives every one of them a place on one body.', 64, 376, `17px ${UI}`, C.DIM);
  // what a clinician is expected to master, as their own marks, cancelled, then homonin typed out
  const TOOLS = ['epic', 'cerner', 'meditech', 'athena', 'ecw', 'allscripts', 'pacs', 'uptodate', 'lexicomp',
    'micromedex', 'dynamed', 'pubmed', 'dragon', 'pyxis', 'mdcalc', 'visualdx', 'doximity', 'openevidence'];
  line(base, 64, 398, 604, 398, C.LINE);
  const BS = 32, IS = 24, PER = 9, STEP = (604 - 64 - BS) / (PER - 1), RY = [410, 452];
  const marks = await Promise.all(TOOLS.map(async (n, k) => {
    const img = new Image(); img.src = `http://plates.local/icons/${n}.png`; await img.decode();
    const cv = canvas(IS, IS), cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, IS, IS);
    const d = cx.getImageData(0, 0, IS, IS).data, L = new Float32Array(IS * IS);
    for (let q = 0; q < IS * IS; q++) { const al = d[q * 4 + 3] / 255; L[q] = al * (0.3 * d[q * 4] + 0.59 * d[q * 4 + 1] + 0.11 * d[q * 4 + 2]) / 255 + (1 - al) * 1; }
    // light ground: ink is what is dark; dark ground: ink is what is light
    const inv = L[0] + L[IS - 1] + L[IS * (IS - 1)] > 1.5;
    let lo = 1, hi = 0; for (const v of L) { const u = inv ? 1 - v : v; lo = Math.min(lo, u); hi = Math.max(hi, u); }
    const v = Float32Array.from(L, (x) => ((inv ? 1 - x : x) - lo) / Math.max(0.01, hi - lo));
    return { v, x: Math.round(64 + (k % PER) * STEP), y: RY[Math.floor(k / PER)] };
  }));
  const drawMarks = (f, dim) => marks.forEach(({ v, x, y }) => {
    box(f, x, y, BS, BS, dim ? C.FAINT : C.LINE);
    const o = (BS - IS) / 2;
    for (let yy = 0; yy < IS; yy++) for (let xx = 0; xx < IS; xx++) if (v[yy * IS + xx] > 0.15 + 0.8 * bayer(xx, yy)) f.set(x + o + xx, y + o + yy, dim ? C.FAINT : C.DIM);
  });
  const WORD = 'homonin', WF = `400 46px ${UI}`, wp = canvas(8, 8).getContext('2d'); wp.font = WF;
  // the body, centre right
  const bx = 990, btop = 92, bh = 400;
  const BOX = [
    ['CT AND MRI', 722, 92, [990, 130]], ['EEG', 722, 196, [990, 112]], ['ECG', 722, 300, [1002, 182]], ['WHOLE SLIDE', 722, 404, [962, 232]], ['PAPERS', 830, 470, [972, 300]],
    ['SINGLE CELL', 1150, 92, [1014, 248]], ['FLOW', 1150, 196, [996, 200]], ['GENOMICS', 1150, 300, [985, 268]], ['PROTEIN', 1150, 404, [1030, 220]], ['NOTES', 1040, 470, [960, 400]],
  ];
  const BW = 104, BH = 58;
  const rnd = mulberry(5), noise = Array.from({ length: 400 }, () => rnd());
  const frames = [], delays = [];
  const SYS = ['cardiovascular', 'nervous', 'visceral', 'lymphoid', 'skeletal'];
  for (let i = 0; i < N; i++) {
    const t = i / N, f = base.clone();
    // 0 to .3 apart; .3 to .5 threads draw; .5 to .82 held; .82 to 1 let go
    const join = t < 0.3 ? 0 : t < 0.5 ? ease((t - 0.3) / 0.2) : t < 0.82 ? 1 : 1 - ease((t - 0.82) / 0.18);
    // second line of type: letters scattered apart, closing up when joined
    const L2 = 'None of it meets.', font2 = `italic 500 66px ${DISPLAY}`;
    const L3 = 'Until now.';
    const probe = canvas(8, 8).getContext('2d'); probe.font = font2;
    let xx = 60;
    [...(join > 0.98 ? L3 : L2)].forEach((ch, k) => {
      const spread = 1 - join, dx = (noise[k] - 0.5) * 30 * spread, dy = (noise[k + 40] - 0.5) * 26 * spread;
      if (ch !== ' ') text(f, ch, xx + dx + k * 4 * spread, 310 + dy, font2, join > 0.98 ? C.ACC : C.INK);
      xx += probe.measureText(ch).width;
    });
    // the marks, then one clean line through each row, then homonin typed out with the landing caret
    const strike = t < 0.3 ? 0 : t < 0.44 ? ease((t - 0.3) / 0.14) : 1;
    const out = t < 0.82 ? 1 : 1 - ease((t - 0.82) / 0.16);
    drawMarks(f, strike >= 1 && out > 0.5);
    const x0 = 56, x1 = 64 + 8 * STEP + BS + 8, len = x1 - x0;
    RY.forEach((ry, r) => {
      const d = Math.max(0, Math.min(1, strike * 2 - r)) * len, y = ry + BS / 2;
      for (let x = x0; x < x0 + d; x++) for (const yy of [y, y + 1]) if (out > bayer(x, yy)) f.set(x, yy, C.ACC);
    });
    const typed = t < 0.47 ? 0 : Math.min(WORD.length, Math.floor((t - 0.47) / 0.15 * (WORD.length + 1)));
    if (typed > 0 || (t > 0.44 && t < 0.82)) {
      const s = WORD.slice(0, typed), wx = 62, wy = 530;
      if (s) {
        if (out >= 1) text(f, s, wx, wy, WF, C.ACC, { track: -1.6 });
        else { const g = new Frame(W, H); text(g, s, wx, wy, WF, C.ACC, { track: -1.6 }); for (let y = 490; y < 541; y++) for (let x = 56; x < 420; x++) { const c = g.px[y * W + x]; if (c && out > bayer(x, y)) f.px[y * W + x] = c; } }
      }
      const cx = wx + wp.measureText(s).width - 1.6 * s.length + 4, blink = typed >= WORD.length ? Math.floor(i / 7) % 2 === 0 : true;
      if (blink && t < 0.82) f.rect(Math.round(cx), wy - 31, 15, 33, C.ACC);
    }
    // body: hot system turns once per loop through five systems
    const hot = SYS[Math.floor(t * SYS.length) % SYS.length];
    bodyFrame(f, A, bx, btop, bh, 2, join > 0.3 ? hot : '', { keep: 0.55 + 0.45 * join });
    // the ten records, each alive in its own way
    BOX.forEach(([name, X, Y, [tx, ty]], k) => {
      const wob = Math.sin(TAU * (t * 2) + k) * 2 * (1 - join), x0 = Math.round(X + wob), y0 = Math.round(Y);
      f.rect(x0, y0, BW, BH, C.BG);
      box(f, x0, y0, BW, BH, join > 0.5 ? C.MUT : C.LINE);
      text(f, name, x0 + 8, y0 + 14, `9px ${MONO}`, join > 0.5 ? C.ACC : C.MUT, { track: 1.5 });
      const gx = x0 + 8, gy = y0 + 22, gw = BW - 16, gh = 28, ph = t * TAU * 2;
      if (name === 'ECG') ecgTrace(f, gx, gx + gw, gy + 20, 16, 46, i * 46 * 4 / N, C.INK);
      else if (name === 'EEG') for (let c = 0; c < 3; c++) { let p = null; for (let u = 0; u <= gw; u += 2) { const y = gy + 5 + c * 9 + Math.sin(u * 0.31 + ph * (c + 1) + c) * 2 + Math.sin(u * 0.83 - ph * 2) * 1.2; if (p) line(f, p[0], p[1], gx + u, y, C.INK); p = [gx + u, Math.round(y)]; } }
      else if (name === 'CT AND MRI') { const r = 12; for (let y = -r; y <= r; y += 2) for (let x = -r * 1.4; x <= r * 1.4; x += 2) { const q = (x / 1.4) ** 2 + y * y; if (q > r * r) continue; const v = 0.4 + 0.5 * Math.sin(Math.sqrt(q) * 0.7 - ph * 2); if (v > bayer(x / 2 | 0, y / 2 | 0)) f.set(gx + gw / 2 + x, gy + 14 + y, C.INK); } line(f, gx + 8, gy + 14 + Math.round(Math.sin(ph) * 12), gx + gw - 8, gy + 14 + Math.round(Math.sin(ph) * 12), C.ACC, { dash: 1, gap: 2 }); }
      else if (name === 'FLOW' || name === 'SINGLE CELL') { const r2 = mulberry(k + 9); for (let q = 0; q < 90; q++) { const a = r2() * TAU, rr = Math.sqrt(r2()) * (name === 'FLOW' ? 11 : 6), cxq = name === 'FLOW' ? gw / 2 : (q % 3) * 28 + 18, tw = Math.sin(ph + q) > 0.6; f.set(gx + cxq + rr * Math.cos(a) * 1.6, gy + 14 + rr * Math.sin(a), tw ? C.ACC : C.INK); } }
      else if (name === 'GENOMICS') { const s = 'ATCGGATCCTAGGCTA'; const off = Math.floor(t * 16 * 2) % 16; text(f, (s + s).slice(off, off + 11), gx, gy + 12, `10px ${MONO}`, C.INK, { track: 0.5 }); text(f, (s + s).slice(16 - off, 27 - off).split('').reverse().join(''), gx, gy + 26, `10px ${MONO}`, C.MUT, { track: 0.5 }); }
      else if (name === 'PROTEIN') { let p = null; for (let u = 0; u <= gw; u += 1) { const y = gy + 14 + Math.sin(u * 0.25 + ph) * 9 * Math.cos(u * 0.05); if (p) line(f, p[0], p[1], gx + u, y, u % 12 < 6 ? C.INK : C.MUT); p = [gx + u, Math.round(y)]; } }
      else if (name === 'WHOLE SLIDE') { for (let y = 0; y < gh; y += 2) for (let x = 0; x < gw; x += 2) { const v = 0.5 + 0.5 * Math.sin(x * 0.4 + Math.sin(y * 0.3) * 2) * Math.sin(y * 0.35 + ph * 0.5); if (v * 0.8 > bayer(x / 2 | 0, y / 2 | 0)) f.set(gx + x, gy + y, (x + y + i) % 37 === 0 ? C.ACC : C.INK); } }
      else { for (let r = 0; r < 4; r++) { const len = gw * (0.5 + 0.5 * noise[k * 7 + r]) * (r === 3 ? 0.5 : 1); line(f, gx, gy + 3 + r * 7, gx + len, gy + 3 + r * 7, C.MUT); } const cl = Math.floor(t * 8 * 3) % 4; line(f, gx, gy + 3 + cl * 7, gx + 18, gy + 3 + cl * 7, C.INK); }
      // thread to the body
      const ax = X < bx ? x0 + BW : x0, ay = y0 + BH / 2, ex = ax + (tx - ax) * join, ey = ay + (ty - ay) * join;
      if (join > 0.02) {
        line(f, ax, ay, ex, ey, C.ACC, { dash: 1, gap: 3 });
        if (join > 0.98) regmark(f, tx, ty, 5, C.ACC); else disc(f, Math.round(ex), Math.round(ey), 2, C.ACC);
      } else {
        // apart: a short dead stub that reaches for nothing
        const sx = X < bx ? x0 + BW : x0, dir = X < bx ? 1 : -1;
        line(f, sx, ay, sx + dir * 14, ay, C.FAINT);
      }
    });
    frames.push(f); delays.push(50);
  }
  return { frames, delays, preview: 118 };
};

// ---------------------------------------------------------------------------
// III. ANATOMY: the body inside its systems inside FMA, alive. Each system in
// turn runs orange through body and ring, the rings breathe, the dust
// flickers and a read line sweeps the FMA ticks. No labels.
PLATES['homonin-anatomy'] = async () => {
  const A = await anatomyData(), G = A.G, M = A.M;
  const SZ = 640, k = SZ / 2 / 266, N = 96, R0 = 140;
  const LIST = ['joints', 'lymphoid', 'visceral', 'nervous', 'muscular', 'skeletal', 'cardiovascular'];
  const ORDER = ['cardiovascular', 'nervous', 'skeletal', 'visceral', 'muscular', 'lymphoid', 'joints'];
  const cv = canvas(SZ, SZ), x = cv.getContext('2d');
  const fmaTicks = []; { const gs = G.fma, n = gs.reduce((a, g) => a + g[1].length, 0), gap = 0.012, per = (TAU - gap * gs.length) / n; let a = -Math.PI / 2 + gap / 2; for (const [, bits] of gs) { for (let q = 0; q < bits.length; q++) fmaTicks.push([a + q * per, bits[q] === '1']); a += bits.length * per + gap; } }
  const r = mulberry(11), dust = G.cent.map(([X, Y, Z, s, kk], q) => { const tt = (M.Y1 - Y) / (M.Y1 - M.Y0), side = X >= 0 ? 1 : -1, a = -Math.PI / 2 + side * (tt * Math.PI + (r() - 0.5) * 0.01), rr = 202 + (Z + 0.25) / 0.55 * 20 + (r() - 0.5) * 3; return [a, rr, M.sys[s], kk, q]; }).filter((d) => d[1] >= 202 && d[1] <= 222);
  const frames = [], delays = [];
  for (let i = 0; i < N; i++) {
    const t = i / N, hot = ORDER[Math.floor(t * ORDER.length) % ORDER.length], ar = -Math.PI / 2 + t * TAU;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, SZ, SZ);
    const f0 = quantize(cv);
    // body (frame space, crisp)
    const c0 = SZ / 2;
    bodyFrame(f0, A, c0, c0 + (-R0 + 8) * k, (2 * R0 - 16) * k, 2, hot, { clip: (X, Y) => (X - c0) ** 2 + (Y - c0) ** 2 < ((R0 - 2) * k) ** 2 });
    // vector layers on a canvas, then merged over the body
    x.setTransform(k, 0, 0, k, c0, c0); x.fillStyle = '#000'; x.fillRect(-300, -300, 600, 600);
    x.strokeStyle = HEX.l2; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, R0 + 0.5, 0, TAU); x.stroke();
    const step = (192 - (R0 + 14)) / (LIST.length - 1);
    LIST.forEach((s, c) => {
      const h = G.hist[s], mx = Math.max(...h), rr0 = R0 + 14 + c * step, on = s === hot;
      const amp = step * 1.9 * (1 + 0.3 * Math.sin(TAU * t * 3 + c * 0.9));
      x.strokeStyle = on ? HEX.a : HEX.t; x.globalAlpha = on ? 1 : 0.6; x.lineWidth = on ? 1.1 : 0.6;
      for (const side of [1, -1]) {
        x.beginPath();
        for (let q = 0; q < h.length; q++) {
          const a = -Math.PI / 2 + side * (q + 0.5) / h.length * Math.PI;
          const rr = rr0 + Math.pow(h[q] / mx, 0.6) * amp - amp * 0.35 + Math.sin(q / h.length * TAU * 3 - TAU * t * 4 + c) * 0.9;
          const X = Math.cos(a) * rr, Y = Math.sin(a) * rr; q ? x.lineTo(X, Y) : x.moveTo(X, Y);
        }
        x.stroke();
      }
    });
    x.globalAlpha = 1;
    for (const [a, rr, s, kk, q] of dust) {
      const tw = 0.5 + 0.5 * Math.sin(TAU * t * 3 + q * 1.7), on = s === hot;
      x.fillStyle = on ? HEX.a : HEX.t; x.globalAlpha = Math.min(1, (0.3 + kk / 20) * (0.35 + 0.9 * tw)); const z = 0.8 + kk / 24;
      x.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, z, z);
    }
    x.globalAlpha = 1;
    for (const [a, on] of fmaTicks) {
      let d = Math.abs(((a - ar) % TAU + TAU) % TAU); d = Math.min(d, TAU - d);
      const boost = Math.max(0, 1 - d / 0.4), len = (on ? 11 : 5) * (1 + 1.1 * boost);
      x.strokeStyle = on ? HEX.a : boost > 0.25 ? HEX.d : HEX.l2; x.lineWidth = on ? 0.8 : 0.5;
      x.beginPath(); x.moveTo(Math.cos(a) * 228, Math.sin(a) * 228); x.lineTo(Math.cos(a) * (228 + len), Math.sin(a) * (228 + len)); x.stroke();
    }
    x.strokeStyle = HEX.a; x.lineWidth = 1; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(Math.cos(ar) * (R0 + 4), Math.sin(ar) * (R0 + 4)); x.lineTo(Math.cos(ar) * 246, Math.sin(ar) * 246); x.stroke(); x.setLineDash([]);
    x.fillStyle = HEX.a; x.beginPath(); x.arc(Math.cos(ar) * 248, Math.sin(ar) * 248, 2.2, 0, TAU); x.fill();
    const f1 = quantize(cv);
    for (let p = 0; p < f1.px.length; p++) if (f1.px[p] && !(f0.px[p] && ((p % SZ - c0) ** 2 + ((p / SZ | 0) - c0) ** 2 < ((R0 - 2) * k) ** 2))) f0.px[p] = f1.px[p];
    frames.push(f0); delays.push(75);
  }
  return { frames, delays, preview: 4 };
};

// ---------------------------------------------------------------------------
// IV. FORMATS: four real samples on one radial specimen, alive. The MNI slice
// is read by a passing band, the EEG channels run, ECG lead II is swept like
// a monitor, the flow events flicker and the tick ring turns. No labels.
PLATES['homonin-formats'] = async () => {
  await loadScript('http://plates.local/ui/formats/figdata.js');
  const G = window.FIG, SZ = 640, k = SZ / 2 / 266, N = 60, c0 = SZ / 2;
  const R0 = 104, Re0 = 116, Re1 = 184, Recg = 198, Rd0 = 208, Rd1 = 236, Rt = 244;
  const sl = G.mni.ax, su = u8b(sl.b), sk = (2 * R0 - 6) / Math.max(sl.w, sl.h);
  const e = G.eeg, eeg = e.x.map((sig) => { const m = sig.reduce((a, b) => a + b, 0) / sig.length, sd = Math.sqrt(sig.reduce((a, b) => a + (b - m) ** 2, 0) / sig.length) || 1; return sig.map((v) => Math.max(-1.6, Math.min(1.6, (v - m) / sd))); });
  const P = G.ptb, ecgS = P.x[P.lead.indexOf('II')], em = [...ecgS].sort((a, b) => a - b)[ecgS.length >> 1];
  const Q = G.fcs, nb = 100, rr7 = mulberry(7); let mx = 0; for (const g of Q.h1) mx = Math.max(mx, g);
  const flow = [];
  for (let j = 0; j < nb; j++) for (let q = 0; q < nb; q++) { const g = Q.h1[j * nb + q]; if (!g) continue; const cnt = Math.ceil(Math.log(1 + g) / Math.log(1 + mx) * 4); for (let z = 0; z < cnt; z++) { const a = (q + rr7()) / nb * TAU - Math.PI / 2, rr = Rd0 + (j + rr7()) / nb * (Rd1 - Rd0) * 2.2; if (rr > Rd1) continue; flow.push([a, rr, g / mx > 0.35, 0.35 + 0.6 * Math.log(1 + g) / Math.log(1 + mx)]); } }
  const cv = canvas(SZ, SZ), x = cv.getContext('2d');
  const frames = [], delays = [];
  for (let i = 0; i < N; i++) {
    const t = i / N, ar = -Math.PI / 2 + t * TAU;
    const f0 = new Frame(SZ, SZ);
    // MNI slice, crisp, with a reading band
    const band = -R0 + ((t * 2) % 1) * 2 * R0;
    for (let py = -R0, jj = 0; py < R0; py += 1.5, jj++) for (let px = -R0, ii = 0; px < R0; px += 1.5, ii++) {
      if (px * px + py * py > (R0 - 3) ** 2) continue;
      const a = Math.floor(px / sk + sl.w / 2), b = Math.floor(py / sk + sl.h / 2); if (a < 0 || b < 0 || a >= sl.w || b >= sl.h) continue;
      const v = su[b * sl.w + a] / 255; if (!(v * 1.15 > bayer(ii, jj))) continue;
      const inBand = Math.abs(py - band) < 5;
      f0.rect(Math.round(c0 + px * k), Math.round(c0 + py * k), 2, 2, inBand ? C.ACC : C.INK);
    }
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, SZ, SZ);
    x.setTransform(k, 0, 0, k, c0, c0);
    x.strokeStyle = HEX.l2; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, R0 + 0.5, 0, TAU); x.stroke();
    const step = (Re1 - Re0) / (eeg.length - 1);
    eeg.forEach((sig, c) => {
      const r = Re0 + c * step, amp = step * 0.55 * 0.6 * (1 + 0.35 * Math.sin(TAU * t * 2 + c * 0.6)), hot = e.ch[c] === 'C3' || e.ch[c] === 'C4';
      const off = Math.floor(t * sig.length * ((c % 3) + 1));
      x.strokeStyle = hot ? HEX.a : HEX.t; x.globalAlpha = hot ? 1 : 0.62; x.lineWidth = hot ? 0.9 : 0.6; x.beginPath();
      for (let s = 0; s < sig.length; s += 2) { const a = s / sig.length * TAU - Math.PI / 2, rr = r + sig[(s + off) % sig.length] * amp; const X = Math.cos(a) * rr, Y = Math.sin(a) * rr; s ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      x.closePath(); x.stroke();
    });
    x.globalAlpha = 1;
    // ECG: the whole lead faint, the swept stretch behind the read line bright
    const n = ecgS.length, pt = (s) => { const a = s / n * TAU - Math.PI / 2, rr = Recg + Math.max(-4, Math.min(16, (ecgS[s] - em) / 60)); return [Math.cos(a) * rr, Math.sin(a) * rr]; };
    x.strokeStyle = HEX.l2; x.lineWidth = 0.8; x.beginPath(); for (let s = 0; s < n; s++) { const [X, Y] = pt(s); s ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.closePath(); x.stroke();
    const head = Math.floor(t * n), tail = Math.floor(n * 0.3);
    for (let q = 0; q < tail; q++) { const s0 = ((head - q - 1) % n + n) % n, s1 = (s0 + 1) % n, [X0, Y0] = pt(s0), [X1, Y1] = pt(s1); x.strokeStyle = HEX.a; x.globalAlpha = 1 - q / tail; x.lineWidth = 1.1; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X1, Y1); x.stroke(); }
    x.globalAlpha = 1;
    flow.forEach(([a, rr, hotF, al], q) => { const tw = 0.55 + 0.45 * Math.sin(TAU * t * 3 + q * 0.37), br = rr * (1 + 0.012 * Math.sin(TAU * t * 2 + a * 3)); x.fillStyle = hotF ? HEX.a : HEX.t; x.globalAlpha = Math.min(1, al * tw * 1.2); x.fillRect(Math.cos(a) * br, Math.sin(a) * br, 1.1, 1.1); });
    x.globalAlpha = 1;
    const rot = t * TAU / 24;
    for (let q = 0; q < 240; q++) { const a = q / 240 * TAU - Math.PI / 2 + rot, long = q % 10 === 0; x.strokeStyle = long ? HEX.t : HEX.l2; x.lineWidth = 1; x.beginPath(); x.moveTo(Math.cos(a) * Rt, Math.sin(a) * Rt); x.lineTo(Math.cos(a) * (Rt + (long ? 8 : 4)), Math.sin(a) * (Rt + (long ? 8 : 4))); x.stroke(); }
    x.strokeStyle = HEX.a; x.lineWidth = 1; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(Math.cos(ar) * (R0 + 4), Math.sin(ar) * (R0 + 4)); x.lineTo(Math.cos(ar) * (Rt + 10), Math.sin(ar) * (Rt + 10)); x.stroke(); x.setLineDash([]);
    x.fillStyle = HEX.a; x.beginPath(); x.arc(Math.cos(ar) * (Rt + 12), Math.sin(ar) * (Rt + 12), 2.2, 0, TAU); x.fill();
    const f1 = quantize(cv);
    for (let p = 0; p < f1.px.length; p++) if (f1.px[p]) f0.px[p] = f1.px[p];
    frames.push(f0); delays.push(100);
  }
  return { frames, delays, preview: 30 };
};

// ---------------------------------------------------------------------------
// Link buttons and people, one small plate each.
const LINKS = [
  ['site', 'HOMONIN.COM', 'WEBSITE'],
  ['arnav', 'ARNAV SHARMA', '@A12N4V'],
  ['garrett', 'GARRETT GOULSTONE', '@GMGMISSOULA'],
  ['keyan', 'KEYAN JAZAERI', '@SUBSIDEDLUCK'],
];
for (const [key, label, sub] of LINKS) {
  PLATES[`homonin-link-${key}`] = async () => {
    const W = 400, H = 88, f = new Frame(W, H);
    box(f, 2, 2, W - 5, H - 5, C.MUT); box(f, 6, 6, W - 13, H - 13, C.LINE);
    for (const [x, y] of [[6, 6], [W - 7, 6], [6, H - 7], [W - 7, H - 7]]) regmark(f, x, y, 4, C.ACC);
    regmark(f, 44, 44, 14, C.ACC);
    text(f, label, 78, 44, `18px ${MONO}`, C.INK, { track: 1.5 });
    text(f, sub, 78, 64, `11px ${MONO}`, C.MUT, { track: 2.5 });
    return { frames: [f], delays: [0] };
  };
}
