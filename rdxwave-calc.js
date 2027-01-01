/* Indra Quant Signal Board: the maths of the RDX page (owner 01/01/2027: "look at my current TV MNQ chart that is open and replicate the
   same format and layout and indicators to RDX on the signal board"). A snapshot of his TradingView layout "MNQ 1m Pattern Research" on
   1 Jan 2027; a later change on his TradingView does not reach the page by itself. His scripts, line for line:
     sig   "RDX MACD Signal MTF"        the SIGNAL line of MACD 12/26/9 on a longer timeframe, held between its closes (request.security, lookahead off)
     four  "MACD four colors"           MACD and signal on a timeframe, one point at each of its closes, joined by straight lines (timeframe_gaps)
     deep  "MTF MACD deep-only 12-point" the LD / SD marks (its 5, 7, 9m trend is read from their last closed candles)
   No page code here, so Node can test it. */
(function (root) {
'use strict';
const MIN = 60000;
// c: [above 0, below 0]; step: drawn as stairs; w: width. Lines his chart hides are not listed.
const TG = ['#26a69a', '#ef5350'];
const CFG = {
  L: { tf: 2, space: 4.5, panes: [
    { h: 3481 },
    { h: 1008, kind: 'sig', lines: [{ tf: 2, c: TG, w: 3 }, { tf: 3, c: TG, w: 3, step: true }] },
    { h: 1062, kind: 'sig', lines: [{ tf: 2, c: TG, w: 3 }] },
    { h: 952, kind: 'sig', lines: [{ tf: 5, c: ['#b8b8b8', '#9c27b0'], w: 3 }, { tf: 9, c: TG, w: 3 }, { tf: 15, c: ['#2962ff', '#ffeb3b'], w: 3, step: true }] },
    { h: 687, kind: 'four', tf: 15, signal: false, cloud: false }] },
  R: { tf: 1, space: 2.6, panes: [
    { h: 2977 },
    { h: 852, kind: 'four', tf: 1, signal: true, cloud: true, deep: true },
    { h: 915, kind: 'sig', lines: [{ tf: 4, c: TG, w: 1 }, { tf: 5, c: TG, w: 2 }, { tf: 7, c: TG, w: 3 }, { tf: 9, c: TG, w: 4 }] },
    { h: 815, kind: 'four', tf: 5, signal: true, cloud: true },
    { h: 584, kind: 'four', tf: 9, signal: true, cloud: true }] },
};
const FOUR = (m, s) => m < s && m > 0 ? '#fdd835' : m < s && m < 0 ? '#f23645' : m > s && m < 0 ? '#2962ff' : m > s && m > 0 ? '#00e676' : '#787b86';

// A wrong last print: the final minute before a break of 30 minutes or more that closes over 1% from its own open. Its open stands in
// (31 Dec 2026, 16:59 New York: the saved file closes at 28,089.50, TradingView at 27,473). The minute still being traded is never touched.
function clean(a, now) {
  let bad = 0;
  const out = a.map((b, i) => {
    const gap = i + 1 < a.length ? a[i + 1].t - b.t : now - b.t;
    if (gap < 30 * MIN || Math.abs(b.c / b.o - 1) <= 0.01) return b;
    bad++; return { ...b, h: b.c > b.o ? b.o : b.h, l: b.c < b.o ? b.o : b.l, c: b.o };
  });
  return { rows: out, bad };
}
// candles of tf minutes counted from the CME open (18:00 New York), the last one cut at the 17:00 close. a: 1-minute rows, oldest first
function candles(a, tf, cme) {
  const B = { tf, t: [], end: [], o: [], h: [], l: [], c: [], of: new Int32Array(a.length) }; let d = NaN, d0 = 0, shut = 0;
  a.forEach((b, i) => {
    const n = cme.dayNo(b.t); if (n !== d) { d = n; d0 = cme.day0(b.t); shut = cme.dayEnd(b.t) - 60 * MIN; }
    const t = d0 + Math.floor((b.t - d0) / (tf * MIN)) * tf * MIN, k = B.t.length - 1;
    if (k < 0 || B.t[k] !== t) { B.t.push(t); B.end.push(b.t < shut ? Math.min(t + tf * MIN, shut) : t + tf * MIN); B.o.push(b.o); B.h.push(b.h); B.l.push(b.l); B.c.push(b.c); B.of[i] = k + 1; }
    else { B.h[k] = Math.max(B.h[k], b.h); B.l[k] = Math.min(B.l[k], b.l); B.c[k] = b.c; B.of[i] = k; }
  });
  return B;
}
const KF = 2 / 13, KS = 2 / 27, K9 = 2 / 10;
function step(B, k) {   // candle k of B.m, B.s from candle k - 1 (ta.ema starts at its first value)
  const c = B.c[k];
  if (!k) { B.f[0] = c; B.g[0] = c; B.m[0] = 0; B.s[0] = 0; return; }
  B.f[k] = B.f[k - 1] + KF * (c - B.f[k - 1]); B.g[k] = B.g[k - 1] + KS * (c - B.g[k - 1]);
  B.m[k] = B.f[k] - B.g[k]; B.s[k] = B.s[k - 1] + K9 * (B.m[k] - B.s[k - 1]);
}
function macd(B) { B.f = []; B.g = []; B.m = []; B.s = []; for (let k = 0; k < B.t.length; k++) step(B, k); return B; }

// which candle of H each chart candle shows: the last one closed by the chart candle's own close; the newest chart candle shows the live one
function held(C, H) {
  const out = new Int32Array(C.t.length); let k = -1;
  for (let j = 0; j < out.length; j++) { while (k + 1 < H.t.length && H.end[k + 1] <= C.end[j]) k++; out[j] = k; }
  if (out.length) out[out.length - 1] = H.t.length - 1;
  return out;
}
// the chart candle on which each candle of H closes (-1: none), for the lines with one point a close
function points(C, H) {
  const at = new Int32Array(C.t.length).fill(-1), h = held(C, H);
  for (let j = 0; j < at.length; j++) if (h[j] >= 0 && (!j || h[j] !== h[j - 1])) at[j] = h[j];
  return at;
}
// the strategy's LD / SD marks on 1-minute candles 0 .. n - 1 (closed ones): [{ j, side }]
function deep(C, a, T, n) {
  const out = [], { m, s } = C, H = T.map(B => j => B.of[j] - 1);
  let was = 0, done = false, pulling = false, crossed = false, pending = false;
  for (let j = 1; j < n; j++) {
    let up = true, dn = true;
    T.forEach((B, q) => { const k = H[q](j), x = k >= 0 ? B.m[k] : NaN, y = k >= 0 ? B.s[k] : NaN; if (!(x > 0 && x > y)) up = false; if (!(x < 0 && x < y)) dn = false; });
    const tr = up ? 1 : dn ? -1 : 0, fresh = tr !== was; was = tr;
    const upS = m[j] > s[j] && m[j - 1] <= s[j - 1], dnS = m[j] < s[j] && m[j - 1] >= s[j - 1], up0 = m[j] > 0 && m[j - 1] <= 0, dn0 = m[j] < 0 && m[j - 1] >= 0;
    const wrong = tr === 1 ? m[j] < 0 : m[j] > 0;
    if (fresh) { done = false; pulling = tr === 1 ? m[j] < s[j] : tr === -1 ? m[j] > s[j] : false; crossed = pulling && wrong; pending = crossed; }
    else if (tr) {
      if (tr === 1 && dnS || tr === -1 && upS) { pulling = true; crossed = wrong; }
      if (pulling && wrong) { crossed = true; pending = true; }
      if (pulling && (tr === 1 && upS || tr === -1 && dnS)) pulling = false;
      if (pending && !done && (tr === 1 && up0 || tr === -1 && dn0)) { out.push({ j, side: tr }); done = true; pending = false; }
    }
  }
  return out;
}
// everything for both charts. rows: clean 1-minute rows; closed: how many of them are closed
function compute(rows, closed, cme) {
  const B = {}, get = tf => B[tf] || (B[tf] = macd(candles(rows, tf, cme)));
  const R = { rows, B, marks: [] };
  for (const k of ['L', 'R']) {
    const C = get(CFG[k].tf);
    R[k] = { C, panes: CFG[k].panes.map(p => p.kind === 'sig' ? p.lines.map(l => ({ H: get(l.tf), at: held(C, get(l.tf)) })) : p.kind === 'four' ? { H: get(p.tf), at: points(C, get(p.tf)) } : null) };
  }
  R.marks = deep(get(1), rows, [get(5), get(7), get(9)], closed);
  R.tick = (c, h, l) => {   // the forming minute's newest price: the last candle of every timeframe
    for (const X of Object.values(B)) { const k = X.t.length - 1; X.c[k] = c; X.h[k] = Math.max(X.h[k], h); X.l[k] = Math.min(X.l[k], l); step(X, k); }
  };
  return R;
}
const api = { CFG, FOUR, clean, candles, macd, held, points, deep, compute };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RdxWaveCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
