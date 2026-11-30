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

const PLATES = {};

// ---------------------------------------------------------------------------
// I. TABULA CORPORIS: every finding, placed on one body. Sources orbit the
// figure on a ring of Latin; each in turn sends a finding inward, where it
// lands as a registration mark. A read line passes down the body.
PLATES['homonin-corpus'] = async () => {
  const W = 1280, H = 640, N = 120;
  const E = await engraving('dither/vesalius_muscle2.jpg', 250, 430, { crop: [60, 60, 900, 1520], bloom: 0.72, s: 1, gamma: 1.25 });
  const cx = 905, cy = 320, ox = cx - 125, oy = cy - 218;
  const base = new Frame(W, H);
  chrome(base, { left: 'HOMONIN', mid: 'TABULA CORPORIS', right: 'IRVINE, CALIFORNIA', foot: ['SCAN', 'SIGNAL', 'SLIDE', 'PAPER', 'NOTE', 'GENOME'] });
  text(base, 'MEDICAL INTELLIGENCE, ENGINEERED', 64, 150, `12px ${MONO}`, C.ACC, { track: 3 });
  text(base, 'Every finding,', 60, 240, `italic 500 78px ${DISPLAY}`, C.INK);
  text(base, 'placed on', 60, 318, `italic 500 78px ${DISPLAY}`, C.INK);
  text(base, 'one body.', 60, 396, `italic 500 78px ${DISPLAY}`, C.INK);
  text(base, 'A workbench for medicine built around one body.', 64, 450, `19px ${UI}`, C.DIM);
  circle(base, cx, cy, 196, C.LINE);
  circle(base, cx, cy, 226, C.LINE, { dash: 2, gap: 4 });
  for (let k = 0; k < 72; k++) { const a = k / 72 * TAU, r0 = k % 6 ? 252 : 247; line(base, cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), cx + 257 * Math.cos(a), cy + 257 * Math.sin(a), C.FAINT); }

  const SRC = ['SCAN', 'SIGNAL', 'SLIDE', 'PAPER', 'NOTE', 'GENOME'];
  // landing points on the figure, frame coords
  const LAND = [[cx - 6, cy - 172], [cx - 24, cy - 88], [cx + 42, cy - 118], [cx - 8, cy - 26], [cx - 62, cy + 34], [cx + 18, cy + 100]];
  const RING = 'CORPVS · SIGNVM · MACHINA · ';
  const frames = [], delays = [];
  for (let i = 0; i < N; i++) {
    const t = i / N, f = base.clone();
    const scanY = oy + 10 + t * 410;
    drawEngraving(f, E, ox, oy, { band: [scanY, scanY + 6] });
    line(f, ox + 10, Math.round(scanY + 3), ox + 240, Math.round(scanY + 3), C.ACC, { dash: 1, gap: 3 });
    // ring of Latin: three repeats, turns one repeat per loop
    const rep = TAU / 3, a0 = -Math.PI / 2 + t * rep;
    for (let k = 0; k < 3; k++) ringText(f, RING, cx, cy, 211, a0 + k * rep, `500 12px ${MONO}`, C.MUT, { arc: rep });
    // six sources on the outer ring, turning the other way
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + k / 6 * TAU - t * TAU / 6, sx = cx + 240 * Math.cos(a), sy = cy + 240 * Math.sin(a);
      f.rect(Math.round(sx) - 4, Math.round(sy) - 4, 9, 9, C.BG); box(f, Math.round(sx) - 4, Math.round(sy) - 4, 8, 8, C.ACC);
      // each source fires once per loop, staggered
      const ph = ((t - k / 6) % 1 + 1) % 1;
      if (ph < 0.12) {
        const u = ph / 0.12, e = u * u * (3 - 2 * u), [lx, ly] = LAND[k];
        const px = sx + (lx - sx) * e, py = sy + (ly - sy) * e;
        line(f, sx, sy, px, py, C.ACC, { dash: 1, gap: 4 });
        disc(f, Math.round(px), Math.round(py), 3, C.ACC);
      } else if (ph < 0.5) {
        const [lx, ly] = LAND[k];
        regmark(f, lx, ly, 9, C.ACC);
        line(f, lx + 9, ly, lx + 34, ly, C.ACC);
        f.rect(lx + 35, ly - 8, SRC[k].length * 8 + 8, 16, C.BG);
        text(f, SRC[k], lx + 39, ly + 4, `10px ${MONO}`, C.ACC, { track: 2 });
      }
    }
    // ECG in the left margin under the type
    ecgTrace(f, 64, 470, 520, 38, 130, i * (130 * 3 / N), C.MUT);
    text(f, 'II', 474, 524, `10px ${MONO}`, C.FAINT);
    frames.push(f); delays.push(55);
  }
  return { frames, delays, preview: 8 };
};

