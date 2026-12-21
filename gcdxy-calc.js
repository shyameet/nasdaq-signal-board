/* Indra Quant Signal Board: the GC:DXY page's indicator maths (owner 21/12/2026: "the 1m mgc chart with all the indicators that i
   have on my tv mgc chart right now with the exact settings and color plots", and the same on a 1m DXY chart). A copy of his
   TradingView scripts with that chart's settings, no drawing: RDX Magic MA v19, Trend Trades v13 (strat v4), MACD MTF Cross v13,
   MTF EMA Waves v29 twice. Checked against TradingView minute by minute.
   Plus, from the Groups pages (owner, the same day): the prior close.
   Two ways a higher timeframe reads on a 1-minute chart, as his scripts do it:
     live   (MACD, waves, Trend Trades)  the last closed bar's EMA stepped with this minute's close
     step   (Magic MA)                   the last closed bar's value until the bar closes; only the bar forming now moves live */
(function (root) {
'use strict';
const MIN = 60000;
// every setting the page's Settings window edits; these are his TradingView chart's (21/12/2026). on: false = extra lines the Groups pages
// also have, off here because his chart does not show them
const w8 = (tf, on) => ({ tf, n: 8, s: 47, up: '#ffffff', dn: '#9c27b0', on }), w21 = (tf, on) => ({ tf, n: 21, s: 47, up: '#2962ff', dn: '#ffeb3b', on });
const CFG = {
  ma: [8, 21, 47], maBase: 601, maTf: 5, maW: 4, maCol: { up: '#4caf50', rev: '#ffeb3b', dn: '#ff5252', flat: '#787b86' },
  avgLen: 50, avgMax: [1440, 240, 120, 60], avgMid: [30, 15, 11, 9], avgEnt: [7, 5, 4],
  stack: { bull: '#089981', bear: '#f23645', shallow: '#ffeb3b', deep: '#ff9800', flat: '#787b86' },
  opens: [{ name: 'Globex open', color: '#ffeb3b', dash: false }, { name: 'Tokyo open', color: '#e91e63', dash: true, utc: 0 }, { name: 'Shanghai open', color: '#00bcd4', dash: true, utc: 1 }],
  prior: { color: '#ffffff' },
  range: { gc: 15, dx: 6, up: '#089981', dn: '#f23645', f: 12, s: 26, w: 3, warm: 60, steps: 60 },
  macdF: 12, macdS: 26, macdW: 4,
  macd: [{ tf: 1, up: '#089981', dn: '#f23645', on: true }, { tf: 3, up: '#ffffff', dn: '#ab47bc', on: true }, { tf: 5, up: '#2962ff', dn: '#ffeb3b', on: true },
    { tf: 2, up: '#4caf50', dn: '#673ab7', on: false }, { tf: 7, up: '#a3e635', dn: '#c084fc', on: false }, { tf: 9, up: '#00bcd4', dn: '#f57f17', on: false }, { tf: 15, up: '#c6ff00', dn: '#ff4081', on: false }, { tf: 30, up: '#90caf9', dn: '#ffab91', on: false }],
  waveW: 4,
  waveA: [w8(7, true), w21(7, true), w8(9, true), w21(9, true), w8(5, true), w21(5, true), w8(11, false), w21(11, false), w8(15, false), w21(15, false)],
  waveB: [{ ...w8(3, true), up: '#b8b8b8' }, w21(3, true), { ...w8(4, false), up: '#b8b8b8' }, w21(4, false)],
  bars: { gc: { Range: 15, Renko: 15, Tick: 500 }, dx: { Range: 6, Renko: 6 } },
  tt: { qty: 8, tgt: 200, stop: 985, fee: 2.2, maxDay: 3, capUp: 350, capDn: 990, dxTp: 0.012, dxSl: 0.055, flat: 1295 },   // flat: minutes from the 18:00 New York open to 15:35
};
function ema(x, n) { const a = 2 / (n + 1), o = new Float64Array(x.length); let s = NaN;
  for (let i = 0; i < x.length; i++) { const v = x[i]; if (v === v) s = s === s ? a * v + (1 - a) * s : v; o[i] = s; } return o; }

// m: { t, o, h, l, c } the minutes (ms, arrays), pre: older closes [{ t, c }] for the 1h-and-longer bars, days: older daily closes
// [{ no, c }] (no = the trading day's number) for the 1D bars; mk: the market { tick, range, tp, sl, dpp, fee }; nClosed: minutes closed
function compute(m, pre, days, mk, nClosed, cme) {
  const { t, o, h, l, c } = m, N = t.length, day = new Int32Array(N), min = new Int32Array(N);
  { let d0 = 0, end = 0, no = 0; for (let i = 0; i < N; i++) { if (t[i] >= end || !i) { d0 = cme.day0(t[i]); end = cme.dayEnd(t[i]); no = cme.dayNo(t[i]); } day[i] = no; min[i] = Math.floor((t[i] - d0) / MIN); } }
  const bars = {};   // tf -> { k: each minute's bar, cl: the bars' closes, e: EMA cache }
  const barsOf = tf => {
    if (bars[tf]) return bars[tf];
    const k = new Int32Array(N), cl = []; let key = null, b = -1;
    const put = (q, x) => { if (q !== key) { key = q; b++; } cl[b] = x; };
    if (tf === 1440 && days && days.length) { for (const d of days) if (d.no < day[0]) put(d.no * 100000, d.c); }
    else if (tf >= 60) for (const r of pre || []) if (r.t < t[0]) put(cme.dayNo(r.t) * 100000 + Math.floor((r.t - cme.day0(r.t)) / MIN / tf), r.c);
    for (let i = 0; i < N; i++) { put(day[i] * 100000 + Math.floor(min[i] / tf), c[i]); k[i] = b; }
    return (bars[tf] = { tf, k, cl: Float64Array.from(cl), e: {} });
  };
  const E = (B, n) => B.e[n] || (B.e[n] = ema(B.cl, n));
  const live = (tf, n) => { const B = barsOf(tf), e = E(B, n), a = 2 / (n + 1), v = new Float64Array(N);
    for (let i = 0; i < N; i++) { const b = B.k[i]; v[i] = b > 0 ? a * c[i] + (1 - a) * e[b - 1] : NaN; } return v; };
  const minus = (x, y) => { const v = new Float64Array(N); for (let i = 0; i < N; i++) v[i] = x[i] - y[i]; return v; };
  const step = (tf, n) => {   // { v, d }: the value and its slope (+1 / -1 / 0) as TradingView's history shows them
    const B = barsOf(tf), e = E(B, n), lv = live(tf, n), v = new Float64Array(N), d = new Int8Array(N), last = B.k[N - 1];
    const lastDone = nClosed === N && (min[N - 1] + 1) % tf === 0;
    for (let i = 0; i < N; i++) {
      const b = B.k[i], done = i + 1 < N ? B.k[i + 1] !== b : lastDone; let x, y;
      if (done) { x = e[b]; y = b > 0 ? e[b - 1] : NaN; }
      else if (b === last && !lastDone) { x = lv[i]; y = b > 0 ? e[b - 1] : NaN; }
      else { x = b > 0 ? e[b - 1] : NaN; y = b > 1 ? e[b - 2] : NaN; }
      v[i] = x; d[i] = x > y ? 1 : x < y ? -1 : 0;
    }
    return { v, d };
  };
  const R = { N, t, day, min, nc: nClosed };

  // ---- Magic MA: 5m EMA 8 / 21 / 47, coloured by their own slope and the 8 against the 601 --------------------------------------
  const KM = CFG.maCol, ma = CFG.ma.map(n => step(CFG.maTf, n)), base = step(CFG.maTf, CFG.maBase).v;
  R.ma = ma.map(x => ({ v: x.v, col: i => { const u = ma[0].v[i] > base[i], w = ma[0].v[i] < base[i], s = x.d[i];
    return u ? (s > 0 ? KM.up : s < 0 ? KM.rev : KM.flat) : w ? (s < 0 ? KM.dn : s > 0 ? KM.rev : KM.flat) : KM.flat; } }));
  const avg = tfs => { const xs = tfs.map(tf => step(tf, CFG.avgLen).v), v = new Float64Array(N); for (let i = 0; i < N; i++) { let s = 0; for (const x of xs) s += x[i]; v[i] = s / xs.length; } return v; };
  const aX = avg(CFG.avgMax), aM = avg(CFG.avgMid), aN = avg(CFG.avgEnt), K = CFG.stack;
  R.mid = { v: aM, col: i => aM[i] > aX[i] ? (aN[i] > aM[i] ? K.bull : aN[i] > aX[i] ? K.shallow : K.deep) : aM[i] < aX[i] ? (aN[i] < aM[i] ? K.bear : aN[i] < aX[i] ? K.shallow : K.deep) : K.flat };
  R.opens = CFG.opens.map(() => new Float64Array(N).fill(NaN));
  { const cur = CFG.opens.map(() => NaN);
    for (let i = 0; i < N; i++) {
      const nd = !i || day[i] !== day[i - 1]; if (nd) { cur.fill(NaN); cur[0] = i ? o[i] : NaN; }
      CFG.opens.forEach((q, k) => { if (q.utc === undefined) return; const t0 = Math.floor(t[i] / 86400000) * 86400000 + q.utc * 3600000; if (t[i] >= t0 && (i ? t[i - 1] : t0) < t0) cur[k] = o[i]; });
      for (let k = 0; k < cur.length; k++) R.opens[k][i] = cur[k];
    } }

  // ---- MACD 12/26 on 1m, 3m, 5m; the waves, in ticks ---------------------------------------------------------------------------
  const F = CFG.macdF, Z = CFG.macdS, macd = tf => minus(live(tf, 12), live(tf, 26));   // (macd, wave: the trade rule's own, always his)
  R.macd = CFG.macd.map(x => ({ v: minus(live(x.tf, F), live(x.tf, Z)), up: x.up, dn: x.dn }));
  const wave = (tf, n) => minus(live(tf, n), live(tf, 47));
  const inTicks = x => { const v = minus(live(x.tf, x.n), live(x.tf, x.s)); for (let i = 0; i < N; i++) v[i] /= mk.tick; return { v, up: x.up, dn: x.dn }; };
  R.waveA = CFG.waveA.map(inTicks); R.waveB = CFG.waveB.map(inTicks);

  // ---- from the Groups pages: the prior session's close (the last minute before 17:00 New York) ------------------------------------------------------
  R.prior = new Float64Array(N).fill(NaN);
  { let last = NaN, pc = NaN; for (let i = 0; i < N; i++) { if (i && day[i] !== day[i - 1]) pc = last; if (min[i] < 1380) last = c[i]; R.prior[i] = pc; } }

  // ---- Trend Trades: the range MACD, built from closed minutes only ------------------------------------------------------------
  const rm = new Float64Array(N).fill(NaN), rsz = mk.range * mk.tick, G = CFG.range;
  { let px = NaN, hi = NaN, lo = NaN, ef = NaN, es = NaN, n = 0; const aF = 2 / (G.f + 1), aS = 2 / (G.s + 1);
    const commit = p => { ef = ef === ef ? aF * p + (1 - aF) * ef : p; es = es === es ? aS * p + (1 - aS) * es : p; n++; };
    const walk = x => { if (px !== px) px = hi = lo = x; let s = 0;
      if (x > px) { while (s < G.steps) { const g = lo + rsz; if (g <= x) { commit(g); hi = lo = g; s++; } else { hi = Math.max(hi, x); break; } } }
      else if (x < px) { while (s < G.steps) { const g = hi - rsz; if (g >= x) { commit(g); hi = lo = g; s++; } else { lo = Math.min(lo, x); break; } } }
      if (s >= G.steps) { hi = Math.max(hi, x); lo = Math.min(lo, x); } px = x; };
    for (let i = 0; i < N; i++) {
      if (i < nClosed) { walk(o[i]); if (c[i] < o[i]) { walk(h[i]); walk(l[i]); } else { walk(l[i]); walk(h[i]); } walk(c[i]); }
      if (n >= G.warm) rm[i] = (ef - es) / mk.tick;
    } }
  R.range = { v: rm, up: G.up, dn: G.dn };

  // strat v4 ("his chart rules", 18/12): 5m EMA 8 > 21 > 47 > Mid > Globex open; on 7m + 9m and on 4m + 5m both 8-47 waves above both
  // 21-47 waves, all above 0; 3m and 5m MACD above 0; entry = the range MACD pulls back through 0 and crosses back (short: the mirror)
  const e8 = live(5, 8), e21 = live(5, 21), e47 = live(5, 47), md = [30, 15, 11, 9].map(tf => live(tf, 50)), P = {};
  for (const tf of [7, 9, 4, 5]) P[tf] = [wave(tf, 8), wave(tf, 21)];
  const m3 = macd(3), m5 = macd(5), side = new Int8Array(N);
  const pane = (a, b, i) => { const x = P[a], y = P[b], bh = Math.max(x[0][i], y[0][i]), bl = Math.min(x[0][i], y[0][i]), ch = Math.max(x[1][i], y[1][i]), cl = Math.min(x[1][i], y[1][i]);
    return bl > ch && ch > 0 ? 1 : bh < cl && cl < 0 ? -1 : 0; };
  for (let i = 0; i < N; i++) {
    const q = (md[0][i] + md[1][i] + md[2][i] + md[3][i]) / 4, g = R.opens[0][i];
    const s = e8[i] > e21[i] && e21[i] > e47[i] && e47[i] > q && q > g ? 1 : e8[i] < e21[i] && e21[i] < e47[i] && e47[i] < q && q < g ? -1 : 0;
    side[i] = s && pane(7, 9, i) === s && pane(4, 5, i) === s && m3[i] * s > 0 && m5[i] * s > 0 ? s : 0;
  }
  R.side = side;
  // the owner's "fully bullish / bearish" of the GC:DXY signals (21/12/2026): globex = price and the 5m EMA 8, 21, 47 and the Mid line all
  // beyond the Globex open; stack = the EMAs in order (8 > 21 > 47 > Mid); waves = every 8-47 wave beyond every 21-47 wave over both wave panes (7m 9m 5m,
  // 3m), all on that side of 0; macd = the 1m, 3m and 5m MACD all on that side of 0. +1 bullish, -1 bearish, 0 neither. Variant 1 (full) needs all four, variant 2 (full2) all but globex
  R.full2 = new Int8Array(N); R.chk = { globex: new Int8Array(N), stack: new Int8Array(N), waves: new Int8Array(N), macd: new Int8Array(N) }; R.full = new Int8Array(N);
  { const w3 = [wave(3, 8), wave(3, 21)], ws = [P[7], P[9], P[5], w3], m1 = macd(1);
    for (let i = 0; i < N; i++) {
      const q = (md[0][i] + md[1][i] + md[2][i] + md[3][i]) / 4, g = R.opens[0][i], x = [e8[i], e21[i], e47[i], q];
      const st = x[0] > x[1] && x[1] > x[2] && x[2] > x[3] ? 1 : x[0] < x[1] && x[1] < x[2] && x[2] < x[3] ? -1 : 0, gb = c[i] > g && x.every(y => y > g) ? 1 : c[i] < g && x.every(y => y < g) ? -1 : 0;
      let wl = Infinity, wh = -Infinity, bl = Infinity, bh = -Infinity; for (const [w, b] of ws) { wl = Math.min(wl, w[i]); wh = Math.max(wh, w[i]); bl = Math.min(bl, b[i]); bh = Math.max(bh, b[i]); }
      const wv = wl > bh && bl > 0 ? 1 : wh < bl && bh < 0 ? -1 : 0, mc = m1[i] > 0 && m3[i] > 0 && m5[i] > 0 ? 1 : m1[i] < 0 && m3[i] < 0 && m5[i] < 0 ? -1 : 0;
      R.chk.stack[i] = st; R.chk.waves[i] = wv; R.chk.macd[i] = mc; R.chk.globex[i] = gb; R.full2[i] = st && st === wv && st === mc ? st : 0; R.full[i] = gb === st ? R.full2[i] : 0;
    } }
  // the trade engine: entries on the range MACD's cross of 0 while `side` holds; arm = the pullback must start inside the same trend (v4)
  const T = CFG.tt;
  R.run = (side, arm, one) => {
  const trades = []; let pos = null, armU = false, armD = false, used = 0, dn = 0, dnet = 0, halt = false;
  for (let i = 1; i < nClosed; i++) {
    if (day[i] !== day[i - 1]) { dn = 0; dnet = 0; halt = false; }
    const s = side[i], r = rm[i], p = rm[i - 1] || 0, up = r > 0 && p <= 0, down = r < 0 && p >= 0, shut = min[i] + 1 >= T.flat;
    if (s !== used) used = 0;
    if (s !== 1) armU = false; if (s !== -1) armD = false;
    const gU = (armU || !arm) && up, gD = (armD || !arm) && down;
    if (s === 1 && r < 0) armU = true; if (s === -1 && r > 0) armD = true;
    if (gU) armU = false; if (gD) armD = false;
    let exited = false;
    if (pos) {
      const d = pos.side; let why = null, x;
      if (d > 0 ? l[i] <= pos.sl : h[i] >= pos.sl) { why = 'SL'; x = d > 0 ? Math.min(o[i], pos.sl) : Math.max(o[i], pos.sl); }
      else if (d > 0 ? h[i] >= pos.tp : l[i] <= pos.tp) { why = 'TP'; x = pos.tp; }
      else if (m5[i] * d < 0) { why = '5m MACD'; x = c[i]; }
      else if (shut) { why = '15:35'; x = c[i]; }
      if (why) { pos.i1 = i; pos.why = why; pos.x = x; pos.pts = (x - pos.en) * d; pos.net = pos.pts * mk.dpp - mk.fee; dnet += pos.net; if (dnet >= T.capUp || dnet <= -T.capDn) halt = true; pos = null; exited = true; }
    }
    const g = gU ? 1 : gD ? -1 : 0;
    if (g && g === s && !pos && !exited && !shut && !(one && used) && dn < T.maxDay && !halt) {
      pos = { i0: i, side: g, en: c[i], tp: +(c[i] + g * mk.tp).toFixed(6), sl: +(c[i] - g * mk.sl).toFixed(6), i1: null }; trades.push(pos); used = g; dn++;
    }
  }
    return trades;
  };
  R.trades = R.run(side, true, true);

  // the forming minute's new price: every live line's newest value without a full rebuild (closed minutes, the range MACD, trades and
  // states don't change until the minute closes)
  const L = N - 1, prev = (tf, n) => { const B = barsOf(tf), b = B.k[L]; return b > 0 ? E(B, n)[b - 1] : NaN; };
  const at = (tf, n, x) => { const a = 2 / (n + 1); return a * x + (1 - a) * prev(tf, n); };
  R.tick = x => {
    c[L] = x; h[L] = Math.max(h[L], x); l[L] = Math.min(l[L], x);
    const put = (s, tf, n, ch) => { const y = prev(tf, n); s.v[L] = at(tf, n, x); if (ch) s.d[L] = s.v[L] > y ? 1 : s.v[L] < y ? -1 : 0; };
    ma.forEach((s, j) => put(s, CFG.maTf, CFG.ma[j], true)); base[L] = at(CFG.maTf, CFG.maBase, x);
    for (const [v, tfs] of [[aX, CFG.avgMax], [aM, CFG.avgMid], [aN, CFG.avgEnt]]) v[L] = tfs.reduce((s, tf) => s + at(tf, CFG.avgLen, x), 0) / tfs.length;
    R.macd.forEach((q, j) => { const tf = CFG.macd[j].tf; q.v[L] = at(tf, F, x) - at(tf, Z, x); });
    for (const [a, w] of [[R.waveA, CFG.waveA], [R.waveB, CFG.waveB]]) a.forEach((q, j) => { q.v[L] = (at(w[j].tf, w[j].n, x) - at(w[j].tf, w[j].s, x)) / mk.tick; });
  };
  return R;
}
// the GC:DXY signal on gold: SHORT while the dollar index is fully bullish and gold fully bearish, entered on gold's range MACD crossing
// down through 0 (LONG: the mirror). The index's last minute at or before gold's, none when it is more than 5 minutes old (its evening pause)
function signal(G, g, X, x, o) {
  const n = G.N, side = new Int8Array(n), A = o.v === 2 || o.v === 4 ? G.full2 : G.full, B = o.v === 2 ? X.full2 : X.full; let q = -1;
  if (o.v >= 3) for (let i = 0; i < n; i++) { const s = A[i]; if (s && (s < 0 ? o.short : o.long)) side[i] = s; }   // variants 3 and 4: gold alone, with and without Globex
  else for (let i = 0; i < n; i++) { while (q + 1 < X.nc && x.t[q + 1] <= g.t[i]) q++; if (q < 0 || g.t[i] - x.t[q] > 5 * MIN) continue; const s = A[i]; if (s && B[q] === -s && (s < 0 ? o.short : o.long)) side[i] = s; }
  return { side, trades: (o.G || G).run(side, !!o.arm, o.one !== false) };
}
const api = { compute, signal, CFG };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GcDxyCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