// ---------------------------------------------------------------------------
// II. CLOSE THE LOOP: the brain from below, ringed by the loop. A marker runs
// the ring; the stage it passes lights in the list.
PLATES['homonin-loop'] = async () => {
  const W = 1280, H = 560, N = 120;
  const E = await engraving('dither/brain.jpg', 270, 300, { bloom: 0.78, s: 1, gamma: 1.2 });
  const cx = 360, cy = 279;
  const base = new Frame(W, H);
  chrome(base, { left: 'HOMONIN', mid: 'TABULA CEREBRI', right: 'FIG. II', foot: ['SENSE', 'MODEL', 'SHOW', 'ACT'] });
  drawEngraving(base, E, cx - 135, cy - 150);
  circle(base, cx, cy, 170, C.LINE);
  circle(base, cx, cy, 196, C.LINE);
  text(base, 'Close', 700, 196, `italic 500 84px ${DISPLAY}`, C.INK);
  text(base, 'the loop.', 700, 274, `italic 500 84px ${DISPLAY}`, C.INK);
  text(base, 'What a body shows comes back as care, and care is measured again.', 704, 318, `17px ${UI}`, C.DIM);
  const STAGES = ['SENSE', 'MODEL', 'SHOW', 'ACT'];
  const DESC = ['scans, signals, slides, notes', 'one body holds what is known', 'every structure, its evidence', 'care, then measure again'];
  const frames = [], delays = [];
  for (let i = 0; i < N; i++) {
    const t = i / N, f = base.clone();
    const rep = TAU / 2, a0 = -Math.PI / 2 - t * rep;
    for (let k = 0; k < 2; k++) ringText(f, 'SENSE · MODEL · SHOW · ACT · ', cx, cy, 183, a0 + k * rep, `500 12px ${MONO}`, C.MUT, { arc: rep });
    const am = -Math.PI / 2 + t * TAU;
    for (let k = 0; k < 24; k++) {
      const a = am - k * 0.04;
      if (k % 2) continue;
      f.set(Math.round(cx + 212 * Math.cos(a)), Math.round(cy + 212 * Math.sin(a)), C.ACC);
    }
    disc(f, Math.round(cx + 212 * Math.cos(am)), Math.round(cy + 212 * Math.sin(am)), 4, C.ACC);
    const cur = Math.floor(t * 4) % 4;
    STAGES.forEach((s, k) => {
      const y = 370 + k * 26, on = k === cur;
      text(f, String(k + 1).padStart(2, '0'), 704, y, `11px ${MONO}`, on ? C.ACC : C.FAINT, { track: 2 });
      text(f, s, 740, y, `12px ${MONO}`, on ? C.ACC : C.MUT, { track: 3 });
      text(f, DESC[k], 830, y, `14px ${UI}`, on ? C.INK : C.FAINT);
    });
    ecgTrace(f, 1060, 1236, 400, 30, 88, i * (88 * 2 / N), C.MUT);
    frames.push(f); delays.push(55);
  }
  return { frames, delays, preview: 10 };
};

// ---------------------------------------------------------------------------
// Link buttons and people, one small plate each.
const LINKS = [
  ['site', 'HOMONIN.COM', 'WEBSITE'],
  ['arnav', 'ARNAV SHARMA', '@A12N4V'],
  ['garrett', 'GARRETT GOULSTONE', '@GMGMISSOULA'],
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
