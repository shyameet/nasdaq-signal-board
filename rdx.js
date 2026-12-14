/* Indra Quant Signal Board: the RDX tab (owner 05/12/2026: "replicate my entire NQ confluence setup including all the indicators
   ... make a new RDX tab and publish the MNQ and configurable basket charts in a 2 grid setup"; "keep the basket editable ... a
   long list of hyperliquid stocks"; "keep settings and color plots and line thickness the same"; "the table can be redrawn
   smartly and in a slim design"; "all signals and color tints ... less noise and more meaning").

   His TradingView layout "NQ RDX Confluence" (ANnG50zi, the MNQ 1m chart), read 05/12/2026, each script at its saved version,
   his inputs, colours and line widths:
     price   RDX Magic MA v17: 5m EMA 8 and EMA 21 (width 4) coloured by direction vs EMA 601 (green / yellow / red / grey);
             Mid 8 = mean of the EMA 8 on 30/15/11/9m (width 4), coloured by its stack against Max 8 (1D/4h/2h/1h) and Entry 8
             (7/5/4m); its tint "Both rows" = price above the EMA 8 AND the EMA stack (Max 8/21, Mid 8/51) on all eight TFs
     pane 1  RDX MACD MTF Cross v13 (Bw3e3G): MACD 12/26 on 2m and 1m, width 4, coloured by the zero cross, no signal lines
     pane 2  RDX MACD MTF Cross v13 (gBlU1F): MACD 12/26 on 9m, 5m, 3m, width 4; its trend states Set 1 (10m + 15m vs the 15m
             signal) and Set 2 (3/5/7m + 9m vs the 9m signal)
     pane 3  RDX MTF EMA Waves v29: EMA 21 - EMA 47 on 9m, 5m, 3m (the 3m a step line), width 4, in ticks; grey 0 line width 3
     pane 4  RDX Pullback Reversal v8: net change % (width 2, coloured by how many averages it is above) and its average on
             3m (width 2) and 9m (width 3); the chart's own average counts but is hidden, as on his chart; trend shading when
             all three averages are the same colour
   Panes stacked as on his chart (owner 05/12/2026, "rejig the indicator sequence"): price, pane 1, pane 4 (PBR), pane 2, pane 3,
   at his pane heights. Both charts scroll and share one cursor by time.
   Every higher-timeframe value is live (the last closed bar's EMAs stepped with the current price), as his panes since 17/11.
   Drawn differently, by his ask (less noise): the trend tables -> one slim strip in each section's header; the three tints
   and two ribbons -> one faint price tint (Magic MA's) + three thin rows along the price chart's foot (Set 1, Set 2, PBR).
   Marks (closed candles): his signal's star; reversal ✕ = the 9m MACD and 9m wave both flip side (owner 05/12/2026). Not carried: the MACD script's
   1m / 3m trade marks and result boxes, PBR's text sign posts.
   States change only at a candle's close; the lines move with every price (board rule 02/12/2026). */
(() => {
'use strict';
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const $ = id => document.getElementById(id);
const ok = v => v !== null && v !== undefined && isFinite(v);
const sec = ms => Math.floor(ms / 1000);
const two = n => String(n).padStart(2, '0');
// the clock (owner 05/12/2026: "give me option to select clocks - either NYC ET or IST"): every time on the page in that zone
const TZS = { ET: 'America/New_York', IST: 'Asia/Kolkata' };
let TZ = (() => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } })();
const FMT = {};
function zp(ms) {   // { y, mo, d, wd, hh, mm } in the chosen zone
  const f = FMT[TZ] || (FMT[TZ] = new Intl.DateTimeFormat('en-GB', { timeZone: TZS[TZ], year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return { y: +o.year, mo: +o.month - 1, d: +o.day, wd: o.weekday, hh: o.hour, mm: o.minute };
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const { candleRows, toBar } = NdxEngine.internals;
const { Bands, DayLines } = NsbMacd;

// ---- his settings ---------------------------------------------------------------------------------------------------------
const MAGIC = { tf: 5, l1: 8, l2: 21, l5: 601, w: 4,
  up: '#4CAF50', upRev: '#FFEB3B', down: '#FF5252', downRev: '#FFEB3B', flat: '#787B86',
  max: [1440, 240, 120, 60], mid: [30, 15, 11, 9], entry: [7, 5, 4], maxFS: [8, 21], midFS: [8, 51],
  stk: { bull: '#089981', bear: '#F23645', shallow: '#FFEB3B', deep: '#FF9800', flat: '#787B86' } };
const TINT = { 1: 'rgba(8, 153, 129, 0.10)', '-1': 'rgba(242, 54, 69, 0.09)' };   // his colours, a quarter of his opacity
const MACD_A = [{ tf: 2, up: '#4caf50', dn: '#673ab7' }, { tf: 1, up: '#b8b8b8', dn: '#f57c00' }];
const MACD_B = [{ tf: 9, up: '#2962ff', dn: '#ffeb3b' }, { tf: 5, up: '#ffffff', dn: '#ab47bc' }, { tf: 3, up: '#00bcd4', dn: '#f57f17' }];
const SET1 = { a: [10], ref: 15 }, SET2 = { a: [3, 5, 7], ref: 9 };
const TIER = { 3: '#00e676', 2: '#a5d6a7', 1: '#81d4fa', '-1': '#ffcc80', '-2': '#ef9a9a', '-3': '#ff1744' };
const TIER_NAME = { 3: 'Strong bull', 2: 'Bull', 1: 'Weak bull', 0: 'Mixed', '-1': 'Weak bear', '-2': 'Bear', '-3': 'Strong bear' };
const WAVES = [{ tf: 9, up: '#4caf50', dn: '#673ab7' }, { tf: 5, up: '#2962ff', dn: '#9c27b0' }, { tf: 3, up: '#00bcd4', dn: '#ff9800', step: true }];
const WAVE_ZERO = 'rgba(120, 123, 134, 0.6)';
// more timeframes on the panes (owner 05/12/2026: "i want to have the option to add more timeframes on the charts ... add 7m 11m 15
// 30 1h"): off until switched on from the pane's label; width 2 so his own lines (width 4) stay the main read
const EXTRA = [{ tf: 7, up: '#a3e635', dn: '#c084fc' }, { tf: 11, up: '#22c55e', dn: '#fb7185' }, { tf: 15, up: '#C6FF00', dn: '#FF4081' },
               { tf: 30, up: '#90caf9', dn: '#ffab91' }, { tf: 60, up: '#b0bec5', dn: '#ff9800' }].map(x => ({ ...x, extra: true }));
const PL = { A: [...MACD_A, ...EXTRA], B: [...MACD_B, ...EXTRA], W: [...WAVES, ...EXTRA] };   // each pane's lines
const tfName = m => m >= 60 ? `${m / 60}h` : `${m}m`;
const LON_KEY = 'nsb.rdx.lines';
const LON = (() => { let v = {}; try { v = JSON.parse(localStorage.getItem(LON_KEY)) || {}; } catch (e) {} const o = {};
  for (const [p, ls] of Object.entries(PL)) for (const x of ls) { const k = p + x.tf; o[k] = typeof v[k] === 'boolean' ? v[k] : !x.extra; } return o; })();
const PBR = { lr: 27, e1: 27, e2: 34, slots: [{ tf: 3, up: '#66BB6A', dn: '#E57373', w: 2 }, { tf: 9, up: '#2E7D32', dn: '#C62828', w: 3 }],
  avgUp: '#2962ff', avgDn: '#9c27b0', nc: ['#FFEB3B', '#FFF59D', '#B2EBF2', '#00E5FF'], zero: '#b0b0b0',
  shade: { 1: 'rgba(63, 191, 127, 0.13)', '-1': 'rgba(232, 96, 76, 0.13)' }, band: { 1: '#3FBF7F', '-1': '#E8604C' } };
const MACD_ZERO = '#787b86';
// the signal's ten conditions: each > 0 counts for LONG, < 0 for SHORT (owner 05/12/2026). Blink at 9 of 10 (his "90% ready"),
// a star at the candle close where all ten are first met
const SIG = [
  { name: 'wave 9m', v: (R, j) => R.wave[9][j] }, { name: 'wave 5m', v: (R, j) => R.wave[5][j] }, { name: 'wave 3m', v: (R, j) => R.wave[3][j] },
  { name: 'MACD 9m', v: (R, j) => R.macd[9][j] }, { name: 'MACD 5m', v: (R, j) => R.macd[5][j] }, { name: 'MACD 3m', v: (R, j) => R.macd[3][j] },
  { name: 'net vs 3m avg', v: (R, j) => R.nc[j] - R.slot[3].v[j] }, { name: 'net vs 9m avg', v: (R, j) => R.nc[j] - R.slot[9].v[j] },
  { name: 'MACD 2m', v: (R, j) => R.macd[2][j] }, { name: 'MACD 1m', v: (R, j) => R.macd[1][j] }].map(c => ({ ...c, v: (R, j) => { const x = c.v(R, j); return ok(x) ? Math.sign(x) : 0; } }));
const READY = SIG.length - 1;
// the idea trade (owner 05/12/2026, ideation: "after a star appears...we can draw a line for the entry and then until the speedo goes to
// another lower number..we can continue in the trade", "lets go with 7 to exit"; house rules kept out for now): in at the star candle's
// close, out at the first candle close where that side's count is 7 or less. Display only, not a tested rule.
const EXIT_AT = 7;   // the window the star-order MFE / MAE is measured over: until that side's count falls to 7 or less
const EXITS = [9, 8, 7, 6, 5];   // the header's comparison (owner 05/12/2026: "use this space to provide insights on prior data")
const STAR = { 1: '#3FBF7F', '-1': '#E8604C' };
const PREFIX_H = 45 * 24;          // hours of hourly candles before the 1-minute window (the 1D / 4h EMAs and EMA 601 warm up on them)
const C = { bg: '#0a0d12', grid: '#121821', text: '#7d899b', line: '#1c2430', up: '#2bb68a', down: '#f0555f', cross: 'rgba(232, 238, 246, 0.85)', label: '#283240' };

// ---- the CME clock (bars of tf minutes from the 17:00 Chicago open; 1D = the CME day) -----------------------------------------
const CODES = new WeakMap();
function codes(t, tf) {
  let m = CODES.get(t); if (!m) { m = {}; CODES.set(t, m); }
  if (m[tf]) return m[tf];
  const k = new Int32Array(t.length); let prev = null, b = -1;
  for (let i = 0; i < t.length; i++) {
    const d0 = NsbCme.day0(t[i]), key = NsbCme.dayNo(t[i]) * 100000 + Math.floor((t[i] - d0) / MIN / tf);
    if (key !== prev) { b++; prev = key; }
    k[i] = b;
  }
  return (m[tf] = k);
}
function ema(x, n) { const a = 2 / (n + 1), o = new Float64Array(x.length); let s = NaN;
  for (let i = 0; i < x.length; i++) { const v = x[i]; if (!isNaN(v)) s = isNaN(s) ? v : a * v + (1 - a) * s; o[i] = s; } return o; }
function barCloses(t, c, tf) { const k = codes(t, tf), nb = k.length ? k[k.length - 1] + 1 : 0, cl = new Float64Array(nb).fill(NaN);
  for (let i = 0; i < t.length; i++) cl[k[i]] = c[i]; return { k, cl }; }
// live EMA(n) of tf bars at every minute (the last CLOSED bar's EMA stepped with this minute's close) and that closed EMA
function emaLive(t, c, tf, n) {
  const { k, cl } = barCloses(t, c, tf), e = ema(cl, n), a = 2 / (n + 1), v = new Float64Array(t.length), p = new Float64Array(t.length);
  for (let i = 0; i < t.length; i++) { const q = k[i] > 0 ? e[k[i] - 1] : NaN; p[i] = q; v[i] = a * c[i] + (1 - a) * q; }
  return { v, p };
}
function macdLive(t, c, tf) {   // MACD 12/26 and its signal 9, live
  const { k, cl } = barCloses(t, c, tf), f = ema(cl, 12), s = ema(cl, 26), mb = new Float64Array(cl.length);
  for (let b = 0; b < cl.length; b++) mb[b] = f[b] - s[b];
  const g = ema(mb, 9), m = new Float64Array(t.length), sg = new Float64Array(t.length);
  for (let i = 0; i < t.length; i++) {
    const b = k[i]; if (b === 0) { m[i] = sg[i] = NaN; continue; }
    const x = (2 / 13 * c[i] + 11 / 13 * f[b - 1]) - (2 / 27 * c[i] + 25 / 27 * s[b - 1]);
    m[i] = x; sg[i] = isNaN(g[b - 1]) ? NaN : 0.2 * x + 0.8 * g[b - 1];
  }
  return { m, sg };
}
const LR = L => ({ sx: L * (L - 1) / 2, sxx: (L - 1) * L * (2 * L - 1) / 6 });
function lrEnd(y, i, L) {   // Pine ta.linreg(y, L, 0) at i
  if (i < L - 1) return NaN; const { sx, sxx } = LR(L); let sy = 0, sxy = 0;
  for (let k = 0; k < L; k++) { const v = y[i - L + 1 + k]; if (isNaN(v)) return NaN; sy += v; sxy += k * v; }
  const b = (L * sxy - sx * sy) / (L * sxx - sx * sx); return (sy - b * sx) / L + b * (L - 1);
}
function lrArr(y, L) { const o = new Float64Array(y.length); for (let i = 0; i < y.length; i++) o[i] = lrEnd(y, i, L); return o; }

// ---- every indicator of the layout on one series --------------------------------------------------------------------------
// S: { t, o, h, l, c (Float64Array), n1: first index of the 1-minute part, tick: the waves' unit (MNQ 0.25 pts; a basket: its
// level / 10000, basis points) }. Returns the 1-minute part's arrays (index 0 = S.n1).
function compute(S) {
  const { t, c } = S, n = t.length, n1 = S.n1, N = n - n1, cut = a => a.subarray(n1);
  const R = { N, t: cut(t), o: cut(S.o), h: cut(S.h), l: cut(S.l), c: cut(c) };
  // Magic MA
  const e1 = emaLive(t, c, MAGIC.tf, MAGIC.l1), e2 = emaLive(t, c, MAGIC.tf, MAGIC.l2), e5 = emaLive(t, c, MAGIC.tf, MAGIC.l5);
  const colOf = (e, i) => { const d = e.v[i] > e.p[i] ? 1 : e.v[i] < e.p[i] ? -1 : 0, a = e1.v[i], f = e5.v[i];
    return d > 0 && a > f ? MAGIC.up : d < 0 && a > f ? MAGIC.upRev : d < 0 && a < f ? MAGIC.down : d > 0 && a < f ? MAGIC.downRev : MAGIC.flat; };
  const e8 = {}; for (const tf of [...MAGIC.max, ...MAGIC.mid, ...MAGIC.entry]) e8[tf] = emaLive(t, c, tf, 8).v;
  const mean = (tfs, i) => tfs.reduce((s, tf) => s + e8[tf][i], 0) / tfs.length;
  const fs = {}; for (const [tfs, [f, s]] of [[MAGIC.max, MAGIC.maxFS], [MAGIC.mid, MAGIC.midFS]]) for (const tf of tfs) fs[tf] = [emaLive(t, c, tf, f).v, emaLive(t, c, tf, s).v];
  R.ma1 = new Float64Array(N); R.ma2 = new Float64Array(N); R.mid = new Float64Array(N); R.ma1c = []; R.ma2c = []; R.midc = [];
  R.tint = new Int8Array(N); R.maxSt = []; R.midSt = [];
  for (let j = 0; j < N; j++) {
    const i = j + n1;
    R.ma1[j] = e1.v[i]; R.ma2[j] = e2.v[i]; R.ma1c[j] = colOf(e1, i); R.ma2c[j] = colOf(e2, i);
    const X = mean(MAGIC.max, i), M = mean(MAGIC.mid, i), E = mean(MAGIC.entry, i), side = M > X ? 1 : M < X ? -1 : 0;
    R.mid[j] = M;
    (R.midN || (R.midN = new Int8Array(N)))[j] = side === 1 ? (E > M ? 2 : E > X ? 1 : 0) : side === -1 ? (E < M ? -2 : E < X ? -1 : 0) : 0;
    R.midc[j] = side === 1 ? (E > M ? MAGIC.stk.bull : E > X ? MAGIC.stk.shallow : MAGIC.stk.deep)
              : side === -1 ? (E < M ? MAGIC.stk.bear : E < X ? MAGIC.stk.shallow : MAGIC.stk.deep) : MAGIC.stk.flat;
    let pu = true, pd = true, su = true, sd = true;
    const st = tf => { const e = e8[tf][i], [f, s] = fs[tf]; const p = c[i];
      const pv = !ok(e) ? 2 : p > e ? 1 : p < e ? -1 : 0, sv = !ok(f[i]) || !ok(s[i]) ? 2 : f[i] > s[i] && p > f[i] ? 1 : f[i] < s[i] && p < f[i] ? -1 : 0;
      if (pv !== 1) pu = false; if (pv !== -1) pd = false; if (sv !== 1) su = false; if (sv !== -1) sd = false; return pv; };
    R.maxSt[j] = MAGIC.max.map(st); R.midSt[j] = MAGIC.mid.map(st);
    R.tint[j] = pu && su ? 1 : pd && sd ? -1 : 0;
  }
  // MACDs (pane 1 and 2) and the trend states
  const mac = {}; for (const tf of new Set([...MACD_A.map(x => x.tf), ...MACD_B.map(x => x.tf), ...EXTRA.map(x => x.tf), ...SET1.a, SET1.ref, ...SET2.a, SET2.ref])) mac[tf] = macdLive(t, c, tf);
  R.macd = {}; for (const tf in mac) R.macd[tf] = cut(mac[tf].m);
  const tier = (as, ref, i) => {
    const ms = as.map(tf => mac[tf].m[i]), m = mac[ref].m[i], s = mac[ref].sg[i];
    if (![...ms, m, s].every(ok)) return 0;
    const all = [...ms, m], up = all.every(x => x > s), dn = all.every(x => x < s), pos = all.every(x => x > 0), neg = all.every(x => x < 0);
    return up ? (pos && s > 0 ? 3 : pos && s < 0 ? 2 : 1) : dn ? (neg && s < 0 ? -3 : neg && s > 0 ? -2 : -1) : 0;
  };
  R.set1 = new Int8Array(N); R.set2 = new Int8Array(N);
  for (let j = 0; j < N; j++) { R.set1[j] = tier(SET1.a, SET1.ref, j + n1); R.set2[j] = tier(SET2.a, SET2.ref, j + n1); }
  // waves 21/47
  R.wave = {};
  for (const w of [...WAVES, ...EXTRA]) { const a = emaLive(t, c, w.tf, 21).v, b = emaLive(t, c, w.tf, 47).v, o = new Float64Array(N);
    for (let j = 0; j < N; j++) { const i = j + n1; o[j] = (a[i] - b[i]) / (typeof S.tick === 'function' ? S.tick(i) : S.tick); } R.wave[w.tf] = o; }
  // RDX PBR on the 1-minute part
  const tt = R.t, cc = R.c, day = Int32Array.from(tt, x => NsbCme.dayNo(x));
  const nc = new Float64Array(N); let ref = cc[0]; R.refP = new Float64Array(N);
  for (let j = 0; j < N; j++) { if (j && day[j] !== day[j - 1]) ref = cc[j - 1]; nc[j] = (cc[j] / ref - 1) * 100; R.refP[j] = day[j] === day[0] ? NaN : ref; }   // (the prior close: none on the first loaded day)
  const avg = ema(ema(lrArr(nc, PBR.lr), PBR.e1), PBR.e2);
  R.nc = nc; R.avg = avg; R.slot = {};
  const k1 = 2 / (PBR.e1 + 1), k2 = 2 / (PBR.e2 + 1);
  for (const s of PBR.slots) {
    const k = codes(tt, s.tf), nb = N ? k[N - 1] + 1 : 0, cl = new Float64Array(nb), d0 = new Int32Array(nb), rb = new Float64Array(nb);
    for (let j = 0; j < N; j++) { cl[k[j]] = cc[j]; if (j === 0 || k[j] !== k[j - 1]) d0[k[j]] = day[j]; }
    const nbv = new Float64Array(nb); let r = cl[0];
    for (let b = 0; b < nb; b++) { if (b && d0[b] !== d0[b - 1]) r = cl[b - 1]; rb[b] = r; nbv[b] = (cl[b] / r - 1) * 100; }
    const a1 = ema(lrArr(nbv, PBR.lr), PBR.e1), a2 = ema(a1, PBR.e2), v = new Float64Array(N), p = new Float64Array(N), win = new Float64Array(PBR.lr);
    for (let j = 0; j < N; j++) {
      const b = k[j]; p[j] = b > 0 ? a2[b - 1] : NaN;
      if (b < PBR.lr) { v[j] = NaN; continue; }
      for (let q = 0; q < PBR.lr - 1; q++) win[q] = nbv[b - PBR.lr + 1 + q];
      win[PBR.lr - 1] = (cc[j] / rb[b] - 1) * 100;
      const a1L = k1 * lrEnd(win, PBR.lr - 1, PBR.lr) + (1 - k1) * a1[b - 1];
      v[j] = k2 * a1L + (1 - k2) * a2[b - 1];
    }
    R.slot[s.tf] = { v, p };
  }
  R.ncCol = []; R.pbrT = new Int8Array(N); R.rev = new Int8Array(N);
  for (let j = 0; j < N; j++) {
    const avs = [avg[j], ...PBR.slots.map(s => R.slot[s.tf].v[j])].filter(ok), above = avs.filter(a => nc[j] > a).length;
    R.ncCol[j] = !avs.length ? PBR.nc[1] : above === avs.length ? PBR.nc[3] : above === 0 ? PBR.nc[0] : above * 2 > avs.length ? PBR.nc[2] : PBR.nc[1];
    const avUp = j > 0 && avg[j] > avg[j - 1];
    const sl = PBR.slots.map(s => { const { v, p } = R.slot[s.tf]; return ok(v[j]) ? (v[j] >= (ok(p[j]) ? p[j] : v[j]) ? 1 : -1) : 0; });
    R.pbrT[j] = avUp && sl.every(x => x === 1) ? 1 : !avUp && j > 0 && sl.every(x => x === -1) ? -1 : 0;
  }
  // his signal (owner 05/12/2026: "1/2m macd when we are in full up or down trend"; full trend = "9 5 3 waves and macd conditions in
  // our indicators + if 1m net change % above or below the 3 and 9 nt ch avg lines"): ten conditions per side, each its sign
  R.sigL = new Int8Array(N); R.sigS = new Int8Array(N); R.star = new Int8Array(N);
  const conds = j => SIG.map(c => c.v(R, j));
  for (let j = 0; j < N; j++) {
    let l = 0, s = 0; for (const v of conds(j)) { if (v > 0) l++; else if (v < 0) s++; }
    R.sigL[j] = l; R.sigS[j] = s;
    if (j && l === SIG.length && R.sigL[j - 1] < SIG.length) R.star[j] = 1;
    else if (j && s === SIG.length && R.sigS[j - 1] < SIG.length) R.star[j] = -1;
  }
  R.conds = conds;
  // the idea trades: { i0, side, p0, i1 (null while open), p1 } for an exit number; the drawn set is EXIT_AT's, the header compares them all
  const tradesAt = ex => { const out = []; let open = null;
    for (let j = 0; j < N; j++) {
      if (open) { const n = open.side > 0 ? R.sigL[j] : R.sigS[j]; if (n <= ex) { open.i1 = j; open.p1 = R.c[j]; open = null; continue; } }
      if (!open && R.star[j]) { open = { i0: j, side: R.star[j], p0: R.c[j], i1: null, p1: null }; out.push(open); }
    }
    return out; };
  R.trades = tradesAt(EXIT_AT);
  R.tstats = {};
  for (const ex of EXITS) { const T = (ex === EXIT_AT ? R.trades : tradesAt(ex)).filter(t => t.i1 !== null && t.i1 < N - 1);   // closed trades only
    const pts = T.map(t => (t.p1 - t.p0) * t.side), pct = T.map(t => (t.p1 - t.p0) * t.side / t.p0 * 100);
    // MFE / MAE (owner 05/12/2026: "or even mfe mae"): the furthest each trade went its way and against it, from the entry close to the exit
    const fe = T.map(t => { let up = 0, dn = 0; for (let j = t.i0 + 1; j <= t.i1; j++) { const a = t.side > 0 ? R.h[j] - t.p0 : t.p0 - R.l[j], b = t.side > 0 ? t.p0 - R.l[j] : R.h[j] - t.p0; if (a > up) up = a; if (b > dn) dn = b; } return [up, dn]; });
    R.tstats[ex] = { n: T.length, wins: pts.filter(x => x > 0).length, pts: pts.reduce((a, b) => a + b, 0), pct: pct.reduce((a, b) => a + b, 0),
      best: pts.length ? Math.max(...pts) : 0, worst: pts.length ? Math.min(...pts) : 0, mins: T.length ? T.reduce((a, t) => a + (R.t[t.i1] - R.t[t.i0]) / MIN, 0) / T.length : 0,
      mfe: fe.length ? fe.reduce((a, x) => a + x[0], 0) / fe.length : 0, mae: fe.length ? fe.reduce((a, x) => a + x[1], 0) / fe.length : 0,
      mfeMed: fe.length ? fe.map(x => x[0]).sort((a, b) => a - b)[fe.length >> 1] : 0, maeMed: fe.length ? fe.map(x => x[1]).sort((a, b) => a - b)[fe.length >> 1] : 0 }; }
  R.days = Math.min(5, new Set(Array.from(R.t, x => NsbCme.dayNo(x))).size - 1);
  // each CME day's Globex open (18:00 ET): the open of its first minute, for days that start inside the loaded minutes
  R.gx = new Float64Array(N).fill(NaN);
  for (let j = 0, k0 = 0; j < N; j++) {
    if (j === 0 || NsbCme.dayNo(R.t[j]) !== NsbCme.dayNo(R.t[j - 1])) k0 = R.t[j] - NsbCme.day0(R.t[j]) < 5 * MIN ? j : -1;
    if (k0 >= 0) R.gx[j] = R.o[k0];
  }
  // CONTEXT TRADES (owner 05/12/2026: "apply ur analytics in only plotting the trades that fit ur rules on the mnq chart"). The lab's
  // context study (notes/rdx_stars/RDX_STAR_CONTEXT_2026-12-05.md: chosen on 2025, held up on 2026 for MNQ only): a star counts when 5 of
  // these 6 are with it - price on its side of the Globex open; the PBR 3m average on its side of 0; Magic EMA 8 and EMA 21 in its colour
  // (green long / red short); price on its side of the 5m EMA 601; price not within 20% of the day's extreme (its low for a short, high
  // for a long). Trade: the star's close, one at a time, no entry 15:30-18:00 ET; stop 0.12 x the last 10 CME days' average range; out at
  // the first close with that side's count <= 7, at 15:35 ET, or at the stop. No target (targets cut the winners).
  R.ctx = null;
  if (S.sym === 'MNQ') {
    const dn = Int32Array.from(R.t, x => NsbCme.dayNo(x)), rngOf = new Map();
    for (let i = 0; i < t.length; i++) { const d = NsbCme.dayNo(t[i]), q = rngOf.get(d); if (q) { if (S.h[i] > q[0]) q[0] = S.h[i]; if (S.l[i] < q[1]) q[1] = S.l[i]; q[3] = c[i]; } else rngOf.set(d, [S.h[i], S.l[i], S.o[i], c[i]]); }
    const dlist = [...rngOf.keys()].sort((a, b) => a - b), r10 = new Map();
    dlist.forEach((d, k) => { if (k >= 10) { let sm = 0; for (let q = k - 10; q < k; q++) { const r = rngOf.get(dlist[q]); sm += r[0] - r[1]; } r10.set(d, sm / 10); } });
    const e601 = e5.v.subarray(n1), dh = new Float64Array(N), dl = new Float64Array(N), go = new Float64Array(N);
    for (let j = 0; j < N; j++) { const nd = j === 0 || dn[j] !== dn[j - 1];
      go[j] = nd ? R.o[j] : go[j - 1]; dh[j] = nd ? R.h[j] : Math.max(dh[j - 1], R.h[j]); dl[j] = nd ? R.l[j] : Math.min(dl[j - 1], R.l[j]); }
    const s3 = R.slot[3].v, score = new Int8Array(N).fill(-1), tr = []; let busy = -1;
    R.ctxAt = (j, sd) => { const p = R.c[j], gx = ok(R.gx[j]) ? R.gx[j] : go[j], ext = dh[j] > dl[j] ? (sd > 0 ? p - dl[j] : dh[j] - p) / (dh[j] - dl[j]) : 0, rr = r10.get(dn[j]);
      return { p, gx, rr, dh: dh[j], dl: dl[j], since: R.t[j] - NsbCme.day0(R.t[j]),
        fl: [['price on its side of the Globex open', (p - gx) * sd > 0], ['PBR 3m average on its side of 0', s3[j] * sd > 0],
             ['Magic EMA 8 ' + (sd > 0 ? 'green' : 'red'), R.ma1c[j] === (sd > 0 ? MAGIC.up : MAGIC.down)], ['Magic EMA 21 ' + (sd > 0 ? 'green' : 'red'), R.ma2c[j] === (sd > 0 ? MAGIC.up : MAGIC.down)],
             ['price on its side of the 5m EMA 601', (p - e601[j]) * sd > 0], ['not at the day\'s ' + (sd > 0 ? 'low' : 'high') + ' (20%)', ext > 0.2]] }; };
    for (let j = 1; j < N; j++) {
      const sd = R.star[j]; if (!sd) continue;
      const p = R.c[j], gx = ok(R.gx[j]) ? R.gx[j] : go[j], ext = dh[j] > dl[j] ? (sd > 0 ? p - dl[j] : dh[j] - p) / (dh[j] - dl[j]) : 0;   // (fixed 05/12: was mirrored vs the lab)
      const fl = [(p - gx) * sd > 0, s3[j] * sd > 0, R.ma1c[j] === (sd > 0 ? MAGIC.up : MAGIC.down), R.ma2c[j] === (sd > 0 ? MAGIC.up : MAGIC.down),
                  (p - e601[j]) * sd > 0, ext > 0.2];
      score[j] = fl.filter(Boolean).length;
      const rr = r10.get(dn[j]), since = R.t[j] - NsbCme.day0(R.t[j]);
      if (score[j] < 5 || j <= busy || !rr || since >= 21.5 * HOUR) continue;
      const stop = 0.12 * rr, sp = p - sd * stop, T = { i0: j, side: sd, p0: p, stop: sp, score: score[j], flags: fl, i1: null, p1: null, why: '' };
      for (let k = j + 1; k < N; k++) {
        if ((sd > 0 ? R.l[k] <= sp : R.h[k] >= sp)) { T.i1 = k; T.p1 = sp; T.why = 'stop'; break; }
        if ((sd > 0 ? R.sigL[k] : R.sigS[k]) <= EXIT_AT) { T.i1 = k; T.p1 = R.c[k]; T.why = '≤7'; break; }
        if (dn[k] !== dn[j] || R.t[k] - NsbCme.day0(R.t[k]) >= 21.5 * HOUR + 5 * MIN) { T.i1 = k; T.p1 = R.c[k]; T.why = '15:35'; break; }
      }
      tr.push(T); busy = T.i1 === null ? N : T.i1;
    }
    // BRACKET FORECAST (owner 05/12/2026: "brackets forecast - max risk per micro max tp per micro ... indicators and price position relative
    // to globex and other key market opens like tokyo london etc..previous 5/10/15 day open levels and HLC"): the lab's quantile model
    // (data/rdx/bracket_model.json, Backtest/rdx_stars/bracket_export.py) on the trade's 34 entry readings -> heat (8 in 10 trades stayed
    // inside it, 2026 test 77%) and run (6 in 10 reached it, 58%), in points; it RANKS trades (heat thirds $54 / $74 / $117) - for size, not a rule.
    R._brk = () => { if (!BRK.m) return;   // run at the end of compute (needs the star order)
      const em = j => { const m = Math.round((R.t[j] - NsbCme.day0(R.t[j])) / MIN); return (18 * 60 + m) % 1440; };
      const openAt = new Map();   // dayNo -> { 60: tokyo, 540: london, 930: ny } open prices
      for (let j = 0; j < N; j++) { const m = Math.round((R.t[j] - NsbCme.day0(R.t[j])) / MIN); if (m === 60 || m === 540 || m === 930) { const q = openAt.get(dn[j]) || {}; if (!(m in q)) q[m] = [R.o[j], j]; openAt.set(dn[j], q); } }
      const st9 = j => { const m = R.macd[9][j], w = R.wave[9][j]; return m > 0 && w > 0 ? 1 : m < 0 && w < 0 ? -1 : 0; };
      const flipAt = new Int32Array(N); for (let j = 1, f = 0; j < N; j++) { const a = st9(j); if (a !== st9(j - 1) && a !== 0) f = j; flipAt[j] = f; }
      const code = (e, i) => { const d = e.v[i] > e.p[i] ? 1 : e.v[i] < e.p[i] ? -1 : 0, a = e1.v[i], f = e5.v[i]; return d > 0 && a > f ? 2 : d < 0 && a > f ? 1 : d < 0 && a < f ? -2 : d > 0 && a < f ? -1 : 0; };
      const lvl = (d, n, k) => { const i0 = dlist.indexOf(d); if (i0 < n) return NaN; if (k === 'O') return rngOf.get(dlist[i0 - n])[2]; if (k === 'C') return rngOf.get(dlist[i0 - 1])[3];
        let v = k === 'H' ? -Infinity : Infinity; for (let q = i0 - n; q < i0; q++) { const r = rngOf.get(dlist[q]); v = k === 'H' ? Math.max(v, r[0]) : Math.min(v, r[1]); } return v; };
      for (const T of tr) {
        const j = T.i0, sd = T.side, p = R.c[j], rr = r10.get(dn[j]), i = j + n1, rel = x => ok(x) ? (p - x) * sd / rr : 0, op0 = openAt.get(dn[j]) || {}, op = Object.fromEntries(Object.entries(op0).filter(([k, v]) => v[1] <= j).map(([k, v]) => [k, v[0]])), hm = em(j);   // only opens already printed (no look-ahead)
        const cv = R.conds(j - 1), trig2 = cv[8] !== sd ? 1 : 0;
        const f = { side: sd, score: T.score, rank: R.rank ? R.rank[j] : -1, trig2, st9: st9(j) * sd, c8: code(e1, i) * sd, mid: (R.midN ? R.midN[j] : 0) * sd, tint: R.tint[j] * sd,
          e601: (p - e601[j]) * sd / rr, s3: s3[j] * sd, age9: (R.t[j] - R.t[flipAt[j]]) / MIN, ext: dh[j] > dl[j] ? (sd > 0 ? p - dl[j] : dh[j] - p) / (dh[j] - dl[j]) : 0,
          rng_x: (dh[j] - dl[j]) / rr, hm: hm / 60, g_open: rel(ok(R.gx[j]) ? R.gx[j] : go[j]),
          tokyo: op[60] !== undefined ? rel(op[60]) : 0, london: op[540] !== undefined ? rel(op[540]) : 0, nyo: op[930] !== undefined ? rel(op[930]) : 0,
          tok_seen: op[60] !== undefined ? 1 : 0, lon_seen: op[540] !== undefined ? 1 : 0, ny_seen: op[930] !== undefined ? 1 : 0 };
        for (const n of [1, 5, 10, 15]) for (const k of ['H', 'L', 'O']) f[`d_${k}${n}`] = rel(lvl(dn[j], n, k));
        f.d_C1 = rel(lvl(dn[j], 1, 'C'));
        const x = BRK.m.features.map(k => f[k]);
        T.heat = brkPredict(BRK.m.stop, x) * BRK.m.stop_scale * rr; T.run = brkPredict(BRK.m.tp, x) * BRK.m.tp_scale * rr; T.feat = f;
      }
    };
    R.ctx = { score, trades: tr };
  }
  // REVERSAL (owner 05/12/2026: "if the 9m macd and the 9m wave flip to one side.. that is a reversal ... remove the pbr definition"):
  // both above 0 = up side, both below = down side; a mark at the minute the pair lands on the other side from the last one
  let side = 0;
  for (let j = 0; j < N; j++) {
    const m = R.macd[9][j], w = R.wave[9][j], now = m > 0 && w > 0 ? 1 : m < 0 && w < 0 ? -1 : 0;
    if (now && now !== side) { if (side) R.rev[j] = now; side = now; }
  }
  // each star's order in its trend (owner 05/12/2026: "the ideal expected value in points for each star entry - i.e. first star after change
  // of trend ...2nd 3rd..4th based on a previous 5 days MFE MAE data"): the trend = the 9m MACD + 9m wave side (the reversal's); stars of
  // that side numbered from the reversal (#1, #2, #3, #4+), a star against it 0; before the first reversal in the loaded days: unknown (-1).
  // Each star held on its own to the drawn exit (count <= EXIT_AT): its MFE, MAE and result
  R.rank = new Int8Array(N).fill(-1); R.rankStats = {};
  { let tr = 0, seen = false, n = 0;
    for (let j = 0; j < N; j++) {
      const m = R.macd[9][j], w = R.wave[9][j], now = m > 0 && w > 0 ? 1 : m < 0 && w < 0 ? -1 : 0;
      if (R.rev[j]) { seen = true; n = 0; }
      if (now) tr = now;
      if (!R.star[j]) continue;
      R.rank[j] = !seen ? -1 : R.star[j] !== tr ? 0 : Math.min(4, ++n);
    }
    const lastDn = NsbCme.dayNo(R.t[N - 1]);
    for (let j = 0; j < N; j++) {
      if (!R.star[j] || R.rank[j] < 0) continue;
      if (NsbCme.dayNo(R.t[j]) <= lastDn - 5) continue;   // the prior 5 trading days only (owner 05/12/2026)
      const sd = R.star[j], p0 = R.c[j]; let up = 0, dn = 0, k = j + 1, done = false;
      for (; k < N - 1; k++) { const a = sd > 0 ? R.h[k] - p0 : p0 - R.l[k], b = sd > 0 ? p0 - R.l[k] : R.h[k] - p0; if (a > up) up = a; if (b > dn) dn = b;
        if ((sd > 0 ? R.sigL[k] : R.sigS[k]) <= EXIT_AT) { done = true; break; } }
      if (!done) continue;   // still open: not counted
      const q = R.rankStats[R.rank[j]] || (R.rankStats[R.rank[j]] = { n: 0, mfe: 0, mae: 0, res: 0, wins: 0, ups: [], dns: [] });
      const res = (R.c[k] - p0) * sd; q.n++; q.mfe += up; q.mae += dn; q.res += res; if (res > 0) q.wins++; q.ups.push(up); q.dns.push(dn);
      (q.at || (q.at = [])).push([j, k]);
      // how long the 10/10 lasts (owner 05/12/2026: "how long does it take for it to go back to say 8 or 7 stars"): minutes to the first close
      // at 8 or less, and at 7 or less
      { let k8 = k; for (let m = j + 1; m <= k; m++) if ((sd > 0 ? R.sigL[m] : R.sigS[m]) <= 8) { k8 = m; break; }
        (q.t8 || (q.t8 = [])).push((R.t[k8] - R.t[j]) / MIN); (q.t7 || (q.t7 = [])).push((R.t[k] - R.t[j]) / MIN); }
    }
    // the callouts' suggestions (owner 05/12/2026: "callouts over the 1 2 3 4 of their dynamic 5 day MFE MAE and recommended targets"):
    // target = the move 6 in 10 of that order's stars reached their way (the 40th percentile of MFE); stop = the room 8 in 10 stayed inside
    // (the 80th percentile of MAE)
    const qtl = (a, p) => { const b = a.slice().sort((x, y) => x - y); if (!b.length) return 0; const i = (b.length - 1) * p, lo = Math.floor(i); return b[lo] + (b[Math.min(b.length - 1, lo + 1)] - b[lo]) * (i - lo); };
    for (const q of Object.values(R.rankStats)) { q.mfe /= q.n; q.mae /= q.n; q.res /= q.n; q.tgt = qtl(q.ups, 0.4); q.stop = qtl(q.dns, 0.8);
      // TP80 (owner 05/12/2026: "a recommended TP which has the highest probability of hitting ... then it is upto me the trader to figure out
      // what leverage to use"): the largest target 8 in 10 of this order's stars reached BEFORE touching the suggested stop
      const best = q.at.map(([j, k]) => { const sd = R.star[j], p0 = R.c[j]; let up = 0;
        for (let m = j + 1; m <= k; m++) { const adv = sd > 0 ? p0 - R.l[m] : R.h[m] - p0, fav = sd > 0 ? R.h[m] - p0 : p0 - R.l[m];
          if (adv >= q.stop) break; if (fav > up) up = fav; }
        return up; });
      q.tp80 = qtl(best, 0.2); q.tp80hit = best.filter(x => x >= q.tp80).length / best.length;
      q.m8 = qtl(q.t8, 0.5); q.m7 = qtl(q.t7, 0.5); q.m8lo = qtl(q.t8, 0.25); q.m8hi = qtl(q.t8, 0.75); q.m7lo = qtl(q.t7, 0.25); q.m7hi = qtl(q.t7, 0.75); }
  }
  if (R._brk) R._brk();
  if (R.ctx && S.sym) try {   // the Day Guide page reads today's context trades + bracket forecasts from here (same browser)
    const d0 = NsbCme.day0(R.t[R.N - 1]), T = R.ctx.trades.filter(x => R.t[x.i0] >= d0).map(x => ({ t: R.t[x.i0], side: x.side, p0: x.p0, stop: x.stop, heat: x.heat || null, run: x.run || null,
      score: x.score, t1: x.i1 !== null ? R.t[x.i1] : null, p1: x.p1, why: x.why }));
    localStorage.setItem('nsb.rdx.ctx.' + S.sym, JSON.stringify({ at: Date.now(), day0: d0, trades: T }));
  } catch (e) { /* storage full or blocked */ }
  return R;
}

// ---- a column: the price chart and its four panes -------------------------------------------------------------------------
function chartOpts(main, showTime) {
  return {
    autoSize: true, handleScroll: main, handleScale: main,
    layout: { background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: main ? 13 : 11, fontFamily: '"IBM Plex Mono", ui-monospace, Consolas, monospace', attributionLogo: false },
    grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
    rightPriceScale: { borderColor: C.line, minimumWidth: 70 },
    timeScale: { visible: showTime, borderColor: C.line, timeVisible: true, secondsVisible: false, rightOffset: 4, minBarSpacing: 0.05,
      tickMarkFormatter: (t, type) => { const z = zp(t * 1000); return type < 3 ? `${z.d} ${MON[z.mo]}` : `${z.hh}:${z.mm}`; } },
    localization: { timeFormatter: t => { const z = zp(t * 1000); return `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm} ${TZ}`; } },
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal,
      vertLine: { color: C.cross, style: LightweightCharts.LineStyle.Dashed, labelBackgroundColor: C.label },
      horzLine: { color: C.cross, style: LightweightCharts.LineStyle.Dashed, labelBackgroundColor: C.label, visible: main, labelVisible: main } },
  };
}
// three thin rows along the price chart's foot: Set 1, Set 2, PBR trend (his tints and ribbons, quieter)
class Strip {
  constructor(chart, count, rows) { this.chart = chart; this.count = count; this.rows = rows; this.runs = [];
    this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const n = this.count(), ts = this.chart().timeScale(), out = [];
    const x0 = n ? ts.logicalToCoordinate(0) : null, x1 = n ? ts.logicalToCoordinate(1) : null, r = n ? ts.getVisibleLogicalRange() : null;
    if (x0 !== null && x1 !== null && r) {
      const step = x1 - x0, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(n - 1, Math.ceil(r.to) + 1);
      this.rows.forEach((fn, row) => {
        let i = lo, s = lo <= hi ? fn(lo) : null;
        for (let j = lo + 1; j <= hi + 1; j++) { const q = j <= hi ? fn(j) : undefined; if (q === s) continue; if (s) out.push([x0 + (i - 0.5) * step, x0 + (j - 0.5) * step, row, s]); i = j; s = q; }
      });
    }
    this.runs = out;
  }
  render(target) {
    target.useBitmapCoordinateSpace(({ context: c, bitmapSize: size, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      const h = Math.round(3 * vr), gap = Math.round(1 * vr), nr = this.rows.length;
      for (const [l, r, row, color] of this.runs) {
        const a = Math.max(0, Math.round(l * hr)), b = Math.min(size.width, Math.round(r * hr));
        const y = size.height - (nr - row) * (h + gap);
        if (b > a) { c.fillStyle = color; c.fillRect(a, y, b - a, h); }
      }
    });
  }
}

// the stars: where the signal fired (closed candles only), under the low for LONG, over the high for SHORT
class Stars {
  constructor(col) { this.col = col; this.pts = []; this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.calls = []; if (!R) { this.pts = out; return; }
    const ts = c.main.timeScale(), r = c.mRange(ts.getVisibleLogicalRange()); if (!r) { this.pts = out; return; }
    const taken = R.ctx ? new Set(R.ctx.trades.map(x => x.i0)) : null;   // MNQ: only the context trades' stars (owner 05/12/2026)
    for (let j = Math.max(0, Math.floor(r.from)); j <= Math.min(R.N - 1, Math.ceil(r.to)); j++) {
      if (!c.closed(j) || !((R.star[j] && (!taken || taken.has(j))) || R.rev[j])) continue;
      const x = ts.logicalToCoordinate(c.mL(j)); if (x === null) continue;
      const lo = c.candles.priceToCoordinate(R.l[j]), hi = c.candles.priceToCoordinate(R.h[j]); if (lo === null || hi === null) continue;
      let below = lo + 10, above = hi - 10;   // marks stack away from the candle: below it for the up side, above for the down side
      const put = (up, glyph, color, size) => { const y = up ? below + size / 2 : above - size / 2; if (up) below += size + 2; else above -= size + 2; out.push([x, y, glyph, color, size]); };
      if (R.rev[j]) put(R.rev[j] > 0, '✕', R.rev[j] > 0 ? '#3FBF7F' : '#E8604C', 28);   // (bigger: owner 05/12/2026; no weakening dots)
      if (R.star[j] && (!taken || taken.has(j))) { put(R.star[j] > 0, '★', STAR[R.star[j]], 26);   // (bigger: owner 05/12/2026, "the stars are quite small")
        const rk = R.rank[j]; if (rk >= 1 && !taken) { const up = R.star[j] > 0, y = up ? below - 26 / 2 - 2 : above + 26 / 2 + 2; out.push([x + 19, y + (up ? 9 : -9), rk >= 4 ? '4+' : String(rk), '#e8eef6', 19]);   // (bigger: owner 05/12/2026)
          // the risk / reward suggestion from the entry (owner 05/12/2026: "draw the risk reward recommendation from the point of entry instead of
          // the callouts"): to the next star or 45 candles on, whichever is sooner
          const q = R.rankStats[Math.min(4, rk)];
          if (q && q.n >= 3) { let e = j + 1; while (e < R.N - 1 && e < j + 45 && !R.star[e]) e++;
            const x2 = ts.logicalToCoordinate(c.mL(e)), sd = R.star[j], p0 = R.c[j];
            const ye = c.candles.priceToCoordinate(p0), yt = c.candles.priceToCoordinate(p0 + sd * q.tgt), ys = c.candles.priceToCoordinate(p0 - sd * q.stop);
            const y80 = c.candles.priceToCoordinate(p0 + sd * (q.tp80 || 0));
            if (x2 !== null && ye !== null && yt !== null && ys !== null) this.calls.push({ x, x2, ye, yt, ys, y80, rk, q }); } } }
    }
    this.pts = out;
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g, mediaSize: ms }) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [x, y, glyph, color, size] of this.pts) { g.font = `bold ${size}px sans-serif`; g.strokeStyle = '#0a0d12'; g.lineWidth = 4; g.strokeText(glyph, x, y); g.fillStyle = color; g.fillText(glyph, x, y); }
      // the risk / reward suggestion from each numbered star's entry: green to the order's target, red to its stop, the label above
      const c = this.col, f = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(c.dig >= 2 ? 1 : c.dig);
      g.font = '600 14px "IBM Plex Mono", monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';   // (bigger: owner 05/12/2026)
      const calls = this.calls || [], labelled = new Set(); let lastLx = 1e9;
      for (let i = calls.length - 1; i >= 0; i--) { if (lastLx - calls[i].x > 320) { labelled.add(i); lastLx = calls[i].x; } }   // one label per cluster: the newest
      for (const [i, k] of calls.entries()) {
        const l = Math.min(k.x, k.x2), w = Math.max(6, Math.abs(k.x2 - k.x));
        g.fillStyle = 'rgba(63, 191, 127, .16)'; g.fillRect(l, Math.min(k.ye, k.yt), w, Math.abs(k.yt - k.ye));
        g.fillStyle = 'rgba(232, 96, 76, .16)'; g.fillRect(l, Math.min(k.ye, k.ys), w, Math.abs(k.ys - k.ye));
        g.lineWidth = 1.5; g.strokeStyle = '#3FBF7F'; g.beginPath(); g.moveTo(l, k.yt); g.lineTo(l + w, k.yt); g.stroke();
        g.strokeStyle = '#E8604C'; g.beginPath(); g.moveTo(l, k.ys); g.lineTo(l + w, k.ys); g.stroke();
        g.strokeStyle = 'rgba(232, 238, 246, .7)'; g.beginPath(); g.moveTo(l, k.ye); g.lineTo(l + w, k.ye); g.stroke();
        if (k.y80 !== null && k.q.tp80 > 0) {   // TP80: dashed, bright
          g.strokeStyle = '#7CFFB2'; g.lineWidth = 2; g.setLineDash([5, 3]); g.beginPath(); g.moveTo(l, k.y80); g.lineTo(l + w, k.y80); g.stroke(); g.setLineDash([]);
          if (labelled.has(i)) { const t8 = `TP80 ${f(k.q.tp80)}`, w8 = g.measureText(t8).width + 6; g.fillStyle = 'rgba(14, 19, 26, .85)'; g.fillRect(l + w + 3, k.y80 - 10, w8, 20); g.fillStyle = '#7CFFB2'; g.fillText(t8, l + w + 6, k.y80); } }
        if (!labelled.has(i)) continue;
        const rr = k.q.stop > 0 ? k.q.tgt / k.q.stop : 0, lab = `${k.rk >= 4 ? '#4+' : '#' + k.rk} R:R ${rr.toFixed(2)} · T ${f(k.q.tgt)} · S ${f(-k.q.stop)} · TP80 ${f(k.q.tp80 || 0)} · ≤8 ~${Math.round(k.q.m8)}m ≤7 ~${Math.round(k.q.m7)}m`;
        const tw = g.measureText(lab).width + 8, top = Math.min(k.yt, k.ys), lx = Math.max(2, Math.min(ms.width - tw - 2, l)), ly = Math.max(2, top - 23);
        g.fillStyle = 'rgba(14, 19, 26, .9)'; g.fillRect(lx, ly, tw, 20); g.fillStyle = '#FFD600'; g.fillText(lab, lx + 4, ly + 10);
      }
    });
  }
}

function sigChip(R, j) {   // the signal's count and what it waits for, at the hovered or newest minute (live on the forming candle)
  const l = R.sigL[j], s = R.sigS[j], side = l >= s ? 1 : -1, n = Math.max(l, s), all = SIG.length, cv = R.conds(j);
  const miss = SIG.filter((c, k) => cv[k] !== side).map(c => c.name);
  const word = side > 0 ? 'LONG' : 'SHORT', cls = n === all ? (side > 0 ? 'u' : 'd') : n === READY ? 'rdy' : 'z';
  const txt = n === all ? `★ ${word} ${n}/${all}` : `${word} ${n}/${all}` + (n === READY ? ` · waiting: ${miss[0]}` : '');
  const tip = `Signal: ${SIG.map(c => c.name).join(', ')} all above 0 = LONG (all below = SHORT); blink at ${READY}/${all}, star at the close where all ${all} are first met.` + (miss.length ? `\nNot yet ${word}: ${miss.join(', ')}` : '');
  return `<span class="chip sig ${cls}" title="${tip}">${txt}</span>`;
}
// the yellow Globex open line (owner 05/12/2026: "a yellow line on the price pane showing the globex open for every chart"): each
// CME day's 18:00 ET open, drawn across that day
class OpenLines {
  constructor(col) { this.col = col; this.segs = []; this.views = [{ zOrder: () => 'normal', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.segs = out; if (!R) return;
    const ts = c.main.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
    const x0 = ts.logicalToCoordinate(0), x1 = ts.logicalToCoordinate(1); if (x0 === null || x1 === null) return;
    const step = x1 - x0, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(c.nM() - 1, Math.ceil(r.to) + 1), gx = b => R.gx[c.mj(b)];
    const runs = (f, dst) => { let i = lo; while (i <= hi) { let j = i; const v = f(i); while (j + 1 <= hi && f(j + 1) === v) j++;
      if (ok(v)) { const y = c.candles.priceToCoordinate(v); if (y !== null) dst.push([x0 + (i - 0.5) * step, x0 + (j + 0.5) * step, y, v]); } i = j + 1; } };
    runs(gx, out); this.psegs = []; if (R.refP) runs(b => R.refP[c.mj(b)], this.psegs);   // + the prior CME session's close (owner 12/12/2026)
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g }) => {
      g.strokeStyle = '#FFD600'; g.lineWidth = 1.5; g.fillStyle = '#FFD600'; g.font = '10px "IBM Plex Mono", monospace'; g.textBaseline = 'bottom';
      for (const [a, b, y] of this.segs) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); if (b - a > 70) g.fillText('Globex open', a + 4, y - 2); }
      g.strokeStyle = '#FFFFFF'; g.fillStyle = '#FFFFFF'; g.lineWidth = 1; g.setLineDash([6, 4]);
      for (const [a, b, y] of this.psegs || []) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); if (b - a > 70) g.fillText('Prior close', a + 4, y - 2); }
      g.setLineDash([]);
    });
  }
}

// a light chime (owner 05/12/2026: "dont know if a light chime can go with it without annoying me"): one soft note when a blink has
// held for 5 s, a gentle two-note chime when a star lands at the close; at most one per chart a minute; the top bar's bell turns it
// on / off (kept in this browser). Made by the browser (no sound files); it can only sound after a first click on the page.
const CHIME = { on: (() => { try { return localStorage.getItem('nsb.rdx.chime') !== '0'; } catch (e) { return true; } })(), ac: null,
  // its volume (owner 05/12/2026: "chimes can be made louder or lower"): 0-100, 40 = as first set
  vol: (() => { try { const v = localStorage.getItem('nsb.rdx.chimevol'); return v === null ? 40 : Math.max(0, Math.min(100, +v)); } catch (e) { return 40; } })() };
function chime(kind) {
  if (!CHIME.on || !CHIME.vol) return;
  const k = CHIME.vol / 40;   // the volume slider
  try {
    const ac = CHIME.ac || (CHIME.ac = new AudioContext()); if (ac.state === 'suspended') ac.resume();
    const note = (f, at, dur, vol) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(Math.min(0.6, vol * k), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05); };
    if (kind === 'star') { note(659, 0, 0.9, 0.07); note(988, 0.16, 1.1, 0.06); } else note(880, 0, 0.6, 0.045);
  } catch (e) { /* no sound here: fine */ }
}
document.addEventListener('pointerdown', () => { if (CHIME.ac && CHIME.ac.state === 'suspended') CHIME.ac.resume(); }, { capture: true });

// the context trades on MNQ (owner 05/12/2026): the entry line from the star to the exit, the stop shaded red, the exit dot and the result
class CtxTrades {
  constructor(col) { this.col = col; this.items = []; this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.items = out; if (!R || !R.ctx) return;
    const ts = c.main.timeScale(), r = c.mRange(ts.getVisibleLogicalRange()); if (!r) return;
    for (const T of R.ctx.trades) {
      if (!c.closed(T.i0)) continue;
      const done = T.i1 !== null && c.closed(T.i1), i1 = done ? T.i1 : R.N - 1;
      if (i1 < r.from - 2 || T.i0 > r.to + 2) continue;
      const x0 = ts.logicalToCoordinate(c.mL(T.i0)), x1 = ts.logicalToCoordinate(c.mL(i1)), y = c.candles.priceToCoordinate(T.p0), ys = c.candles.priceToCoordinate(T.stop);
      if (x0 === null || x1 === null || y === null || ys === null) continue;
      const px = done ? T.p1 : R.c[R.N - 1], pts = (px - T.p0) * T.side;
      const yh = T.heat ? c.candles.priceToCoordinate(T.p0 - T.side * T.heat) : null, yr = T.run ? c.candles.priceToCoordinate(T.p0 + T.side * T.run) : null;
      out.push({ x0, x1, y, ys, yh, yr, heat: T.heat, run: T.run, ye: c.candles.priceToCoordinate(px), done, pts, usd: pts * 2, mins: Math.round((R.t[i1] - R.t[T.i0]) / MIN), why: T.why, score: T.score });
    }
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g }) => {
      for (const it of this.items) {
        const w = Math.max(4, it.x1 - it.x0), good = it.pts >= 0;
        g.fillStyle = 'rgba(232, 96, 76, .14)'; g.fillRect(it.x0, Math.min(it.y, it.ys), w, Math.abs(it.ys - it.y));
        g.strokeStyle = '#E8604C'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(it.x0, it.ys); g.lineTo(it.x0 + w, it.ys); g.stroke();
        g.strokeStyle = '#e8eef6'; g.setLineDash([6, 4]); g.lineWidth = 2; g.beginPath(); g.moveTo(it.x0, it.y); g.lineTo(it.x0 + w, it.y); g.stroke(); g.setLineDash([]);
        // the bracket forecast: heat (orange, 8 in 10 stayed inside) and run (cyan, 6 in 10 reached), dotted, over the trade's span
        if (it.yh !== null && it.yh !== undefined) { g.strokeStyle = '#FF9800'; g.lineWidth = 1.5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(it.x0, it.yh); g.lineTo(it.x0 + w, it.yh); g.stroke(); }
        if (it.yr !== null && it.yr !== undefined) { g.strokeStyle = '#00E5FF'; g.lineWidth = 1.5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(it.x0, it.yr); g.lineTo(it.x0 + w, it.yr); g.stroke(); }
        g.setLineDash([]);
        if (it.ye !== null) {
          g.strokeStyle = good ? '#3FBF7F' : '#E8604C'; g.lineWidth = 2; g.beginPath(); g.moveTo(it.x0 + w, it.y); g.lineTo(it.x0 + w, it.ye); g.stroke();
          g.fillStyle = good ? '#3FBF7F' : '#E8604C'; g.beginPath(); g.arc(it.x0 + w, it.ye, 5, 0, 7); g.fill();
        }
        const txt = `${it.done ? '' : 'LIVE '}${it.pts >= 0 ? '+' : '−'}${Math.abs(it.pts).toFixed(2)} pts · ${it.usd >= 0 ? '+' : '−'}$${Math.abs(it.usd).toFixed(0)} · ${it.mins}m${it.done ? ' · ' + it.why : ''} · ctx ${it.score}/6` + (it.heat ? ` · fcst heat $${(it.heat * 2).toFixed(0)} run $${(it.run * 2).toFixed(0)}` : '');
        g.font = '600 13px "IBM Plex Mono", monospace'; const tw = g.measureText(txt).width + 10, lx = it.x0 + w + 8, ly = (it.ye !== null ? it.ye : it.y) - 10;
        g.fillStyle = good ? 'rgba(20, 60, 45, .92)' : 'rgba(70, 25, 25, .92)'; g.fillRect(lx, ly, tw, 20);
        g.fillStyle = good ? '#7ee2b0' : '#ff9b8f'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(txt, lx + 5, ly + 10);
      }
    });
  }
}

// the idea trades on the price chart: a dashed entry line from the star to the exit (or to now while open), the exit mark and the result
class TradeLines {
  constructor(col) { this.col = col; this.items = []; this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.items = out; if (!R || !R.trades) return;
    const ts = c.main.timeScale(), r = c.mRange(ts.getVisibleLogicalRange()); if (!r) return;
    for (const t of R.trades) {
      if (!c.closed(t.i0)) continue;   // the star itself only at its close
      const done = t.i1 !== null && c.closed(t.i1), i1 = done ? t.i1 : R.N - 1;
      if (i1 < r.from - 2 || t.i0 > r.to + 2) continue;
      const x0 = ts.logicalToCoordinate(c.mL(t.i0)), x1 = ts.logicalToCoordinate(c.mL(i1)), y = c.candles.priceToCoordinate(t.p0);
      if (x0 === null || x1 === null || y === null) continue;
      const px = done ? t.p1 : R.c[R.N - 1], pts = (px - t.p0) * t.side, pct = pts / t.p0 * 100, mins = Math.round((R.t[i1] - R.t[t.i0]) / MIN);
      out.push({ x0, x1, y, ye: c.candles.priceToCoordinate(px), side: t.side, done, pts, pct, mins });
    }
  }
  render(target) {
    const c = this.col;
    target.useMediaCoordinateSpace(({ context: g }) => {
      for (const it of this.items) {
        const col = it.side > 0 ? '#3FBF7F' : '#E8604C', good = it.pts >= 0;
        g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(it.x0, it.y); g.lineTo(it.x1, it.y); g.stroke(); g.setLineDash([]);
        if (it.ye !== null) { g.strokeStyle = good ? 'rgba(63, 191, 127, .55)' : 'rgba(232, 96, 76, .55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(it.x1, it.y); g.lineTo(it.x1, it.ye); g.stroke(); }
        if (it.done && it.ye !== null) {   // the exit: a diamond at the exit close
          g.fillStyle = '#e8eef6'; g.strokeStyle = '#0a0d12'; g.lineWidth = 2; g.beginPath(); g.moveTo(it.x1, it.ye - 7); g.lineTo(it.x1 + 7, it.ye); g.lineTo(it.x1, it.ye + 7); g.lineTo(it.x1 - 7, it.ye); g.closePath(); g.stroke(); g.fill();
        }
        const txt = `${it.done ? '' : 'LIVE '}${it.pts >= 0 ? '+' : '−'}${Math.abs(it.pts).toFixed(c.dig)} (${it.pct >= 0 ? '+' : '−'}${Math.abs(it.pct).toFixed(2)}%) · ${it.mins}m`;
        g.font = '600 11px "IBM Plex Mono", monospace'; const w = g.measureText(txt).width + 10, lx = it.x1 + 8, ly = (it.ye !== null ? it.ye : it.y) - 9;
        g.fillStyle = good ? 'rgba(20, 60, 45, .92)' : 'rgba(70, 25, 25, .92)'; g.fillRect(lx, ly, w, 18);
        g.fillStyle = good ? '#7ee2b0' : '#ff9b8f'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(txt, lx + 5, ly + 9);
      }
    });
  }
}

const BRK = { m: null };   // the bracket model (lab export), loaded once
fetch('data/rdx/bracket_model.json', { cache: 'no-cache' }).then(r => r.json()).then(m => { BRK.m = m; for (const c of Object.values(cols)) { c.full = true; c.tick(); } }).catch(() => {});
function brkPredict(M, x) {
  let s = 0;
  for (const [L, Rt, F, Th, V] of M.trees) { let n = 0; while (L[n] !== -1) n = x[F[n]] <= Th[n] ? L[n] : Rt[n]; s += V[n]; }
  return M.init + M.lr * s;
}
// THE LIVE PLAN (owner 05/12/2026: "tell me if i was trading at a particular point of time - what is my best bracket option and what conditions
// am i currently in and whether i should even trade or not and whether i should leverage high or low and what is the likely trade" / "so it
// really is a Live Plan"). MNQ only (the context trades passed 2026 only there). At the cursor (or the newest minute). Every line is a lab
// result (Backtest/rdx_stars advisor_lab.py / advisor_size.py, 2026 untouched): trade only stars with 5-6 of the 6 context conditions;
// bracket = the chart stop (0.12 x 10-day range), NO target, out at count <= 7 / 15:35 (best Net/DD 2.99 of the brackets tried; forecast
// TPs 1.55); size FLAT (equal-risk sizing by the forecast heat was worse, 2.27; an EV model could not pick winners) - the number of micros
// comes from the account's drawdown room vs the book's per-micro drawdown.
const LP = { perMicro: { worst: 248, dd: 3770, avg: 8.85, win: 0.31, trades: 1274 } };   // 2026, one micro, after fees + 1 tick each side
const cols = {};
// ---- the Force Index and the candle types (owner 12/12/2026: "add the force index pane to the rdx page too along with the chart candle
// options"), as on Group charts: lines for Leaders / Neutrals / Laggards (the Groups page's members, their 1/5/7/9m MACD sides) and MNQ /
// XYZ100 (their own), -100 .. +100, each its own colour pair by its side of 0, the 0 line white width 2; switch each in the pane's label.
const FKEYS = ['S', 'N', 'L', 'MNQ', 'XYZ'], FNAME_ = { S: 'Leaders', N: 'Neutrals', L: 'Laggards', MNQ: 'MNQ', XYZ: 'XYZ100' };
const FCFG = (() => { const d = { tfs: [1, 5, 7, 9], w: 3, show: { S: true, N: true, L: false, MNQ: true, XYZ: true },
    up: { S: '#089981', N: '#2962ff', L: '#b0bec5', MNQ: '#ffffff', XYZ: '#00bcd4' }, dn: { S: '#f23645', N: '#ffeb3b', L: '#ff9800', MNQ: '#ab47bc', XYZ: '#f57f17' } };
  try { const v = JSON.parse(localStorage.getItem('nsb.rdx.force')); if (v && v.show) Object.assign(d.show, v.show); } catch (e) {} return d; })();
// the PBR pane (owner 12/12/2026: "on the pbr..just the %change line for mnq / leads neuts..and colors based on 0 cross"): % change from the prior
// CME session's close for MNQ / the groups / XYZ100, each its own pair by its side of 0; the old lines (net, 3m, 9m) off unless switched on
const PCFG = (() => { const d = { pc: { S: true, N: true, L: false, MNQ: true, XYZ: false }, net: false, s3: false, s9: false };
  try { const v = JSON.parse(localStorage.getItem('nsb.rdx.pbr')); if (v) { Object.assign(d.pc, v.pc || {}); for (const k of ['net', 's3', 's9']) if (typeof v[k] === 'boolean') d[k] = v[k]; } } catch (e) {} return d; })();
const saveP = () => { try { localStorage.setItem('nsb.rdx.pbr', JSON.stringify(PCFG)); } catch (e) {} };
// the close (the last minute before 17:00 ET) of the CME session before the one opening at d0, past a weekend and CME's shut days
// (owner 14/12/2026 "why is the pbr not getting printed on the mnq chart": a Sunday-evening open's prior close is Friday's, 49 h back,
// which the 6-hour test below threw away, so every % line on the MNQ chart was blank the whole Monday session)
const CME_SHUT = new Set(['2026-12-25', '2027-01-01', '2027-03-26', '2027-12-24']);  // trade dates with no Globex session (as rolls.js)
const priorClose = d0 => { let k = NsbCme.prev(NsbCme.key(d0));
  while ([0, 6].includes(new Date(k + 'T00:00:00Z').getUTCDay()) || CME_SHUT.has(k)) k = NsbCme.prev(k);
  return NsbCme.open(NsbCme.next(k)) - 60 * MIN; };
// for each minute of the 1-minute part: the grid index of the prior CME session's close (the last minute before 17:00 ET), -1 if not loaded
function cmeRefIdx(t, n1) {
  const N = t.length - n1, o = new Int32Array(N).fill(-1); let d = null, r = -1;
  for (let j = 0; j < N; j++) { const d0 = NsbCme.day0(t[n1 + j]);
    if (d0 !== d) { d = d0; const lim = priorClose(d0); let lo = 0, hi = t.length - 1; r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (t[m] < lim) { r = m; lo = m + 1; } else hi = m - 1; }
      if (r >= 0 && lim - t[r] > 6 * HOUR) r = -1; }   // nothing near that close in the loaded minutes
    o[j] = r; }
  return o;
}
function pcLines(S, own, R, need) {
  const t = S.t, n1 = S.n1, N = t.length - n1, out = {}, day = Int32Array.from(t.subarray(n1), x => NsbCme.dayNo(x));
  // the reference = each line's value at the CME close (the last minute before 17:00 ET) of the prior session, on every chart alike
  const ri = cmeRefIdx(t, n1);
  const pctOf = lv => { const o = new Float64Array(N).fill(NaN); for (let j = 0; j < N; j++) { const r = ri[j], ref = r >= 0 ? lv[r] : NaN; o[j] = ok(ref) && ref > 0 ? (lv[n1 + j] / ref - 1) * 100 : NaN; } return o; };
  for (const k of FKEYS) {
    if (!PCFG.pc[k] && !(need && need.has(k))) continue;
    if (k === own) { out[k] = pctOf(S.c); continue; }
    if (k === 'XYZ') { const c = onGrid(t, n1, 'xyz:XYZ100'); if (c) out[k] = pctOf(c); }
    else if (k === 'MNQ') { const M = FD.mnq && cmeSeries('MNQ', FD.mnq); if (M) { const c = new Float64Array(t.length); let q = 0, prev = NaN;
        for (let i = 0; i < t.length; i++) { while (q < M.t.length && M.t[q] <= t[i]) { prev = M.c[q]; q++; } c[i] = prev; }
        const cur = NsbLive.cur('MNQ'); if (cur && cur.t === t[t.length - 1]) c[t.length - 1] = cur.c; out[k] = pctOf(c); } }
    else { const ms = members(k).map(x => onGrid(t, n1, x.coin)).filter(Boolean); if (!ms.length) continue;
      const lv = new Float64Array(t.length); let acc = 0; lv[0] = 1;
      for (let i = 1; i < t.length; i++) { let sm = 0, n = 0; for (const c of ms) if (c[i] > 0 && c[i - 1] > 0) { sm += Math.log(c[i] / c[i - 1]); n++; } if (n) acc += sm / n; lv[i] = Math.exp(acc); }
      out[k] = pctOf(lv); }
  }
  return out;
}
function pbrToggle(key) {
  if (key.startsWith('pc.')) PCFG.pc[key.slice(3)] = !PCFG.pc[key.slice(3)]; else PCFG[key] = !PCFG[key];
  saveP(); for (const c of Object.values(cols)) { if (c.pcS) c.pbrVis(); c.full = true; if (c.spec) c.tick(); } ensureForce();
}
const saveF = () => { try { localStorage.setItem('nsb.rdx.force', JSON.stringify({ show: FCFG.show })); } catch (e) {} };
const BCFG = (() => { const d = { cmeTicks: 30, hlBp: 10, bsBp: 10, rCmeTicks: 30, rHlBp: 10, rBsBp: 10, tkCme: 2500, tkHl: 30, tkBs: 250 };
  try { Object.assign(d, JSON.parse(localStorage.getItem('nsb.rdx.barsz')) || {}); } catch (e) {} return d; })();
const saveB = () => { try { localStorage.setItem('nsb.rdx.barsz', JSON.stringify(BCFG)); } catch (e) {} };
const G = { names: [] };
const members = g => G.names.filter(x => x.group === g && x.coin);
const FD = { mnq: null, mnqP: null };
const hasForce = () => !!document.getElementById('c1-pf');
const forceCoins = () => { if (!hasForce()) return []; const sh = k => FCFG.show[k] || PCFG.pc[k] || (FLIP.on && BIASK.has(k));
  return [...['S', 'N', 'L'].filter(sh).flatMap(g => members(g).map(x => x.coin)), ...(sh('XYZ') ? ['xyz:XYZ100'] : [])]; };
async function ensureForce() {
  if (!hasForce()) return;
  if (!G.names.length) { try { G.names = ((await (await fetch('data/convergence/groups.json', { cache: 'no-cache' })).json()).names || []); } catch (e) { return; } }
  if ((FCFG.show.MNQ || PCFG.pc.MNQ) && !FD.mnqP) FD.mnqP = cmeLoad('MNQ').then(d => { FD.mnq = d; }).catch(() => { FD.mnqP = null; });
  const cs = forceCoins().filter(c => !H.data.has(c));
  for (let i = 0; i < cs.length; i += 6) await Promise.all(cs.slice(i, i + 6).map(c => hlFetch(c).catch(() => null)));
  if (FD.mnqP) await FD.mnqP;
  hlStream(); for (const c of Object.values(cols)) { c._fc = null; if (c.spec) c.tick(); }
}
// THE FULL FLIP (owner 12/12/2026: "add the same flip markings to the rdx page ... u can actually tint the price pane when all 6 lines across
// pbr and force are fully flipped on one side"): the six lines = Leaders, Neutrals, Laggards on the PBR % change AND on Force. All six above
// 0 = the price pane tinted green, all six below = red (every chart). A full flip = a sync in which every one of the six has been on the other
// side of 0 since the last synced minute; on the MNQ chart a full flip is a trade: in at that minute's close, 4 MNQ, +30 / -100 pts
// (+$240 / -$800), entries only 18:00-24:00 ET (owner 12/12/2026), flat 15:35 ET, one trade at a time, the stop first on a bar touching both.
// The same rule and numbers as Group charts' MNQ chart. Closed minutes only.
const BIASK = new Set(['S', 'N', 'L']);
const FLIP = (() => { const d = { on: true, tint: true, marks: true, qty: 6, pv: 2, fee: 1.90, tp: 30, sl: 100, slip: 1, split: false, sQ1: 4, sTp1: 25, sQ2: 2, sTp2: 100, sSl: 60, from: 18, to: 24, up: '#089981', dn: '#f23645', alpha: 0.13 };
  try { const v = JSON.parse(localStorage.getItem('nsb.rdx.flip')); if (v) for (const k of ['on', 'tint', 'marks', 'split']) if (typeof v[k] === 'boolean') d[k] = v[k]; } catch (e) {} return d; })();
const saveFlip = () => { try { localStorage.setItem('nsb.rdx.flip', JSON.stringify({ on: FLIP.on, tint: FLIP.tint, marks: FLIP.marks, split: FLIP.split })); } catch (e) {} };
const etMinOf = (() => { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }), memo = new Map();
  return t => { const hk = Math.floor(t / HOUR); let o = memo.get(hk); if (o === undefined) { o = parseInt(f.format(new Date(hk * HOUR)), 10) % 24; memo.set(hk, o); } return o * 60 + Math.floor((t % HOUR) / MIN); }; })();
const flipWin = em => { const a = FLIP.from * 60, b = FLIP.to * 60; return !(b > a) || (em >= a && em < b); };
function flipTrades(R, nClosed, trades) {
  const N = R.N, bias = new Int8Array(N), P = R.pcl || {}, F = R.force || {}, tick = 0.25;
  for (let j = 0; j < nClosed; j++) { let up = true, dn = true;
    for (const k of BIASK) { const a = P[k] ? P[k][j] : NaN, f = F[k] ? F[k][j] : NaN; if (!(a > 0 && f > 0)) up = false; if (!(a < 0 && f < 0)) dn = false; }
    bias[j] = up ? 1 : dn ? -1 : 0; }
  const flip = new Uint8Array(N), lines = [];
  for (const k of BIASK) { if (P[k]) lines.push(P[k]); if (F[k]) lines.push(F[k]); }
  { const neg = lines.map(() => false), pos = lines.map(() => false);
    for (let j = 0; j < nClosed; j++) {
      lines.forEach((a, i) => { if (a[j] < 0) neg[i] = true; else if (a[j] > 0) pos[i] = true; });
      if (bias[j] && (j === 0 || bias[j] !== bias[j - 1]) && lines.length === 6 && (bias[j] > 0 ? neg : pos).every(Boolean)) flip[j] = 1;
      if (bias[j]) lines.forEach((a, i) => { neg[i] = a[j] < 0; pos[i] = a[j] > 0; }); } }
  R.bias = bias; R.bflip = flip; R.btr = null; if (!trades) return;
  const B = { tp: FLIP.tp, sl: FLIP.sl, pv: FLIP.pv * FLIP.qty, fee: FLIP.fee * FLIP.qty, slip: FLIP.slip }, tr = []; let open = null;
  for (let j = 1; j < nClosed; j++) {
    const em = etMinOf(R.t[j]), flatNow = em >= 15 * 60 + 35 && em < 18 * 60, newDay = NsbCme.dayNo(R.t[j]) !== NsbCme.dayNo(R.t[j - 1]);
    if (open && open.legs) { const d = open.d, st = open.sl, mv = FLIP.pv; let all = null;   // the split bracket (owner 12/12/2026): legs, one stop
      if (newDay) all = { px: R.c[j - 1], why: '15:35 flat', j: j - 1 };
      else if (d > 0 ? R.l[j] <= st : R.h[j] >= st) all = { px: st, why: 'stop' };
      else { for (const L of open.legs) if (L.open && (d > 0 ? R.h[j] >= L.tg : R.l[j] <= L.tg)) { L.open = false; L.xj = j; L.xpx = L.tg; L.why = 'target'; }
        if (flatNow) all = { px: R.c[j], why: '15:35 flat' }; }
      if (all) for (const L of open.legs) if (L.open) { L.open = false; L.xj = all.j !== undefined ? all.j : j; L.xpx = all.px; L.why = all.why; }
      if (open.legs.every(L => !L.open)) {
        let usd = 0, q = 0; for (const L of open.legs) { usd += (L.xpx - open.px) * d * L.q * mv - FLIP.fee * L.q - (L.why === 'target' ? 1 : 2) * FLIP.slip * tick * L.q * mv; q += L.q; }
        const last = open.legs.reduce((x, L) => L.xj > x.xj ? L : x, open.legs[0]);
        open.xj = last.xj; open.xpx = last.xpx; open.usd = usd; open.pts = usd / (q * mv); open.why = open.legs.map(L => L.why === 'target' ? 'TP' + L.n : L.why === 'stop' ? 'stop' : 'flat').filter((v, i, x) => x.indexOf(v) === i).join(' + ');
        tr.push(open); open = null; }
      continue; }
    if (open) { const d = open.d, st = open.px - d * B.sl, tg = open.px + d * B.tp; let x = null;
      if (newDay) x = { px: R.c[j - 1], why: '15:35 flat', j: j - 1 };
      else if (d > 0 ? R.l[j] <= st : R.h[j] >= st) x = { px: st, why: 'stop' };
      else if (d > 0 ? R.h[j] >= tg : R.l[j] <= tg) x = { px: tg, why: 'target' };
      else if (flatNow) x = { px: R.c[j], why: '15:35 flat' };
      if (x) { open.xj = x.j !== undefined ? x.j : j; open.xpx = x.px; open.why = x.why; open.pts = (x.px - open.px) * d;
        open.usd = open.pts * B.pv - B.fee - (x.why === 'target' ? 1 : 2) * B.slip * tick * B.pv; tr.push(open); open = null; continue; } }
    if (!open && flip[j] && !(em >= 15 * 60 + 30 && em < 18 * 60) && flipWin(em) && !newDay)
      { open = { j, d: bias[j], px: R.c[j], tp: R.c[j] + bias[j] * B.tp, sl: R.c[j] - bias[j] * B.sl };
        if (FLIP.split) { const px = R.c[j], d = bias[j]; open.sl = px - d * FLIP.sSl; open.tp = px + d * FLIP.sTp1; open.tp2 = px + d * FLIP.sTp2;
          open.legs = [{ n: 1, q: FLIP.sQ1, tg: open.tp, open: true }, { n: 2, q: FLIP.sQ2, tg: open.tp2, open: true }].filter(L => L.q > 0); } }
  }
  if (open) { open.pts = (R.c[R.N - 1] - open.px) * open.d; open.usd = null; open.live = true; if (open.legs) open.why = open.legs.filter(L => !L.open).map(L => 'TP' + L.n).join(' + '); tr.push(open); }
  R.btr = tr;
}
function flipToggle(k) { FLIP[k] = !FLIP[k]; saveFlip(); if (k === 'on') ensureForce(); for (const c of Object.values(cols)) { c.full = true; if (c.spec) c.tick(); } }
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
// the price tint: a band behind each price-pane bar whose closing minute has all six lines on one side (stronger at a full flip)
class FlipTint {
  constructor(col) { this.col = col; this.runs = []; this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.runs = out; if (!R || !R.bias || !FLIP.on || !FLIP.tint) return;
    const ts = c.main.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
    const x0 = ts.logicalToCoordinate(0), x1 = ts.logicalToCoordinate(1); if (x0 === null || x1 === null) return;
    const step = x1 - x0, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(c.nM() - 1, Math.ceil(r.to) + 1);
    for (let b = lo; b <= hi; b++) { const j = c.mj(b); if (j === undefined || !c.closed(j) || !R.bias[j]) continue;
      out.push([x0 + (b - 0.5) * step, step, hexA(R.bias[j] > 0 ? FLIP.up : FLIP.dn, R.bflip[j] ? Math.min(0.9, FLIP.alpha * 4) : FLIP.alpha)]); }
  }
  render(target) { target.useMediaCoordinateSpace(({ context: g, mediaSize: m }) => { for (const [x, w, col] of this.runs) { g.fillStyle = col; g.fillRect(x, 0, Math.max(1, w + 0.5), m.height); } }); }
}
// the trades (MNQ chart) and the flip arrows (every chart): entry / target / stop lines with prices, the box, the path to the exit, the result
class FlipBoxes {
  constructor(col) { this.col = col; this.boxes = []; this.arrows = []; this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = [], ar = []; this.boxes = out; this.arrows = ar; if (!R || !R.bflip || !FLIP.on || !FLIP.marks) return;
    const ts = c.main.timeScale(), y = v => c.candles.priceToCoordinate(v), taken = new Set((R.btr || []).map(q => q.j));
    for (const q of R.btr || []) { const a = ts.logicalToCoordinate(c.mL(q.j)), b = ts.logicalToCoordinate(c.mL(q.xj !== undefined ? q.xj : R.N - 1));
      const ye = y(q.px), yt = y(q.tp2 !== undefined ? q.tp2 : q.tp), ys = y(q.sl); if (a === null || b === null || ye === null || yt === null || ys === null) continue; out.push([a, Math.max(b, a + 4), ye, yt, ys, q]); }
    const isM = c.spec && (c.spec.k === 'cme' && c.spec.s === 'MNQ' || c.spec.k === 'hl' && c.spec.c.length === 1 && c.spec.c[0] === 'xyz:XYZ100');
    for (let j = 0; j < R.N; j++) if (R.bflip[j]) { const x = ts.logicalToCoordinate(c.mL(j)); if (x === null) continue; const u = R.bias[j] > 0;
      const yy = y(u ? R.l[j] : R.h[j]); if (yy === null) continue; const em = etMinOf(R.t[j]);
      const txt = taken.has(j) ? (u ? 'FLIP L' : 'FLIP S') : !isM ? 'FLIP' : em >= 930 && em < 1080 ? 'flip (no entries 15:30-18:00)' : !flipWin(em) ? `flip (outside ${String(FLIP.from).padStart(2, '0')}:00-${String(FLIP.to).padStart(2, '0')}:00)` : j > 0 && NsbCme.dayNo(R.t[j]) !== NsbCme.dayNo(R.t[j - 1]) ? 'flip (first minute of the CME day)' : 'flip (in a trade)';
      ar.push([x, yy, u, taken.has(j) || !isM ? (u ? FLIP.up : FLIP.dn) : '#8d99ab', txt]); }
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g }) => {
      const c = this.col, dig = c.dig, f = v => v.toFixed(dig), money = v => (v >= 0 ? '+' : '−') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), mult = FLIP.pv * FLIP.qty;
      const tag = (x, y, text, bg, fg) => { g.font = '600 11px "IBM Plex Mono", monospace'; const w = g.measureText(text).width + 8; g.fillStyle = bg; g.fillRect(x, y - 8, w, 16); g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, x + 4, y); return w; };
      const hline = (a, b, y, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); };
      for (const [a, b, ye, yt, ys, q] of this.boxes) {
        const done = q.usd !== null, win = done && q.usd > 0, rc = !done ? '#d1d4dc' : win ? '#3FBF7F' : '#E8604C';
        g.fillStyle = 'rgba(8,153,129,.28)'; g.fillRect(a, Math.min(ye, yt), b - a, Math.abs(yt - ye));
        g.fillStyle = 'rgba(242,54,69,.24)'; g.fillRect(a, Math.min(ye, ys), b - a, Math.abs(ys - ye));
        g.strokeStyle = 'rgba(209,212,220,.55)'; g.lineWidth = 1; g.strokeRect(a, Math.min(yt, ys), b - a, Math.abs(ys - yt));
        hline(a, b, yt, '#089981', 2); hline(a, b, ys, '#f23645', 2); hline(a, b, ye, '#ffffff', 2);
        g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, Math.min(yt, ys)); g.lineTo(a, Math.max(yt, ys)); g.stroke();
        if (q.xpx !== undefined) { const yx = c.candles.priceToCoordinate(q.xpx);
          if (yx !== null) { g.strokeStyle = rc; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(a, ye); g.lineTo(b, yx); g.stroke(); g.setLineDash([]);
            g.fillStyle = rc; g.beginPath(); g.arc(b, yx, 4.5, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#131722'; g.lineWidth = 1.5; g.stroke(); } }
        const lx = a + 4;
        if (q.legs) { const L1 = q.legs.find(L => L.n === 1), L2 = q.legs.find(L => L.n === 2), y1 = c.candles.priceToCoordinate(q.tp), Q = q.legs.reduce((x, L) => x + L.q, 0);
          if (y1 !== null && L1) { g.setLineDash([6, 3]); hline(a, b, y1, '#3FBF7F', 2); g.setLineDash([]); tag(lx, y1 + (q.d > 0 ? -10 : 10), `TP1 ${f(q.tp)}  ${L1.q} MNQ ${money(Math.abs(q.tp - q.px) * L1.q * FLIP.pv)}`, 'rgba(8,153,129,.9)', '#ffffff'); }
          if (L2) tag(lx, yt + (q.d > 0 ? -10 : 10), `TP2 ${f(q.tp2)}  ${L2.q} MNQ ${money(Math.abs(q.tp2 - q.px) * L2.q * FLIP.pv)}`, 'rgba(8,153,129,.9)', '#ffffff');
          tag(lx, ys + (q.d > 0 ? 10 : -10), `SL ${f(q.sl)}  ${money(-Math.abs(q.sl - q.px) * Q * FLIP.pv)}`, 'rgba(242,54,69,.9)', '#ffffff'); }
        else {
        tag(lx, yt + (q.d > 0 ? -10 : 10), `TP ${f(q.tp)}  ${money((q.tp - q.px) * q.d * mult)}`, 'rgba(8,153,129,.9)', '#ffffff');
        tag(lx, ys + (q.d > 0 ? 10 : -10), `SL ${f(q.sl)}  ${money((q.sl - q.px) * q.d * mult)}`, 'rgba(242,54,69,.9)', '#ffffff'); }
        const head = `${q.d > 0 ? 'LONG' : 'SHORT'} @ ${f(q.px)}`, res = !done ? `open ${q.pts >= 0 ? '+' : ''}${q.pts.toFixed(2)} pts${q.why ? ' (' + q.why + ' hit)' : ''}` : `${money(q.usd)} ${q.why}`;
        const yh = q.d > 0 ? Math.min(yt, ys) - 26 : Math.max(yt, ys) + 26;
        const w1 = tag(lx, yh, head, 'rgba(19,23,34,.92)', '#ffffff'); tag(lx + w1 + 4, yh, res, 'rgba(19,23,34,.92)', rc);
      }
      for (const [x, y, u, col, txt] of this.arrows) {
        const y0 = u ? y + 8 : y - 8, s = 7; g.fillStyle = col; g.beginPath();
        if (u) { g.moveTo(x, y0); g.lineTo(x - s, y0 + s * 1.6); g.lineTo(x + s, y0 + s * 1.6); } else { g.moveTo(x, y0); g.lineTo(x - s, y0 - s * 1.6); g.lineTo(x + s, y0 - s * 1.6); }
        g.closePath(); g.fill();
        g.font = '600 11px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = u ? 'top' : 'bottom'; g.fillText(txt, x, u ? y0 + s * 1.6 + 3 : y0 - s * 1.6 - 3); g.textAlign = 'left';
      }
    });
  }
}
function forceToggle(k) { FCFG.show[k] = !FCFG.show[k]; saveF(); for (const c of Object.values(cols)) { if (c.fS) c.fS[k].applyOptions({ visible: FCFG.show[k], lastValueVisible: FCFG.show[k] }); c._fc = null; c.full = true; } ensureForce(); }
function sideOf(t, c) { const sg = FCFG.tfs.map(tf => macdLive(t, c, tf).m), n = t.length, o = new Float64Array(n);
  for (let i = 0; i < n; i++) { if (!(c[i] > 0)) { o[i] = NaN; continue; } let v = 0; for (const a of sg) v += a[i] > 0 ? 1 : a[i] < 0 ? -1 : 0; o[i] = v / sg.length; } return o; }
function tailOf(t, c) { const n = t.length, e = FCFG.tfs.map(tf => { const { k, cl } = barCloses(t, c, tf), f = ema(cl, 12), s = ema(cl, 26), b = k[n - 1]; return b > 0 ? [f[b - 1], s[b - 1]] : [NaN, NaN]; });
  return p => { if (!(p > 0)) return NaN; let v = 0; for (const [f, s] of e) { const m = (2 / 13 * p + 11 / 13 * f) - (2 / 27 * p + 25 / 27 * s); v += m > 0 ? 1 : m < 0 ? -1 : 0; } return v / e.length; }; }
const hlLast = (coin, tl, prev) => { const d = H.data.get(coin), b = d && d.mins && d.mins.get(tl); return b ? b.c : prev; };
function onGrid(t, n1, coin) { const d = H.data.get(coin); if (!d || !d.mins) return null;
  const hm = new Map(d.hours.map(b => [b.t, b.c])), c = new Float64Array(t.length); let prev = NaN;
  for (let i = 0; i < t.length; i++) { const v = i < n1 ? hm.get(t[i]) : (d.mins.get(t[i]) || {}).c; if (v > 0) prev = v; c[i] = prev; } return c; }
function forceLines(S, own, need) {
  const t = S.t, n1 = S.n1, out = {}, tl = t[t.length - 1], tails = {};
  for (const k of FKEYS) {
    if (!FCFG.show[k] && !(need && need.has(k))) continue;
    let sd = null;
    if (k === own) { sd = sideOf(t, S.c); const f = tailOf(t, S.c); tails[k] = S2 => f(S2.c[S2.c.length - 1]); }
    else if (k === 'XYZ') { const c = onGrid(t, n1, 'xyz:XYZ100'); if (c) { sd = sideOf(t, c); const f = tailOf(t, c), p0 = c[c.length - 1]; tails[k] = () => f(hlLast('xyz:XYZ100', tl, p0)); } }
    else if (k === 'MNQ') { const M = FD.mnq && cmeSeries('MNQ', FD.mnq); if (M) { const c = new Float64Array(t.length); let q = 0, prev = NaN;
        for (let i = 0; i < t.length; i++) { while (q < M.t.length && M.t[q] <= t[i]) { prev = M.c[q]; q++; } c[i] = prev; } sd = sideOf(t, c);
        const f = tailOf(t, c), p0 = c[c.length - 1]; tails[k] = () => { const cur = NsbLive.cur('MNQ'); return f(cur && cur.t === tl ? cur.c : p0); }; } }
    else { const ms = members(k).map(x => ({ coin: x.coin, c: onGrid(t, n1, x.coin) })).filter(x => x.c); if (ms.length) { const sum = new Float64Array(t.length), cnt = new Float64Array(t.length);
        for (const m of ms) { const a = sideOf(t, m.c); for (let i = 0; i < t.length; i++) if (a[i] === a[i]) { sum[i] += a[i]; cnt[i]++; } }
        sd = Float64Array.from(sum, (v, i) => cnt[i] ? v / cnt[i] : NaN);
        const fs = ms.map(m => ({ coin: m.coin, f: tailOf(t, m.c), p0: m.c[m.c.length - 1] }));
        tails[k] = () => { let v = 0, n = 0; for (const m of fs) { const x = m.f(hlLast(m.coin, tl, m.p0)); if (x === x) { v += x; n++; } } return n ? v / n : NaN; }; } }
    if (sd) out[k] = Float64Array.from(sd.subarray(n1), v => v * 100);
  }
  out.step = S2 => { for (const k in tails) if (out[k]) { const v = tails[k](S2); if (v === v) out[k][out[k].length - 1] = v * 100; } };
  return out;
}
// range / Renko / tick bars from 1-minute candles (an approximation of tick-built bars); j = the minute each bar closed in
function buildBars(R, mode, size, cnt) {
  const out = [], N = R.N; if (!N || !(size > 0)) return out;
  if (mode === 'Tick') {
    let b = null, c0 = 0;
    const add = (p, j) => { if (!b) b = { o: p, h: p, l: p, c: p, j }; if (p > b.h) b.h = p; if (p < b.l) b.l = p; b.c = p; b.j = j; };
    for (let j = 0; j < N; j++) { const up = R.c[j] >= R.o[j], pts = [R.o[j], up ? R.l[j] : R.h[j], up ? R.h[j] : R.l[j], R.c[j]], n = cnt && cnt[j] > 0 ? cnt[j] : 0;
      add(pts[0], j);
      for (let q = 1; q < 4; q++) { const a = pts[q - 1], z = pts[q]; let w = n / 3, done = 0, guard = 0;
        while (c0 + w >= size && guard++ < 2000) { const need = size - c0; done += need; const p = a + (z - a) * Math.min(1, done / (n / 3 || 1)); add(p, j); out.push(b); b = null; add(p, j); w -= need; c0 = 0; }
        add(z, j); c0 += w; } }
    if (b) out.push(b);
  } else if (mode === 'Range') {
    let b = { o: R.o[0], h: R.o[0], l: R.o[0], c: R.o[0], j: 0 };
    const go = (p, j) => { let guard = 0;
      while (guard++ < 500) {
        if (p > b.h) { if (p - b.l >= size) { const top = b.l + size; b.h = top; b.c = top; b.j = j; out.push(b); b = { o: top, h: top, l: top, c: top, j }; continue; } b.h = p; }
        if (p < b.l) { if (b.h - p >= size) { const bot = b.h - size; b.l = bot; b.c = bot; b.j = j; out.push(b); b = { o: bot, h: bot, l: bot, c: bot, j }; continue; } b.l = p; }
        b.c = p; b.j = j; break; } };
    for (let j = 0; j < N; j++) { const up = R.c[j] >= R.o[j]; go(R.o[j], j); go(up ? R.l[j] : R.h[j], j); go(up ? R.h[j] : R.l[j], j); go(R.c[j], j); }
    out.push(b);
  } else {
    let top = R.c[0], bot = R.c[0];
    for (let j = 0; j < N; j++) { const up = R.c[j] >= R.o[j];
      for (const p of [R.o[j], up ? R.l[j] : R.h[j], up ? R.h[j] : R.l[j], R.c[j]]) {
        let guard = 0; while (p >= top + size && guard++ < 500) { out.push({ o: top, h: top + size, l: top, c: top + size, j }); bot = top; top += size; }
        guard = 0; while (p <= bot - size && guard++ < 500) { out.push({ o: bot, h: bot, l: bot - size, c: bot - size, j }); top = bot; bot -= size; } } }
    const lp = R.c[N - 1], lb = out.length ? out[out.length - 1].c : R.c[0]; out.push({ o: lb, h: Math.max(lb, lp), l: Math.min(lb, lp), c: lp, j: N - 1 });
  }
  if (out.length > 60000) out.splice(0, out.length - 60000);   // a size far too small for the data: keep the newest 60,000 bars
  let last = -Infinity; for (const x of out) { x.tm = Math.max(sec(R.t[x.j]), last + 1); last = x.tm; }
  return out;
}
window.NsbRdx = { cols };   // read-only handle for checks (lab parity)
// THE SUNDAY OPEN FORECAST (owner 05/12/2026: "we can now see weekends and how / where mnq is likely to open given where xyz100 will be right
// before the sunday evening open"). While CME is shut (Fri 17:00 - Sun 18:00 ET), XYZ100 (Hyperliquid's Nasdaq-100 perp) keeps trading; its
// move since MNQ's last minute, scaled by the lab fit on 29 weekends May-Nov 2026 (MNQ gap % = 0.755 x XYZ100 move % - 0.106; corr 0.89,
// same sign 90%, typical miss 52 pts, 90% within 119), gives MNQ's likely Sunday open: a cyan line with the typical-miss band, updated each
// minute. It tells the OPENING LEVEL, not Monday's direction (lab: gap vs the rest of Monday corr 0.02; S. Kulkarni ps_nqmon: trading the
// gap's side at the reopen = a coin flip).
const WKND = { MNQ: { coin: 'xyz:XYZ100', b: 0.755, a: -0.106, err: 52, err90: 119 } };
async function wkndForecast(col) {
  const R = col.R, sp = col.spec, m = sp && sp.k === 'cme' ? WKND[sp.s] : null;
  const clear = () => { for (const l of col.wkLines || []) try { col.candles.removePriceLine(l); } catch (e) {} col.wkLines = []; col.wk = null; };
  if (!m || !R || !R.N) { clear(); return; }
  const lastT = R.t[R.N - 1], now = Date.now();
  if (now - lastT < 40 * MIN || now - lastT > 60 * HOUR) { clear(); return; }   // CME open (or an old file): nothing to forecast
  try {
    const body = JSON.stringify({ type: 'candleSnapshot', req: { coin: m.coin, interval: '1m', startTime: lastT - 10 * MIN, endTime: now } });
    const k = await (await fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).json();
    const ref = k.filter(x => x.t <= lastT).pop(), cur = k[k.length - 1]; if (!ref || !cur) return;
    const mv = (+cur.c / +ref.c - 1) * 100, gap = m.b * mv + m.a, fc = R.c[R.N - 1], p = fc * (1 + gap / 100);
    clear();
    const L = (price, color, w, st, title) => col.candles.createPriceLine({ price, color, lineWidth: w, lineStyle: st, axisLabelVisible: !!title, title: title || '' });
    col.wkLines = [L(p, '#00E5FF', 2, 2, 'Sun open ≈'), L(p + m.err, 'rgba(0, 229, 255, .35)', 1, 1), L(p - m.err, 'rgba(0, 229, 255, .35)', 1, 1)];
    col.wk = { p, mv, gap, pts: p - fc, at: +cur.t };
    const el = $(`${col.key}-wk`); if (el) { el.hidden = false; el.innerHTML = `Sun open ≈ <b>${p.toFixed(2)}</b> <small>(${p - fc >= 0 ? '+' : '−'}${Math.abs(p - fc).toFixed(0)} pts · XYZ100 ${mv >= 0 ? '+' : '−'}${Math.abs(mv).toFixed(2)}% · ±${m.err})</small>`;
      el.title = `MNQ's likely Sunday 18:00 ET open: Friday close ${fc.toFixed(2)} moved by 0.755 x XYZ100's weekend move (${mv.toFixed(2)}%) - 0.106%. Lab fit, 29 weekends May-Nov 2026: corr 0.89, same direction 90%, typical miss ${m.err} pts (90% within ${m.err90}). The opening LEVEL, not Monday's direction.`; }
  } catch (e) { /* Hyperliquid unreachable: keep the last lines */ }
}
setInterval(() => { for (const c of Object.values(cols)) wkndForecast(c); }, MIN);
setTimeout(() => { for (const c of Object.values(cols)) wkndForecast(c); }, 8000);
let syncing = false, touched = false;   // touched: you scrolled or zoomed a chart
class Column {
  constructor(key) {
    this.key = key; this.dig = 2; this.unit = 'ticks'; this.R = null; this.drawnN = 0; this.drawnT0 = 0; this.forming = false; this.hover = null;
    const el = $(key), mk = (id, main, time) => { const c = LightweightCharts.createChart($(`${key}-${id}`), chartOpts(main, time)); return c; };
    this.main = mk('main', true, true);   // its own time axis too (owner 05/12/2026: "show time on the price pane too")
    this.candles = this.main.addCandlestickSeries({ upColor: C.up, downColor: C.down, borderVisible: false, wickUpColor: C.up, wickDownColor: C.down,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 } });
    this.candles.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.08 } });
    const pl = (chart, color, width, extra) => chart.addLineSeries(Object.assign({ color, lineWidth: width, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, extra || {}));
    this.ma2 = pl(this.main, MAGIC.flat, MAGIC.w); this.ma1 = pl(this.main, MAGIC.flat, MAGIC.w); this.mid = pl(this.main, MAGIC.stk.flat, MAGIC.w);
    // (no price tint and no pane shading: owner 05/12/2026, "lets do away with the price pane tints and the indicator tints")
    this.candles.attachPrimitive(new DayLines(() => this.main, () => this.dayBars(), 30, 'cme'));
    // (the Set 1 / Set 2 / PBR rows along the price chart's foot came off: owner 05/12/2026, "remove the strip rows too")
    this.stars = new Stars(this); this.candles.attachPrimitive(this.stars);
    this.ctxt = new CtxTrades(this); this.candles.attachPrimitive(this.ctxt);
    this.gxl = new OpenLines(this); this.candles.attachPrimitive(this.gxl);
    this.ftint = new FlipTint(this); this.candles.attachPrimitive(this.ftint);   // the six-line price tint (owner 12/12/2026)
    this.fbox = new FlipBoxes(this); this.candles.attachPrimitive(this.fbox);    // the full-flip trades + arrows (owner 12/12/2026)
    // (the idea trade's entry lines, exit diamonds and results came off: owner 05/12/2026, "remove the exit info from the charts and all exit data")
    this.born = Date.now();
    this.blink = document.createElement('div'); this.blink.className = 'blink'; this.blink.hidden = true; $(`${key}-main`).appendChild(this.blink);
    this.main.timeScale().subscribeVisibleLogicalRangeChange(() => this.placeBlink());
    const fmt = { type: 'price', precision: 2, minMove: 0.01 };
    // pane 1: MACD 2m 1m
    this.pA = mk('pa', false, false); this.zA = pl(this.pA, MACD_ZERO, 1, { priceFormat: fmt });
    this.mA = PL.A.map(x => pl(this.pA, x.up, x.extra ? 2 : 4, { priceFormat: fmt, lastValueVisible: true, visible: LON['A' + x.tf] }));
    // pane 2: MACD 9m 5m 3m
    this.pB = mk('pb', false, false); this.zB = pl(this.pB, MACD_ZERO, 1, { priceFormat: fmt });
    this.mB = PL.B.map(x => pl(this.pB, x.up, x.extra ? 2 : 4, { priceFormat: fmt, lastValueVisible: true, visible: LON['B' + x.tf] }));
    // pane 3: waves
    const wf = { type: 'price', precision: 1, minMove: 0.1 };
    this.pW = mk('pw', false, true); this.zW = pl(this.pW, WAVE_ZERO, 3, { priceFormat: wf });
    this.wv = PL.W.map(x => pl(this.pW, x.up, x.extra ? 2 : 4, { priceFormat: wf, lastValueVisible: true, lineType: x.step ? 1 : 0, visible: LON['W' + x.tf] }));
    // a click on a timeframe in a pane's label switches that line on / off (both charts, kept in this browser)
    for (const [id, p] of [['ta', 'A'], ['tb', 'B'], ['tw', 'W']]) $(`${key}-${id}`).addEventListener('pointerdown', e => {   // (pointerdown: the label is redrawn with every price, a click could land on a replaced chip)
      e.stopPropagation();
      const b = e.target.closest('[data-l]'); if (!b) return; const k = p + b.dataset.l; LON[k] = !LON[k];
      try { localStorage.setItem(LON_KEY, JSON.stringify(LON)); } catch (x) {}
      for (const c of Object.values(cols)) c.showLines();
    });
    // pane 4: PBR
    const pf = { type: 'price', precision: 3, minMove: 0.001 };
    this.pP = mk('pp', false, false); this.zP = pl(this.pP, PBR.zero, 1, { priceFormat: pf });
    this.ncS = pl(this.pP, PBR.nc[3], 2, { priceFormat: pf, lastValueVisible: true });
    this.slS = PBR.slots.map(s => pl(this.pP, s.up, s.w, { priceFormat: pf, lastValueVisible: true }));
    if ($(`${key}-pf`)) {   // RDX tab: the % change lines (not the Live Plan page)
      this.pcS = {}; for (const k of FKEYS) this.pcS[k] = pl(this.pP, FCFG.up[k], 2, { priceFormat: pf, lastValueVisible: true });
      $(`${key}-tp`).addEventListener('pointerdown', e => { const b = e.target.closest('[data-p]'); if (!b) return; e.stopPropagation(); pbrToggle(b.dataset.p); });
      this.pbrVis();
    }
    this.panes = [this.pA, this.pP, this.pB, this.pW];   // his TV order: MACD 2m 1m, RDX PBR, MACD 9m 5m 3m, Waves
    if ($(`${key}-pf`)) {   // the Force pane (RDX tab only, not the Live Plan page)
      const ff = { type: 'custom', minMove: 1, formatter: v => (v > 0 ? '+' : '') + v.toFixed(0) }, fix = () => ({ priceRange: { minValue: -100, maxValue: 100 } });
      this.pF = mk('pf', false, false); this.zF = pl(this.pF, '#FFFFFF', 2, { priceFormat: ff, autoscaleInfoProvider: fix });
      this.fS = {}; for (const k of FKEYS) this.fS[k] = pl(this.pF, FCFG.up[k], FCFG.w, { priceFormat: ff, lastValueVisible: FCFG.show[k], visible: FCFG.show[k], autoscaleInfoProvider: fix });
      $(`${key}-tf`).addEventListener('pointerdown', e => { const b = e.target.closest('[data-f]'); if (!b) return; e.stopPropagation(); forceToggle(b.dataset.f); });
      this.panes.push(this.pF);
    }
    // drawing tools (owner 05/12/2026: "add basic drawing tools and notes text box to annotate the charts"): the board's rail
    // (draw.js) with a trend line, rectangle and note added; drawings belong to the symbol the chart shows
    this.drawing = NsbDraw.add({ id: () => this.spec ? (this.spec.k === 'cme' ? 'cme:' + this.spec.s : 'hl:' + this.spec.c.join('+')) : this.key,
      chart: this.main, series: this.candles, el: $(`${key}-main`), bars: () => this.drawBars(), tf: () => 1, fmt: v => v.toFixed(this.dig), days: 'cme' });
    for (const [p, z] of [[this.pA, this.zA], [this.pP, this.zP], [this.pB, this.zB], [this.pW, this.zW], ...(this.pF ? [[this.pF, this.zF]] : [])]) this.drawing.pane(p, z);
    // one price-scale width for the chart and its panes, so the candles line up (the price pane's bigger font made it wider)
    this.scaleW = 70;
    const level = () => setTimeout(() => {   // (a timer, not a frame: a background tab gets no frames)
      const w = Math.max(70, ...[this.main, ...this.panes].map(ch => ch.priceScale('right').width()));
      if (w !== this.scaleW) { this.scaleW = w; for (const ch of [this.main, ...this.panes]) ch.applyOptions({ rightPriceScale: { minimumWidth: w } }); }
    }, 60);
    this.level = level;
    for (const ch of [this.main, ...this.panes]) ch.timeScale().subscribeVisibleLogicalRangeChange(level);
    this.zeros = [this.zA, this.zB, this.zW, this.zP, ...(this.zF ? [this.zF] : [])];
    this.main.timeScale().subscribeVisibleLogicalRangeChange(r => {
      if (!r) return;
      const pr = this.bars && this.R ? { from: this.posAt(this.mTimeAt(r.from)), to: this.posAt(this.mTimeAt(r.to)) } : r;
      for (const p of this.panes) p.timeScale().setVisibleLogicalRange(pr);
      if (!syncing && this.driver) { const other = this.other(); if (other) other.follow(this, r); }   // the other chart scrolls / zooms with it (owner 05/12/2026)
    });
    for (const ev of ['pointerdown', 'pointerenter', 'wheel', 'touchstart']) el.addEventListener(ev, () => { for (const c of Object.values(cols)) c.driver = c === this; }, { capture: true, passive: true });
    for (const ev of ['pointerdown', 'wheel', 'touchstart']) $(`${key}-main`).addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });
    const all = [{ chart: this.main, series: this.candles, v: j => this.R.c[j] }, { chart: this.pA, series: this.zA, v: () => 0 }, { chart: this.pB, series: this.zB, v: () => 0 },
                 { chart: this.pW, series: this.zW, v: () => 0 }, { chart: this.pP, series: this.zP, v: () => 0 }, ...(this.pF ? [{ chart: this.pF, series: this.zF, v: () => 0 }] : [])];
    for (const self of all) self.chart.subscribeCrosshairMove(p => {
      if (!p.sourceEvent) return;
      const j = p.time === undefined ? null : this.idx(p.time);
      for (const o of all) if (o !== self) { if (j === null) o.chart.clearCrosshairPosition(); else o.chart.setCrosshairPosition(o.v(j), o.chart === this.main ? this.mSec(j) : sec(this.R.t[j]), o.series); }
      this.hover = j; this.legend();
      const other = this.other(); if (other) other.cursorAt(j === null ? null : this.R.t[j]);   // one cursor on both charts (owner 05/12/2026)
    });
    this.all = all;
    el.addEventListener('mouseleave', () => { this.hover = null; this.legend(); const o = this.other(); if (o) o.cursorAt(null); });
  }
  setFormat(dig, mdig, unit) {   // the source's price decimals, its MACDs' and the waves' unit
    this.dig = dig; this.mdig = mdig; this.unit = unit;
    const f = d => ({ priceFormat: { type: 'price', precision: d, minMove: Math.pow(10, -d) } });
    this.candles.applyOptions(f(dig)); for (const s of [this.ma1, this.ma2, this.mid]) s.applyOptions(f(dig));
    for (const s of [this.zA, ...this.mA, this.zB, ...this.mB]) s.applyOptions(f(mdig));   // (the added timeframes too)
  }
  showLines() {
    PL.A.forEach((x, k) => this.mA[k].applyOptions({ visible: LON['A' + x.tf] }));
    PL.B.forEach((x, k) => this.mB[k].applyOptions({ visible: LON['B' + x.tf] }));
    PL.W.forEach((x, k) => this.wv[k].applyOptions({ visible: LON['W' + x.tf] }));
    this.legend();
  }
  n() { return this.R ? this.R.N : 0; }
  pbrVis() { const v = (s, on) => s.applyOptions({ visible: !!on, lastValueVisible: !!on });
    v(this.ncS, PCFG.net); PBR.slots.forEach((x, k) => v(this.slS[k], x.tf === 3 ? PCFG.s3 : PCFG.s9)); for (const k of FKEYS) v(this.pcS[k], PCFG.pc[k]); }
  nM() { return this.bars ? this.bars.length : (this.R ? this.R.N : 0); }
  mj(b) { return this.bars ? (this.bars[Math.max(0, Math.min(this.bars.length - 1, b))] || {}).j : b; }
  mL(j) { if (!this.bars) return j; const B = this.bars; let lo = 0, hi = B.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (B[m].j >= j) hi = m; else lo = m + 1; } return lo; }   // a minute's price-pane position
  mSec(j) { return this.bars ? this.bars[this.mL(j)].tm : sec(this.R.t[j]); }
  mRange(r) { if (!r || !this.bars) return r; return { from: this.mj(Math.floor(r.from)), to: this.mj(Math.ceil(r.to)) }; }   // the price pane's visible minutes
  mTimeAt(x) { if (!this.bars) return this.timeAt(x); const B = this.bars, n = B.length; if (x >= n - 1) return B[n - 1].tm * 1000 + (x - (n - 1)) * MIN; if (x <= 0) return B[0].tm * 1000 + x * MIN;
    const j = Math.floor(x); return (B[j].tm + (x - j) * (B[j + 1].tm - B[j].tm)) * 1000; }
  mPosAt(t) { if (!this.bars) return this.posAt(t); const B = this.bars, n = B.length, ts = t / 1000; if (ts >= B[n - 1].tm) return n - 1 + (ts - B[n - 1].tm) / 60; if (ts <= B[0].tm) return (ts - B[0].tm) / 60;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m].tm <= ts) lo = m; else hi = m; } return lo + (ts - B[lo].tm) / Math.max(1, B[hi].tm - B[lo].tm); }
  sizeKey(mode) { const s = this.spec || {}, k = s.k === 'cme' ? 'c' : s.c && s.c.length === 1 ? 'h' : 'b';
    if (mode === 'Tick') return { p: { c: 'tkCme', h: 'tkHl', b: 'tkBs' }[k], u: k === 'c' ? 'contracts' : 'trades' };
    if (mode === 'Renko') return { p: { c: 'rCmeTicks', h: 'rHlBp', b: 'rBsBp' }[k], u: k === 'c' ? 'ticks' : 'bp' };
    return { p: { c: 'cmeTicks', h: 'hlBp', b: 'bsBp' }[k], u: k === 'c' ? 'ticks' : 'bp' }; }
  barSize(mode) { const { p, u } = this.sizeKey(mode); if (u === 'ticks') return BCFG[p] * (CME[this.spec.s] || 0.25); if (u === 'bp') return (this.R ? this.R.c[this.R.N - 1] : 100) * BCFG[p] / 10000; return BCFG[p]; }
  tickCounts() { const R = this.R, s = this.spec, n = new Float64Array(R.N);
    if (s.k === 'cme') { const v = new Map(); for (const r of (this.data && this.data.rows) || []) v.set(r.t, r.v); for (const b of NsbLive.bars(s.s)) if (b.v != null) v.set(b.t, b.v); for (let j = 0; j < R.N; j++) n[j] = +v.get(R.t[j]) || 0; }
    else for (const coin of s.c) { const d = H.data.get(coin); if (!d || !d.mins) continue;
      // older minutes (the board's archive) carry no trade count (and their volume is in other units): this coin's median count a minute
      const ns = []; for (const b of d.mins.values()) if (b.n > 0) ns.push(+b.n); ns.sort((x, y) => x - y); const med = ns.length ? ns[ns.length >> 1] : 0;
      for (let j = 0; j < R.N; j++) { const b = d.mins.get(R.t[j]); if (!b) continue; n[j] += b.n != null ? +b.n || 0 : b.v === 0 ? 0 : med; } }
    return n; }
  sizeBox() { const el = $(`${this.key}-bs`); if (!el) return; const m = this.bmode || 'Time'; el.hidden = m === 'Time' || !this.spec; if (el.hidden) return;
    const { p, u } = this.sizeKey(m), inp = $(`${this.key}-bsv`); if (document.activeElement !== inp) inp.value = BCFG[p]; $(`${this.key}-bsu`).textContent = u; }
  setBars(m) { this.bmode = m; try { localStorage.setItem(`nsb.rdx.bars.${this.key}`, m); } catch (e) {} for (const b of $(`${this.key}-bt`).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.b === m)); this.sizeBox(); this.full = true; this._db = null; this.tick(); }
  drawBars() { const R = this.R; if (!R) return []; if (this.bars) return this.bars.map(b => ({ time: b.tm * 1000, open: b.o, close: b.c })); if (!this._dw || this._dw.n !== R.N || this._dw.c !== R.c[R.N - 1]) this._dw = { n: R.N, c: R.c[R.N - 1], a: Array.from(R.t, (t, j) => ({ time: t, open: R.o[j], close: R.c[j] })) }; return this._dw.a; }
  // a picture of this chart: its header, the price pane and the four panes (owner 05/12/2026: "an option to take screenshots")
  shot() {
    // every canvas layer of the chart and its panes as it is on screen (owner 05/12/2026: drawings, stars and crosses were missing - the
    // library's takeScreenshot leaves out the layers they are drawn on)
    const stack = $(this.key).querySelector('.stack'), r = stack.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, head = 34;
    const cv = document.createElement('canvas'); cv.width = Math.round(r.width * dpr); cv.height = Math.round((r.height + head) * dpr);
    const g = cv.getContext('2d'); g.fillStyle = C.bg; g.fillRect(0, 0, cv.width, cv.height);
    for (const c of stack.querySelectorAll('canvas')) { const q = c.getBoundingClientRect(); if (q.width && q.height) g.drawImage(c, (q.left - r.left) * dpr, (q.top - r.top + head) * dpr, q.width * dpr, q.height * dpr); }
    const W = cv.width; g.save(); g.scale(dpr, dpr);
    const R = this.R, j = R ? R.N - 1 : 0, z = R ? zp(R.t[j]) : null;
    g.font = '700 16px "IBM Plex Sans", sans-serif'; g.fillStyle = '#e8eef6'; g.textBaseline = 'middle';
    const name = $(`${this.key}-symname`).textContent, px = R ? R.c[j].toFixed(this.dig) : '';
    g.fillText(`${name}  ${px}`, 10, head / 2);
    g.font = '12px "IBM Plex Mono", monospace'; g.fillStyle = '#8d99ab';
    { const x0 = 10 + g.measureText(`${name}  ${px}`).width * 1.35 + 20, room = W / dpr - x0 - 130;   // the time, and the setup's name if there is room before the mark
      const full = z ? `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm} ${TZ} · 1m · NQ RDX Confluence` : '', short = z ? `${z.d} ${MON[z.mo]} ${z.hh}:${z.mm} ${TZ}` : '';
      g.fillText(g.measureText(full).width <= room ? full : short, x0, head / 2); }
    g.font = 'italic 700 14px Candara, "Segoe UI", sans-serif'; g.fillStyle = '#E97132'; g.textAlign = 'right'; g.fillText('I/Q Indra/Quant', W / dpr - 10, head / 2);
    g.restore();
    return cv;
  }
  closed(i) { return this.R && i < this.R.N - (this.forming ? 1 : 0); }  // states at a candle's close only (the forming one: none yet)
  dayBars() { if (!this.R) return []; const n = this.nM(); if (!this._db || this._db.n !== n || this._db.b !== !!this.bars) this._db = { n, b: !!this.bars, a: this.bars ? this.bars.map(b => ({ time: b.tm * 1000 })) : Array.from(this.R.t, t => ({ time: t })) }; return this._db.a; }
  idx(ts) { const t = ts * 1000, a = this.R.t; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= t) lo = m; else hi = m - 1; } return a.length ? lo : null; }
  other() { return cols[this.key === 'c1' ? 'c2' : 'c1']; }
  // candle position (fractional, may lie past either end) <-> time, so two charts on different minute grids (CME's halts, the
  // perps' 24/7) show the same stretch of time
  timeAt(x) { const a = this.R.t, n = a.length; if (x >= n - 1) return a[n - 1] + (x - (n - 1)) * MIN; if (x <= 0) return a[0] + x * MIN;
    const j = Math.floor(x); return a[j] + (x - j) * (a[j + 1] - a[j]); }
  posAt(t) { const a = this.R.t, n = a.length; if (t >= a[n - 1]) return n - 1 + (t - a[n - 1]) / MIN; if (t <= a[0]) return (t - a[0]) / MIN;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m; else hi = m; } return lo + (t - a[lo]) / (a[hi] - a[lo]); }
  follow(src, r) {   // the other chart moved: show the same times
    if (!r || !this.R || !src.R || !this.R.N || !src.R.N) return;
    syncing = true;
    try { this.main.timeScale().setVisibleLogicalRange({ from: this.mPosAt(src.mTimeAt(r.from)), to: this.mPosAt(src.mTimeAt(r.to)) }); } catch (e) { /* not drawn yet */ }
    setTimeout(() => { syncing = false; }, 0);
  }
  cursorAt(t) {   // the other chart's cursor: the same time here (the candle open then), or none
    if (!this.R || !this.R.N || !this.all) return;
    if (t === null || t < this.R.t[0]) { for (const o of this.all) o.chart.clearCrosshairPosition(); this.hover = null; this.legend(); return; }
    const j = Math.min(this.R.N - 1, Math.floor(this.posAt(t))), ts = sec(this.R.t[j]);
    for (const o of this.all) o.chart.setCrosshairPosition(o.v(j), o.chart === this.main ? this.mSec(j) : ts, o.series);
    this.hover = j; this.legend();
  }
  draw(R, forming) {
    const full = !this.R || R.N < this.drawnN || R.N > this.drawnN + 1 || R.t[0] !== this.drawnT0 || this.full;
    const first = !this.R;
    this.R = R; this.forming = forming; this.full = false;
    const from = full ? 0 : Math.max(0, this.drawnN - 1), T = j => sec(R.t[j]);
    const put = (series, fn) => {
      if (full) { const d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = fn(j); series.setData(d); }
      else for (let j = from; j < R.N; j++) series.update(fn(j));
    };
    const pt = (v, color) => ok(v) ? (color ? { value: v, color } : { value: v }) : {};
    const line = (arr, col) => j => ({ time: T(j), ...pt(arr[j], col ? col(j) : null) });
    const bm = this.bmode || 'Time', wasBars = !!this.bars;
    this.bars = bm === 'Time' ? null : buildBars(R, bm, this.barSize(bm), bm === 'Tick' ? this.tickCounts() : null);
    if (this.bars && !this.bars.length) this.bars = null;
    if (this.bars) { const Bs = this.bars, ml = (arr, col) => Bs.map(b => ({ time: b.tm, ...pt(arr[b.j], col ? col(b.j) : null) }));
      this.candles.setData(Bs.map(b => ({ time: b.tm, open: b.o, high: b.h, low: b.l, close: b.c })));
      this.ma1.setData(ml(R.ma1, j => R.ma1c[j])); this.ma2.setData(ml(R.ma2, j => R.ma2c[j])); this.mid.setData(ml(R.mid, j => R.midc[j])); }
    else { const fm = full || wasBars, putM = (series, fn) => { if (fm) { const d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = fn(j); series.setData(d); } else for (let j = from; j < R.N; j++) series.update(fn(j)); };
      putM(this.candles, j => ({ time: T(j), open: R.o[j], high: R.h[j], low: R.l[j], close: R.c[j] }));
      putM(this.ma1, line(R.ma1, j => R.ma1c[j])); putM(this.ma2, line(R.ma2, j => R.ma2c[j])); putM(this.mid, line(R.mid, j => R.midc[j])); }
    // a line whose data arrived after the chart's first full draw is drawn in full, not just its newest point
    if (this.fS && R.force) for (const k of FKEYS) { const a = R.force[k], up = FCFG.up[k], dn = FCFG.dn[k], sr = this.fS[k], sig = a ? R.t[0] + ':' + R.N + ':' + a.findIndex(v => v === v) : '';
      if (!a) { if (full || sr._sig) { sr.setData([]); sr._sig = ''; } }
      else if (full || sr._sig !== sig) { const f0 = line(a, j => a[j] >= 0 ? up : dn), d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = f0(j); sr.setData(d); sr._sig = sig; }
      else put(sr, line(a, j => a[j] >= 0 ? up : dn)); }
    const zero = j => ({ time: T(j), value: 0 });
    for (const z of this.zeros) put(z, zero);
    PL.A.forEach((x, k) => put(this.mA[k], line(R.macd[x.tf], j => R.macd[x.tf][j] >= 0 ? x.up : x.dn)));
    PL.B.forEach((x, k) => put(this.mB[k], line(R.macd[x.tf], j => R.macd[x.tf][j] >= 0 ? x.up : x.dn)));
    PL.W.forEach((x, k) => put(this.wv[k], line(R.wave[x.tf], j => R.wave[x.tf][j] > 0 ? x.up : x.dn)));
    put(this.ncS, line(R.nc, j => R.ncCol[j]));
    if (this.pcS && R.pcl) for (const k of FKEYS) { const a = R.pcl[k], up = FCFG.up[k], dn = FCFG.dn[k]; const sr = this.pcS[k], f0 = line(a || [], j => a[j] >= 0 ? up : dn), sig = a ? R.t[0] + ':' + R.N + ':' + (a.findIndex(ok)) : ''; if (!a) { if (sr._sig) { sr.setData([]); sr._sig = ''; } } else if (full || sr._sig !== sig) { const d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = f0(j); sr.setData(d); sr._sig = sig; } else put(sr, f0); }
    PBR.slots.forEach((s, k) => { const { v, p } = R.slot[s.tf]; put(this.slS[k], line(v, j => v[j] >= (ok(p[j]) ? p[j] : v[j]) ? s.up : s.dn)); });
    this.drawnN = R.N; this.drawnT0 = R.t[0];
    if (this.stars.requestUpdate) this.stars.requestUpdate();
    if (this.gxl.requestUpdate) this.gxl.requestUpdate();
    for (const p of [this.ftint, this.fbox]) if (p && p.requestUpdate) p.requestUpdate();
    if (this.level) this.level();
    NsbDraw.redraw();
    this.placeBlink();
    // until you scroll or zoom, both charts keep to the newest minutes (a later stream snapshot can add a day after the first draw):
    // chart 1 sets the times, chart 2 follows it
    { const k = R.N - 1 - (forming ? 1 : 0), t = R.t[k];   // a star on the candle that just closed: the chime (not on loading, not twice)
      if (k >= 0 && R.star[k] && t !== this.starT && Date.now() - this.born > 15000 && Date.now() - t < 3 * MIN && Date.now() - (this.lastChime || 0) > 20000) { chime('star'); this.lastChime = Date.now(); }
      if (k >= 0 && R.star[k]) this.starT = t; }
    if (first || (full && !touched)) requestAnimationFrame(() => requestAnimationFrame(() => {   // once the chart has taken the new candles
      if (touched && !first) return;
      const o = this.other(), lead = this.key === 'c1' || !o || !o.R, N = this.R.N;
      if (lead) { const r = this.bars ? { from: this.mPosAt(this.R.t[Math.max(0, N - 360)]), to: this.nM() + 4 } : { from: Math.max(0, N - 360), to: N + 4 }; this.main.timeScale().setVisibleLogicalRange(r); if (o && o.R) o.follow(this, r); }
      else this.follow(o, o.main.timeScale().getVisibleLogicalRange());
    }));
    this.legend();
  }
  // the blink: the newest candle when 9 of the 10 conditions hold for a side (live, moves with the price), not once all 10 hold
  placeBlink() {
    const R = this.R, b = this.blink; if (!R || !R.N) { b.hidden = true; return; }
    this.gauge(R.sigL[R.N - 1], R.sigS[R.N - 1]);
    const j = R.N - 1, side = R.sigL[j] === READY ? 1 : R.sigS[j] === READY ? -1 : 0;
    // the chime: once the blink has held 5 s (not the in-minute flicker), at most once a minute per chart
    const now = Date.now();
    if (side && side === this.blinkSide) { if (!this.blinkChimed && now - this.blinkT > 5000 && now - (this.lastChime || 0) > 60000 && now - this.born > 15000) { chime('ready'); this.blinkChimed = true; this.lastChime = now; } }
    else { this.blinkSide = side; this.blinkT = now; this.blinkChimed = false; }
    const x = side ? this.main.timeScale().logicalToCoordinate(this.mL(j)) : null, y = side ? this.candles.priceToCoordinate(R.c[j]) : null;
    if (x === null || y === null) { b.hidden = true; return; }
    b.hidden = false; b.className = 'blink ' + (side > 0 ? 'u' : 'd');
    b.style.left = `${x}px`; b.style.top = `${y}px`;
  }
  // the signal gauge (owner 05/12/2026: "a bit more pronounced with additional effect like a scale or speedometer"): needle from SHORT
  // (all 10 below) to LONG (all 10 above), live; glows at 9/10, gold at 10/10
  gauge(L, S) {
    const el = $(`${this.key}-gauge`); if (!el) return;
    if (!el.firstChild) {
      const arc = (a0, a1, col) => { const p = a => [27 + 22 * Math.cos(Math.PI - a), 27 - 22 * Math.sin(Math.PI - a)], [x0, y0] = p(a0), [x1, y1] = p(a1);
        return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A22 22 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${col}" stroke-width="5" fill="none"/>`; };
      const P = Math.PI;
      el.innerHTML = `<svg viewBox="0 0 54 30">${arc(0, P * .3, '#E8604C')}${arc(P * .32, P * .45, '#a85a52')}${arc(P * .47, P * .53, '#5c6879')}${arc(P * .55, P * .68, '#4f8f6f')}${arc(P * .7, P, '#3FBF7F')}` +
        `<g class="ndl"><line x1="27" y1="27" x2="27" y2="8" stroke="#e8eef6" stroke-width="2" stroke-linecap="round"/></g><circle cx="27" cy="27" r="3" fill="#e8eef6"/></svg><span class="gt"></span>`;
    }
    const v = (L - S) / SIG.length, n = Math.max(L, S), side = L >= S ? 'LONG' : 'SHORT', all = SIG.length;
    el.querySelector('.ndl').style.transform = `rotate(${(v * 90).toFixed(1)}deg)`;
    el.querySelector('.gt').textContent = n === all ? `★ ${side} ${n}/${all}` : `${side} ${n}/${all}`;
    el.classList.toggle('rdy', n === READY); el.classList.toggle('full', n === all);
  }
  // the header's look back (owner 05/12/2026): each exit number's idea trades over the loaded days - total points and win %, the one drawn
  // highlighted; a click picks the exit the chart draws (both charts, kept in this browser)
  stats() {
    const el = $(`${this.key}-stats`), R = this.R; if (!el || !R || !R.tstats) return;
    const f = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(this.dig >= 2 ? 1 : this.dig);
    const key = EXITS.map(ex => { const q = R.tstats[ex]; return [ex, q.n, q.wins, q.pts.toFixed(4)].join(); }).join('|') + EXIT_AT + JSON.stringify(R.rankStats) + (R.trades.length ? R.trades[R.trades.length - 1].i1 : '');
    if (key === this._statsKey) return; this._statsKey = key;
    const cx = R.ctx ? (() => { const T = R.ctx.trades.filter(x => x.i1 !== null && NsbCme.dayNo(R.t[x.i0]) > NsbCme.dayNo(R.t[R.N - 1]) - 5), p = T.map(x => (x.p1 - x.p0) * x.side), tot = p.reduce((a, b) => a + b, 0);
      return `<span class="rk on" title="Context trades (stars with 5 of 6 context conditions - lab study 05/12/2026), last ${R.days} days, 1 MNQ, before fees: stop 0.12 x 10-day range, out at count <= 7 / 15:35 ET">ctx trades <b class="${tot >= 0 ? 'u' : 'd'}">${f(tot)} pts</b> <small>${T.length} · ${p.filter(x => x > 0).length} won · $${(tot * 2).toFixed(0)}</small></span>`; })() : '';
    el.innerHTML = `<span class="sd">${R.days}d</span>` + cx +   // (the exit chips and the exit's MFE / MAE came off: owner 05/12/2026)
      (() => {   // by the star's order in its trend; the order of the trade now drawn highlighted
        const cur = (() => { const t = R.trades[R.trades.length - 1]; return t && t.i1 === null ? R.rank[t.i0] : null; })();
        return `<span class="ro">★ by order</span>` + [1, 2, 3, 4, 0].map(rk => { const q = R.rankStats[rk]; if (!q) return '';
          const lab = rk === 0 ? 'vs trend' : rk === 4 ? '4th+' : ['', '1st', '2nd', '3rd'][rk], w = Math.round(q.wins / q.n * 100);
          const tip = `${rk === 0 ? 'Stars against the 9m trend' : `The ${lab} star after the trend (9m MACD + wave) turned that way`} - last ${R.days} days, each measured from its close until its count fell to ${EXIT_AT}:
` +
            `${q.n} stars · TP80 ${f(q.tp80 || 0)} (reached before the stop ${f(-q.stop)} by ${Math.round((q.tp80hit || 0) * 100)}%)
10/10 lasts: to 8 or less in ~${Math.round(q.m8)} min (half within ${Math.round(q.m8lo)}-${Math.round(q.m8hi)}), to 7 or less in ~${Math.round(q.m7)} min (half within ${Math.round(q.m7lo)}-${Math.round(q.m7hi)})
MFE average ${f(q.mfe)} (the most it offered) · MAE average ${f(-q.mae)} (the most it went against)`;
          return `<span class="rk${rk === cur ? ' on' : ''}" title="${tip}">${lab} <b class="u">${f(q.mfe)}</b>/<b class="d">${f(-q.mae)}</b> <small>n${q.n} · ≤7 ~${Math.round(q.m7)}m</small></span>`; }).join(''); })();
  }
  // the slim strip in the header (his trend tables, redrawn) and the panes' labels: the hovered minute, else the newest
  legend() {
    const R = this.R; if (!R || !R.N) return;
    this.stats(); this.plan();
    const j = this.hover !== null && this.hover < R.N ? this.hover : R.N - 1, js = Math.min(j, R.N - 1 - (this.forming && j === R.N - 1 ? 1 : 0));
    const fx = (v, d) => ok(v) ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) : '–';
    const dot = v => v === 1 ? '<i class="u">▲</i>' : v === -1 ? '<i class="d">▼</i>' : '<i class="z">•</i>';
    const tf = m => m >= 1440 ? '1D' : m >= 60 ? `${m / 60}h` : `${m}`;
    const chip = (label, cls, title) => `<span class="chip ${cls}" title="${title}">${label}</span>`;
    const tierCls = v => v >= 2 ? 'u' : v === 1 ? 'u1' : v <= -2 ? 'd' : v === -1 ? 'd1' : 'z';
    const px = R.c[j].toFixed(this.dig);
    const d0 = R.c[R.t.length ? (() => { let k = j; const dn = NsbCme.dayNo(R.t[j]); while (k > 0 && NsbCme.dayNo(R.t[k - 1]) === dn) k--; return k; })() : 0];
    const chg = (R.c[j] / d0 - 1) * 100;
    const ti = R.tint[js];
    $(`${this.key}-sl`).innerHTML =
      `<span class="px num">${px}</span><span class="num ${chg >= 0 ? 'up' : 'down'}">${fx(chg, 2)}%</span>` +
      `<span class="sep"></span>` +   // (the ALL LONG / NO TREND chip came off: owner 05/12/2026)
      // (MAX / MID, S1 / S2, the signal count and the PBR status came off: owner 05/12/2026)
      `<span class="grpx" title="Waves: EMA 21 − EMA 47 above / below 0"><b>W</b>${WAVES.map(w => `<span class="tfx"><small>${w.tf}</small>${dot(Math.sign(R.wave[w.tf][j]) || 0)}</span>`).join('')}</span>` +
      (this.fS ? (() => { const b = R.bias ? R.bias[Math.min(j, R.N - 1)] : 0, done = (R.btr || []).filter(q => q.usd !== null), w = done.filter(q => q.usd > 0).length, net = done.reduce((a, q) => a + q.usd, 0), lv = (R.btr || []).find(q => q.live);
        const chip = (k, on, html, title) => `<span class="lc${on ? '' : ' off'}" data-fl="${k}" title="${title}" style="cursor:pointer;margin-left:8px">${html}</span>`;
        return chip('on', FLIP.on, `6 lines <b style="color:${b > 0 ? FLIP.up : b < 0 ? FLIP.dn : '#8d99ab'}">${!FLIP.on ? 'off' : b > 0 ? 'ALL LONG' : b < 0 ? 'ALL SHORT' : 'mixed'}</b>`, 'Leaders, Neutrals, Laggards on PBR % change and Force: click to switch the flip study on / off') +
          (FLIP.on ? chip('tint', FLIP.tint, 'tint', 'the price tint when all six lines are on one side: click to switch') +
            (this.spec && (this.spec.k === 'cme' && this.spec.s === 'MNQ' || this.spec.k === 'hl' && this.spec.c.length === 1 && this.spec.c[0] === 'xyz:XYZ100') ? chip('split', FLIP.split, `split bracket ${FLIP.sQ1}@+${FLIP.sTp1} & ${FLIP.sQ2}@+${FLIP.sTp2}, SL ${FLIP.sSl}`, 'the split bracket instead of 6 MNQ +30 / -100: click to switch') : '') +
            chip('marks', FLIP.marks, this.spec && (this.spec.k === 'cme' && this.spec.s === 'MNQ' || this.spec.k === 'hl' && this.spec.c.length === 1 && this.spec.c[0] === 'xyz:XYZ100') ? `full-flip trades ${String(FLIP.from).padStart(2, '0')}:00-${String(FLIP.to).padStart(2, '0')}:00 ET (${this.spec.k === 'hl' ? 'XYZ100 prices, $ as MNQ: ' : ''}${FLIP.split ? `${FLIP.sQ1} MNQ +${FLIP.sTp1} & ${FLIP.sQ2} MNQ +${FLIP.sTp2}, SL ${FLIP.sSl} pts = +$${FLIP.sTp1 * FLIP.sQ1 * FLIP.pv} / +$${FLIP.sTp2 * FLIP.sQ2 * FLIP.pv} / −$${FLIP.sSl * (FLIP.sQ1 + FLIP.sQ2) * FLIP.pv}` : `${FLIP.qty} MNQ, TP ${FLIP.tp} / SL ${FLIP.sl} pts = +$${FLIP.tp * FLIP.pv * FLIP.qty} / −$${FLIP.sl * FLIP.pv * FLIP.qty}`}) <b>${done.length} · ${w} won · <span style="color:${net >= 0 ? '#3FBF7F' : '#E8604C'}">${net >= 0 ? '+' : '−'}$${Math.abs(Math.round(net)).toLocaleString('en-US')}</span>${lv ? ` · open ${lv.d > 0 ? 'L' : 'S'} ${lv.pts >= 0 ? '+' : ''}${lv.pts.toFixed(2)} pts` : ''}</b>` : `full flips <b>${R.bflip ? R.bflip.reduce((a, v) => a + v, 0) : 0}</b>`, 'the full-flip marks (trades on the MNQ chart): click to switch') : ''); })() : '');
    const tag = (id, html) => { const e = $(`${this.key}-${id}`); if (e) e.innerHTML = html; };
    const v = (arr, d, up, dn) => `<b class="t-v" style="color:${arr[j] >= 0 ? up : dn}">${fx(arr[j], d)}</b>`;   // (the board's Labels button hides the values, Pane labels the whole label)
    const dg = this.mdig;
    // each timeframe a switch: on = its name in its colour and its value; off = dim, click to add it
    const sw = (p, x, arr, d) => LON[p + x.tf] ? `<span class="lc" data-l="${x.tf}" title="${tfName(x.tf)}: click to hide"><i style="color:${x.up}">${tfName(x.tf)}</i> ${v(arr, d, x.up, x.dn)}</span>`
      : `<span class="lc off" data-l="${x.tf}" title="${tfName(x.tf)}: click to add">+${tfName(x.tf)}</span>`;
    tag('ta', `<span class="tn">MACD</span>` + PL.A.map(x => sw('A', x, R.macd[x.tf], dg)).join(''));
    tag('tb', `<span class="tn">MACD</span>` + PL.B.map(x => sw('B', x, R.macd[x.tf], dg)).join(''));
    tag('tw', `<span class="tn">Waves 21/47 · ${this.unit}</span>` + PL.W.map(x => sw('W', x, R.wave[x.tf], 1)).join(''));
    if (this.pcS) { const sw = (key, on, name, col, value) => on ? `<span class="lc" data-p="${key}" title="${name}: click to hide"><i style="color:${col}">${name}</i> ${value}</span>` : `<span class="lc off" data-p="${key}" title="${name}: click to show">+${name}</span>`;
      tag('tp', `<span class="tn">RDX PBR · % from the prior close</span>` + FKEYS.map(k => { const a = R.pcl && R.pcl[k], v = a ? a[j] : NaN, col = ok(v) && v < 0 ? FCFG.dn[k] : FCFG.up[k];
          return sw(`pc.${k}`, PCFG.pc[k], FNAME_[k], col, a ? `<b class="t-v" style="color:${col}">${fx(v, 2)}%</b>` : '…'); }).join('') +
        sw('net', PCFG.net, 'this chart net', R.ncCol[j], `<b class="t-v" style="color:${R.ncCol[j]}">${fx(R.nc[j], 3)}%</b>`) +
        PBR.slots.map(s0 => { const { v: a, p } = R.slot[s0.tf], col = a[j] >= (ok(p[j]) ? p[j] : a[j]) ? s0.up : s0.dn; return sw(s0.tf === 3 ? 's3' : 's9', s0.tf === 3 ? PCFG.s3 : PCFG.s9, `${s0.tf}m avg`, col, `<b class="t-v" style="color:${col}">${fx(a[j], 3)}</b>`); }).join(''));
    } else tag('tp', `<span class="tn">RDX PBR</span><span>net <b class="t-v" style="color:${R.ncCol[j]}">${fx(R.nc[j], 3)}%</b></span>` +
      PBR.slots.map(s => { const { v: a, p } = R.slot[s.tf]; return `<span>${s.tf}m <b class="t-v" style="color:${a[j] >= (ok(p[j]) ? p[j] : a[j]) ? s.up : s.dn}">${fx(a[j], 3)}</b></span>`; }).join('') +
      `<span>1m avg <b class="t-v" style="color:${j && R.avg[j] > R.avg[j - 1] ? PBR.avgUp : PBR.avgDn}">${fx(R.avg[j], 3)}</b></span>`);
    if (this.fS) { const F_ = R.force || {};
      tag('tf', `<span class="tn">Force</span>` + FKEYS.map(k => { const on = FCFG.show[k], a = F_[k], v = a ? a[j] : NaN, col = ok(v) && v < 0 ? FCFG.dn[k] : FCFG.up[k];
        if (!on) return `<span class="lc off" data-f="${k}" title="${FNAME_[k]}: click to add">+${FNAME_[k]}</span>`;
        return `<span class="lc" data-f="${k}" title="${FNAME_[k]}: click to hide"><i style="color:${col}">${FNAME_[k]}</i> <b class="t-v" style="color:${col}">${ok(v) ? (v > 0 ? '+' : '') + v.toFixed(0) : a ? '–' : '…'}</b></span>`; }).join('')); }
    tag('tm', `<span class="tn">Magic MA 5m</span><span>EMA 8 <b style="color:${R.ma1c[j]}">${ok(R.ma1[j]) ? R.ma1[j].toFixed(this.dig) : '–'}</b></span><span>EMA 21 <b style="color:${R.ma2c[j]}">${ok(R.ma2[j]) ? R.ma2[j].toFixed(this.dig) : '–'}</b></span><span>Mid 8 <b style="color:${R.midc[j]}">${ok(R.mid[j]) ? R.mid[j].toFixed(this.dig) : '–'}</b></span>`);
  }
}

// ---- the sources: a CME future (the VPS's data) or Hyperliquid markets (one alone, or several as an equal-weight basket) ---------
const CME = { MNQ: 0.25, MES: 0.25, MYM: 1, M2K: 0.1, MGC: 0.1, SIL: 0.005, MCL: 0.01, NG: 0.001 };
const CME_NAME = { MNQ: 'Micro Nasdaq-100', MES: 'Micro S&P 500', MYM: 'Micro Dow', M2K: 'Micro Russell 2000', MGC: 'Micro gold', SIL: 'Micro silver', MCL: 'Micro crude', NG: 'Natural gas' };
const decOf = step => Math.max(0, Math.ceil(-Math.log10(step) - 1e-9));
const F = { idx: null, days: [], files: new Map(), swing: new Map() };   // the saved futures days (all CME symbols in one file per UTC day)
async function futIndex() {
  try { const j = await (await fetch('data/futures/1m/index.json', { cache: 'no-cache' })).json(); F.days = (j.dates || []).map(String).sort(); } catch (e) { /* the last list stands */ }
}
async function futDay(k) {
  if (!F.files.has(k)) F.files.set(k, fetch(`data/futures/1m/${k}.json`, { cache: 'no-cache' }).then(r => r.json()).catch(() => { F.files.delete(k); return {}; }));
  return F.files.get(k);
}
async function swingOf(sym) {
  if (!F.swing.has(sym)) F.swing.set(sym, fetch(`data/swing/${sym}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null));
  return F.swing.get(sym);
}
async function cmeLoad(sym) {
  if (!F.days.length) await futIndex();
  if (window.NsbRolls) await NsbRolls.load();   // the contract switches (cmeSeries smooths them)
  const sw = await swingOf(sym);
  const days = F.days.slice(sw && sw['60'] ? -6 : -14);   // (6 saved days: the prior 5 trading days in full - owner 05/12/2026)   // no hourly file: more saved days, so the 1D EMA 8 has its days
  const files = await Promise.all(days.map(futDay));
  return { sw, rows: files.flatMap(j => (j[sym] || []).map(([t, o, h, l, c, v]) => ({ t: t * 1000, o, h, l, c, v }))) };
}
function cmeSeries(sym, d) {
  const by = new Map();
  for (const b of d.rows) by.set(b.t, b);
  for (const b of NsbLive.bars(sym)) by.set(b.t, b);
  // older contracts moved onto the one traded now (rolls.js, as on the MNQ page; owner 14/12/2026: the March roll put a 275-point step
  // into the MNQ chart, its MACD / waves panes and its PBR % at the Sunday open)
  const mins = window.NsbRolls ? NsbRolls.adjust(sym, [...by.values()].sort((a, b) => a.t - b.t)) : [...by.values()].sort((a, b) => a.t - b.t);
  if (!mins.length) return null;
  const W0 = mins[0].t, hrs = [];
  if (d.sw && d.sw['60']) {
    const rows = d.sw['60'].map(([t, o, h, l, c]) => ({ t: t * 1000, o, h, l, c }));
    // the hourly series is back-adjusted: put it on the minutes' contract (the median gap over the hours inside both)
    const at = new Map(mins.map(b => [b.t, b])), gaps = [];
    for (const r of rows) if (r.t >= W0) { const m = at.get(r.t + 59 * MIN); if (m) gaps.push(m.c - r.c); }
    gaps.sort((a, b) => a - b); const off = gaps.length ? gaps[gaps.length >> 1] : 0;
    for (const r of rows) if (r.t < W0 && r.t >= W0 - PREFIX_H * HOUR) hrs.push({ t: r.t, o: r.o + off, h: r.h + off, l: r.l + off, c: r.c + off });
  }
  const all = hrs.concat(mins), n = all.length;
  const S = { t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), n1: hrs.length, tick: CME[sym], sym };
  all.forEach((b, i) => { S.t[i] = b.t; S.o[i] = b.o; S.h[i] = b.h; S.l[i] = b.l; S.c[i] = b.c; });
  return S;
}
const H = { all: [], dflt: [], data: new Map(), ws: null, wsLast: 0, subs: '' };
const NONSTOCK = new Set(['XYZ100', 'SP500', 'GOLD', 'SILVER', 'COPPER', 'NATGAS', 'PLATINUM', 'PALLADIUM', 'CL', 'BRENTOIL', 'HO', 'JPY', 'EUR', 'GBP', 'KR200',
  'JP225', 'NIFTY', 'EWY', 'EWJ', 'EWZ', 'EWT', 'XLE', 'SMH', 'URNM', 'XBI', 'TLT', 'SOXL', 'SOXS', 'TQQQ', 'MAGS', 'KORU', 'DRAM', 'MUU', 'SNXX', 'PURRDAT', 'BOT', 'STRC']);
const tk = c => c.replace(/^xyz:/, '');
const groupOf = c => !c.startsWith('xyz:') ? 'crypto' : NONSTOCK.has(tk(c)) ? 'other' : 'stock';
async function hlUniverse() {
  const meta = dex => fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dex ? { type: 'meta', dex } : { type: 'meta' }) })
    .then(r => r.json()).then(j => (j.universe || []).filter(u => !u.isDelisted).map(u => u.name)).catch(() => []);
  const [x, m] = await Promise.all([meta('xyz'), meta(null)]);
  H.all = [...x, ...m];
  try { const b = await (await fetch('basket.json', { cache: 'no-cache' })).json(); H.dflt = Object.keys(b.members || {}); } catch (e) { H.dflt = []; }
  for (const c of H.dflt) if (!H.all.includes(c)) H.all.push(c);
}
// Each market's candles are kept in this browser (IndexedDB), so a reload asks Hyperliquid only for what is new: a first load of
// 13 markets (5000 minutes + 45 days of hours each) is more than Hyperliquid allows an address in a minute
const IDB = { db: null };
function idb() {
  if (!IDB.db) IDB.db = new Promise(res => { try { const r = indexedDB.open('nsb-rdx', 1); r.onupgradeneeded = () => r.result.createObjectStore('hl');
    r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } });
  return IDB.db;
}
async function idbGet(k) { const db = await idb(); if (!db) return null; return new Promise(res => { try { const q = db.transaction('hl').objectStore('hl').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } }); }
async function idbPut(k, v) { const db = await idb(); if (!db) return; try { db.transaction('hl', 'readwrite').objectStore('hl').put(v, k); } catch (e) { /* not kept: fine */ } }
const packB = b => [b.t, b.o, b.h, b.l, b.c, b.v];
const unpackB = a => ({ t: a[0], o: a[1], h: a[2], l: a[3], c: a[4], v: a[5] });
function hlSave(coin) { const d = H.data.get(coin); if (d && d.mins) idbPut(coin, { hours: d.hours.map(packB), mins: [...d.mins.values()].sort((a, b) => a.t - b.t).map(packB) }); }
const ARCH = new Map();
function archiveDay(k) {   // one UTC day of the board's perps archive (none: null), fetched once per page
  if (!ARCH.has(k)) ARCH.set(k, fetch(`data/1m/${k}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null));
  return ARCH.get(k);
}
async function hlFetch(coin) {
  if (H.data.has(coin)) return H.data.get(coin);
  const p = (async () => {
    const now = Date.now(), W0 = Math.floor((now - 4980 * MIN) / MIN) * MIN, H0 = W0 - PREFIX_H * HOUR;
    const saved = await idbGet(coin);
    let hours = saved ? saved.hours.map(unpackB).filter(b => b.t >= H0 && b.t + HOUR <= W0) : [];
    let mins = saved ? saved.mins.map(unpackB).filter(b => b.t >= W0) : [];
    const lastM = mins.length ? mins[mins.length - 1].t : W0;   // (before the archive's older minutes are added)
    // the 5 trading days before (owner 05/12/2026: "on the charts for now...use the prior 5 days"): Hyperliquid keeps ~3.5 days of minutes,
    // so the days before come from the board's own daily archive (data/1m: his basket's stocks), where it has the market
    { const want0 = now - 6 * DAY, have = new Set(mins.map(b => b.t));
      for (let d = Math.floor(want0 / DAY) * DAY; d < W0; d += DAY) { const k = new Date(d).toISOString().slice(0, 10), j = await archiveDay(k);
        for (const r of (j && j.coins && j.coins[coin]) || []) { const b = toBar({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5], n: r[6] }); if (b.t >= want0 && b.t < W0 && !have.has(b.t)) { mins.push(b); have.add(b.t); } } }
      mins.sort((a, b) => a.t - b.t); }
    const lastH = hours.length ? hours[hours.length - 1].t + HOUR : W0 - (PREFIX_H + 2) * HOUR;
    const [h1, m1] = await Promise.all([
      lastH < W0 - HOUR ? candleRows(coin, '1h', lastH, W0) : Promise.resolve([]),
      candleRows(coin, '1m', lastM, now)]);
    const hm = new Map(hours.map(b => [b.t, b])); for (const b of (h1 || []).map(toBar)) if (b.t >= H0 && b.t + HOUR <= W0) hm.set(b.t, b);
    const mm = new Map(mins.map(b => [b.t, b])); for (const b of (m1 || []).map(toBar)) mm.set(b.t, b);
    return { hours: [...hm.values()].sort((a, b) => a.t - b.t), mins: mm };
  })();
  H.data.set(coin, p);
  try { const d = await p; H.data.set(coin, d); hlSave(coin); return d; } catch (e) { H.data.delete(coin); throw e; }
}
setInterval(() => { for (const c of H.data.keys()) hlSave(c); }, 5 * MIN);   // the live minutes too
window.addEventListener('pagehide', () => { for (const c of H.data.keys()) hlSave(c); });
function hlSeries(list) {   // one market: its own candles; several: an equal-weight basket from 100 (log returns averaged over the markets trading)
  const coins = list.filter(c => H.data.get(c) && H.data.get(c).mins); if (!coins.length) return null;
  let W0 = Infinity, last = -Infinity;
  for (const c of coins) for (const t of H.data.get(c).mins.keys()) { if (t < W0) W0 = t; if (t > last) last = t; }
  if (!isFinite(W0)) return null;
  const hrs = []; for (let t = Math.floor((W0 - PREFIX_H * HOUR) / HOUR) * HOUR; t < W0; t += HOUR) hrs.push(t);
  const grid = hrs.slice(); for (let t = W0; t <= last; t += MIN) grid.push(t);
  const n = grid.length, n1 = hrs.length;
  const lc = new Float64Array(n), lh = new Float64Array(n), ll = new Float64Array(n), cnt = new Int32Array(n);
  let first = NaN;
  for (const c of coins) {
    const d = H.data.get(c), hm = new Map(d.hours.map(b => [b.t, b]));
    let prev = NaN;
    for (let i = 0; i < n; i++) {
      const b = i < n1 ? hm.get(grid[i]) : d.mins.get(grid[i]), cl = b ? b.c : prev;
      if (coins.length === 1 && isNaN(first) && ok(cl)) first = cl;   // one market: its own prices (the level starts at its first close)
      if (ok(prev) && ok(cl) && prev > 0) {
        lc[i] += Math.log(cl / prev); lh[i] += Math.log((b ? Math.max(b.h, cl) : cl) / prev); ll[i] += Math.log((b ? Math.min(b.l, cl) : cl) / prev); cnt[i]++;
      }
      if (ok(cl)) prev = cl;
    }
  }
  const S = { t: Float64Array.from(grid), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), n1 };
  let lvl = coins.length === 1 && ok(first) ? first : 100;
  for (let i = 0; i < n; i++) {
    const k = cnt[i] || 1, o = lvl;
    S.o[i] = o; S.h[i] = o * Math.exp(lh[i] / k); S.l[i] = o * Math.exp(ll[i] / k); lvl = o * Math.exp(lc[i] / k); S.c[i] = lvl;
    S.h[i] = Math.max(S.h[i], o, lvl); S.l[i] = Math.min(S.l[i], o, lvl);
  }
  S.tick = i => S.c[i] / 10000;   // waves in basis points of the level
  return S;
}
function hlStream() {   // one socket for every Hyperliquid market on screen
  const want = [...new Set([...Object.values(cols).filter(c => c.spec && c.spec.k === 'hl').flatMap(c => c.spec.c), ...forceCoins()])].sort(), key = want.join();
  if (key === H.subs && H.ws && H.ws.readyState <= 1) return;
  H.subs = key;
  if (H.ws) { try { H.ws.onclose = null; H.ws.close(); } catch (e) {} H.ws = null; }
  if (!want.length) return;
  const ws = H.ws = new WebSocket('wss://api.hyperliquid.xyz/ws');
  ws.onopen = () => { for (const coin of want) ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin, interval: '1m' } })); };
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.channel !== 'candle' || !m.data) return;
    const r = m.data, d = H.data.get(r.s); if (!d || !d.mins) return;
    H.wsLast = Date.now(); d.mins.set(r.t, toBar(r));
    const fz = forceCoins().includes(r.s); for (const c of Object.values(cols)) if (c.spec && (fz || (c.spec.k === 'hl' && c.spec.c.includes(r.s)))) c.tick();
  };
  ws.onclose = () => setTimeout(() => { if (H.ws === ws) { H.subs = ''; hlStream(); } }, 3000);
}
setInterval(() => { if (H.ws && H.ws.readyState === WebSocket.OPEN) H.ws.send('{"method":"ping"}'); }, 30000);

// ---- a slot: its source, loaded and drawn (throttled to ~3 a second, board rule 02/12/2026) ---------------------------------------
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (timer) return; const w = Math.max(0, due - Date.now()); timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, w); }; };
const LPM = window.RDX_MODE === 'liveplan';   // the Live Plan page (owner 05/12/2026: "build the page")
const SLOT_KEY = k => `${LPM ? 'nsb.lp' : 'nsb.rdx'}.slot.${k}`;
const specName = s => s.k === 'cme' ? s.s : s.c.length === 1 ? tk(s.c[0]) : `Basket · ${s.c.length}`;
Object.assign(Column.prototype, {
  async setSpec(spec, save = true) {
    if (LPM && this.key === 'c2') { this.spec = spec; return; }
    this.spec = spec; this.R = null; this.drawnN = 0; this.minute = 0; this.data = null; this.ver = (this.ver || 0) + 1;
    const v = this.ver;
    if (save) try { localStorage.setItem(SLOT_KEY(this.key), JSON.stringify(spec)); } catch (e) {}
    $(`${this.key}-symname`).textContent = specName(spec); setTimeout(() => this.sizeBox(), 0);
    const sameDflt = spec.k === 'hl' && spec.c.length === H.dflt.length && spec.c.every(c => H.dflt.includes(c));
    $(`${this.key}-list`).textContent = spec.k === 'cme' ? `${CME_NAME[spec.s] || ''} · CME` : spec.c.length === 1 ? 'Hyperliquid' : (sameDflt ? `your ${H.dflt.length}: ` : '') + spec.c.map(tk).join(' ');
    $(`${this.key}-list`).title = spec.k === 'hl' ? spec.c.map(tk).join(', ') : '';
    $(`${this.key}-note`).textContent = 'Loading…';
    for (const s of [this.candles, this.ma1, this.ma2, this.mid, ...this.zeros, ...this.mA, ...this.mB, ...this.wv, this.ncS, ...this.slS]) s.setData([]);
    try {
      if (spec.k === 'cme') {
        const d = await cmeLoad(spec.s); if (v !== this.ver) return;
        this.data = d; const st = CME[spec.s] || 0.01, dg = decOf(st); this.setFormat(dg, Math.min(5, dg + 2), 'ticks');
      } else {
        for (let i = 0; i < spec.c.length; i += 6) await Promise.all(spec.c.slice(i, i + 6).map(c => hlFetch(c).catch(() => null)));
        if (v !== this.ver) return;
        hlStream();
      }
    } catch (e) { $(`${this.key}-note`).textContent = 'Could not load: ' + e.message; return; }
    $(`${this.key}-note`).textContent = '';
    this.full = true; this.first = true; this.tick();
  },
  build() {
    const s = this.spec; if (!s) return null;
    if (s.k === 'cme') return this.data ? cmeSeries(s.s, this.data) : null;
    const S = hlSeries(s.c);
    if (S && !this.fmtSet) { const v = S.c[S.c.length - 1], dg = v >= 1000 ? 2 : v >= 10 ? 2 : v >= 1 ? 4 : 6; this.setFormat(dg, Math.min(6, dg + 2), 'bp'); }
    return S;
  },
});
const ticks = new WeakMap();
Column.prototype.tick = function () {
  if (LPM && this.key === 'c2') return;   // the Live Plan page draws one chart
  if (!ticks.has(this)) ticks.set(this, calm(() => {
    const S = this.build(); if (!S || S.t.length <= S.n1) return;
    const R = compute(S), lastT = R.t[R.N - 1];
    if (lastT !== this.minute) { this.full = true; this.minute = lastT; }   // a new minute: everything again (the closed states too)
    let forming;
    if (this.spec.k === 'cme') { const cur = NsbLive.cur(this.spec.s); forming = !!cur && cur.t === lastT; } else forming = lastT + MIN > Date.now();
    if (this.fS) { if (!this._fc || this._fc.t !== lastT || this._fc.n !== R.N) this._fc = { t: lastT, n: R.N, f: forceLines(S, this.spec.k === 'cme' && this.spec.s === 'MNQ' ? 'MNQ' : this.spec.k === 'hl' && this.spec.c.length === 1 && this.spec.c[0] === 'xyz:XYZ100' ? 'XYZ' : null, FLIP.on ? BIASK : null) };
      else this._fc.f.step(S); R.force = this._fc.f;
      { const ri = cmeRefIdx(S.t, S.n1); R.refP = Float64Array.from(ri, r => r >= 0 ? S.c[r] : NaN); }   // the prior CME close, as the % lines
      R.pcl = pcLines(S, this.spec.k === 'cme' && this.spec.s === 'MNQ' ? 'MNQ' : this.spec.k === 'hl' && this.spec.c.length === 1 && this.spec.c[0] === 'xyz:XYZ100' ? 'XYZ' : null, R, FLIP.on ? BIASK : null);
      if (FLIP.on) flipTrades(R, R.N - (forming ? 1 : 0), (this.spec.k === 'cme' && this.spec.s === 'MNQ' || this.spec.k === 'hl' && this.spec.c.length === 1 && this.spec.c[0] === 'xyz:XYZ100')); else { R.bias = null; R.bflip = null; R.btr = null; } }
    if (this.first) { this.first = false; this.R = null; }
    this.draw(R, forming);
  }, 330));
  ticks.get(this)();
};

Column.prototype.plan = function () {
  const el = $(`${this.key}-plan`), R = this.R; if (!el) return;
  if (!R || !R.ctxAt || !this.spec || this.spec.k !== 'cme' || this.spec.s !== 'MNQ') { el.hidden = true; const o = $(`${this.key}-pov`); if (o) o.hidden = true; return; }
  const j = this.hover !== null && this.hover < R.N ? this.hover : R.N - 1, L = R.sigL[j], S_ = R.sigS[j], sd = L >= S_ ? 1 : -1, n = Math.max(L, S_);
  const cx = R.ctxAt(j, sd); if (!cx.rr) { el.hidden = true; return; }
  const sc = cx.fl.filter(f => f[1]).length, word = sd > 0 ? 'LONG' : 'SHORT', cls = sd > 0 ? 'u' : 'd', stopPts = 0.12 * cx.rr, d = this.dig;
  const open = R.ctx && R.ctx.trades.find(T => T.i0 <= j && (T.i1 === null || T.i1 >= j));
  const late = cx.since >= 21.5 * HOUR;
  let verdict, vc;
  if (open && open.i0 === j) { verdict = `TAKE IT: ${open.side > 0 ? "LONG" : "SHORT"} star, context ${open.score}/6`; vc = open.side > 0 ? "u" : "d"; }
  else if (open) { verdict = `IN A TRADE: ${open.side > 0 ? 'LONG' : 'SHORT'} since ${new Date(R.t[open.i0]).toLocaleTimeString('en-GB', { timeZone: TZS[TZ], hour: '2-digit', minute: '2-digit' })}`; vc = open.side > 0 ? 'u' : 'd'; }
  else if (late) { verdict = 'NO NEW TRADES (15:30-18:00 ET)'; vc = 'no'; }
  else if (R.star[j] && sc >= 5) { verdict = `TAKE IT: ${word} star (10/10), lab context ${sc}/6`; vc = cls; }
  else if (sc < 5) { verdict = `STAND ASIDE: your signal ${n}/10, lab context only ${sc}/6`; vc = 'no'; }
  else if (n >= SIG.length - 1) { verdict = `GET READY: ${word} ${n}/${SIG.length}, context ${sc}/6`; vc = cls; }
  else { verdict = `WAIT: ${word} side ${n}/${SIG.length}, context ${sc}/6`; vc = 'no'; }
  const pts = v => `${v.toFixed(d)} pts ($${(v * 2).toFixed(0)} a micro)`;
  const T = open || (R.star[j] ? R.ctx.trades.find(x => x.i0 === j) : null);
  const plan = ND_PLAN.get();
  el.hidden = false;
  // on the RDX tab: ONE line by default (owner 05/12/2026: "the plan needs to be a bit more smarter in its display..its taking over the
  // entire price pane"); 'details' opens the cards (kept in this browser). The Live Plan page always shows the cards.
  const open_ = LPM || PLAN_OPEN.on;
  el.classList.toggle('mini', !open_);
  const ov = $(`${this.key}-pov`) || (() => { const d_ = document.createElement('div'); d_.id = `${this.key}-pov`; d_.className = 'pov'; $(`${this.key}-main`).appendChild(d_); return d_; })();
  ov.hidden = open_;
  if (!open_) {
    // ON the price pane (owner 05/12/2026: "keep the most critical portions of the live plan on the price pane"): a small see-through box
    el.hidden = true;
    const tr6 = [0, 1, 2, 3, 4, 5].every(k => R.conds(j)[k] === sd), m9 = R.macd[9][j], w9 = R.wave[9][j];
    const pair = m9 > 0 && w9 > 0 ? '<span class="u">UP</span>' : m9 < 0 && w9 < 0 ? '<span class="d">DOWN</span>' : 'split';
    ov.innerHTML = `<div class="pv ${vc}">${verdict}</div>` +
      `<div>${word} <b>${n}/10</b> · trend ${tr6 ? `<span class="${cls}">${sd > 0 ? 'UP' : 'DOWN'}</span>` : 'not full'} · 9m pair ${pair}</div>` +
      `<div>stop <b>${stopPts.toFixed(d)}</b> ($${(stopPts * 2).toFixed(0)}/micro) · no target` +
      (T && T.heat ? ` · <span style="color:#FF9800">heat $${(T.heat * 2).toFixed(0)}</span> <span style="color:#00E5FF">run $${(T.run * 2).toFixed(0)}</span>` : '') + `</div>` +
      `<div class="pm">lab context ${sc}/6 <button type="button" class="mtog" title="The full plan above the chart">details ▾</button></div>`;
    ov.querySelector('.mtog').onclick = () => { PLAN_OPEN.set(true); this.legend(); };
    return;
  }
  if (!open_) {
    el.innerHTML = `<span class="mv ${vc}">${verdict}</span><span class="mi">your signal <b>${n}/10</b></span><span class="mi">lab context <b>${sc}/6</b></span>` +
      `<span class="mi">stop ${stopPts.toFixed(d)} pts ($${(stopPts * 2).toFixed(0)}/micro), no target</span>` +
      (T && T.heat ? `<span class="mi" style="color:#FF9800">heat $${(T.heat * 2).toFixed(0)}</span><span class="mi" style="color:#00E5FF">run $${(T.run * 2).toFixed(0)}</span>` : '') +
      `<button type="button" class="mtog" title="Show the full plan (your 10 conditions, context, bracket, size)">details ▾</button>`;
    el.querySelector('.mtog').onclick = () => { PLAN_OPEN.set(true); this.legend(); };
    return;
  }
  el.innerHTML = (LPM ? '' : `<button type="button" class="mtog mclose" title="Back to one line">one line ▴</button>`) + `<div><h4>Should I trade?</h4><div class="v ${vc}">${verdict}</div>
      <div class="no" style="margin-top:3px">${plan ? plan : 'Plan of record: see Next Day'}</div></div>
    ${hisConds(R, j, sd, word)}
    <div><h4>Lab context filter (${sc}/6, the chart takes 5+)</h4><ul>${cx.fl.map(([nm, v]) => `<li class="${v ? 'ok' : 'no'}">${v ? '✓' : '✗'} ${nm}</li>`).join('')}</ul></div>
    <div><h4>Bracket</h4><ul><li>Stop ${pts(stopPts)}</li><li>Target: none - let it run</li><li>Out: count ≤ ${EXIT_AT}, 15:35 ET, or the stop</li>
      ${T && T.heat ? `<li style="color:#FF9800">Likely heat ${pts(T.heat)}</li><li style="color:#00E5FF">Likely run ${pts(T.run)}</li>` : '<li class="no">heat / run forecast at the star</li>'}</ul></div>
    <div><h4>Size (flat)</h4><ul><li>2026 per micro: avg $${LP.perMicro.avg.toFixed(1)} a trade, win ${Math.round(LP.perMicro.win * 100)}%</li>
      <li>worst trade -$${LP.perMicro.worst}, year's drawdown -$${LP.perMicro.dd.toLocaleString()}</li>
      <li>micros ≈ drawdown room ÷ $${LP.perMicro.dd.toLocaleString()} (e.g. $${(LP.perMicro.dd * 2).toLocaleString()} → 2)</li>
      <li class="no">Same size every trade: sizing up quiet trades did worse</li></ul></div>` + (LPM ? lpExtra(R, j, cx, d) : '');
  const x = el.querySelector('.mclose'); if (x) x.onclick = () => { PLAN_OPEN.set(false); this.legend(); };
};
// HIS definitions (owner 05/12/2026: "check ur conditions..do they match with the trend and reversal and entry conditions"):
// TREND = waves 21/47 + MACD 12/26 on 9m, 5m, 3m all one side of 0; ENTRY = + 1m net change vs the 3m and 9m PBR averages + MACD 2m and 1m
// (the 10 = the star); REVERSAL = the 9m MACD and 9m wave both flip. Same SIG list the star and the speedometer use.
function hisConds(R, j, sd, word) {
  const cv = R.conds(j), tick = (k, nm) => `<li class="${cv[k] === sd ? 'ok' : 'no'}">${cv[k] === sd ? '✓' : '✗'} ${nm}</li>`;
  const tr = [0, 1, 2, 3, 4, 5].every(k => cv[k] === sd), n = cv.filter(v => v === sd).length;
  const m9 = R.macd[9][j], w9 = R.wave[9][j], pair = m9 > 0 && w9 > 0 ? 'both UP' : m9 < 0 && w9 < 0 ? 'both DOWN' : 'split - no reversal';
  return `<div><h4>Your conditions for a ${word} (${n}/10${n === 10 ? ' ★' : ''})</h4><ul>
    <li class="${tr ? (sd > 0 ? 'u' : 'd') : 'no'}"><b>Trend ${tr ? word === 'LONG' ? 'UP' : 'DOWN' : 'not full'}</b></li>
    ${tick(0, 'wave 9m')}${tick(1, 'wave 5m')}${tick(2, 'wave 3m')}${tick(3, 'MACD 9m')}${tick(4, 'MACD 5m')}${tick(5, 'MACD 3m')}
    <li><b>Entry</b></li>${tick(6, 'net change vs 3m avg')}${tick(7, 'net change vs 9m avg')}${tick(8, 'MACD 2m')}${tick(9, 'MACD 1m')}
    <li class="${m9 > 0 && w9 > 0 ? 'u' : m9 < 0 && w9 < 0 ? 'd' : 'no'}"><b>Reversal pair</b> 9m MACD + wave: ${pair}</li></ul></div>`;
}
const PLAN_OPEN = { on: (() => { try { return localStorage.getItem('nsb.rdx.plan.open') === '1'; } catch (e) { return false; } })(),
  set(v) { this.on = v; try { localStorage.setItem('nsb.rdx.plan.open', v ? '1' : '0'); } catch (e) {} } };
const DG = { j: null, at: 0, get() { if (!this.at) { this.at = 1; fetch('data/rdx/dayguide.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { this.j = j; }).catch(() => {}); } return this.j; } };
function lpExtra(R, j, cx, d) {
  const d0 = NsbCme.day0(R.t[j]), T = (R.ctx ? R.ctx.trades : []).filter(x => R.t[x.i0] >= d0 && x.i0 <= j);
  const hm = t => new Date(t).toLocaleTimeString('en-GB', { timeZone: TZS[TZ], hour: '2-digit', minute: '2-digit' });
  let tot = 0;
  const rows = T.map(x => { const done = x.i1 !== null && x.i1 <= j, px = done ? x.p1 : R.c[j], p = (px - x.p0) * x.side; tot += p;
    return `<li><b class="${x.side > 0 ? 'u' : 'd'}">${x.side > 0 ? 'L' : 'S'}</b> ${hm(R.t[x.i0])} ${x.p0.toFixed(d)} → ${done ? hm(R.t[x.i1]) + ' ' + x.why : '<span style="color:#00E5FF">open</span>'} <b class="${p >= 0 ? 'u' : 'd'}">${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(d)}</b></li>`; }).join('');
  const today = `<div><h4>Today so far · ${T.length} context trade${T.length === 1 ? '' : 's'}</h4><ul>${rows || '<li class="no">none yet</li>'}</ul>
    ${T.length ? `<div class="v ${tot >= 0 ? 'u' : 'd'}" style="margin-top:3px">${tot >= 0 ? '+' : '−'}${Math.abs(tot).toFixed(d)} pts = ${tot >= 0 ? '+' : '−'}$${Math.abs(tot * 2).toFixed(0)} a micro</div>` : ''}</div>`;
  const G = DG.get(), C = G && G.contracts.MNQ, k15 = Math.min(91, Math.floor(cx.since / (15 * MIN))), cur = R.c[j];
  let nxt = '<div><h4>Next 15 / 30 / 60 minutes</h4><div class="no">loading…</div></div>';
  if (C && C.q15 && C.q15[k15]) {
    const w = 1.12, line = (h, n) => { const q = C.q15[k15][h]; if (!q) return ''; const m = q.all[2], a = v => (cur + (m + (v - m) * w) * cx.rr).toFixed(d);
      return `<li>${n}: 50% ${a(q.all[1])}–${a(q.all[3])} · 80% ${a(q.all[0])}–${a(q.all[4])}</li>`; };
    nxt = `<div><h4>Next 15 / 30 / 60 minutes · ranges, not direction</h4><ul>${line(1, '15m')}${line(2, '30m')}${line(4, '60m')}</ul>
      <div class="no" style="margin-top:3px">Up or down ~50/50 (tested): the side comes from the stars</div></div>`;
  }
  return today + nxt;
}
// today's plan of record (Next Day page data): the MNQ line, for the Live Plan
const ND_PLAN = { txt: null, at: 0, get() { if (Date.now() - this.at > 10 * MIN) { this.at = Date.now();
  fetch('data/rdx/nextday.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { const r = j.snapshot && j.snapshot.rec && j.snapshot.rec.MNQ, c = j.contracts && j.contracts.MNQ;
    if (r && c) { const b = c.branches[r.used] || c.branches.all, best = b.L && b.S ? (b.L.avg >= b.S.avg ? 'L' : 'S') : null;
      this.txt = `Plan for the ${j.snapshot.session} session (made ${j.snapshot.at}): opens ${r.branch}` + (best ? `; ${best === 'L' ? 'longs' : 'shorts'} paid better on days like this (${b[best].avg >= 0 ? '+' : '−'}$${Math.abs(b[best].avg).toFixed(0)}/trade)` : ''); } }).catch(() => {}); }
  return this.txt; } };

// ---- the symbol picker (any slot) ------------------------------------------------------------------------------------------------
let picking = null;
function pickerOpen(col) {
  picking = col;
  const pop = $('pickPop'), list = $('pickList'), q = $('pickQ'), sel = new Set(col.spec && col.spec.k === 'hl' ? col.spec.c : []);
  $('pickTitle').textContent = `Chart ${col.key === 'c1' ? 1 : 2}: pick a symbol`;
  $('pickCme').innerHTML = Object.keys(CME).map(s => `<button type="button" data-s="${s}"${col.spec && col.spec.k === 'cme' && col.spec.s === s ? ' aria-pressed="true"' : ''} title="${CME_NAME[s]}">${s}</button>`).join('');
  $('pickCme').onclick = e => { const s = e.target.dataset.s; if (!s) return; pop.hidden = true; col.setSpec({ k: 'cme', s }); };
  const render = () => {
    const f = q.value.trim().toUpperCase();
    const row = c => `<label class="pk"><input type="checkbox" value="${c}"${sel.has(c) ? ' checked' : ''}><span>${tk(c)}</span></label>`;
    const by = g => H.all.filter(c => groupOf(c) === g && (!f || tk(c).includes(f))).sort((a, b) => tk(a).localeCompare(tk(b)));
    list.innerHTML = [['stock', 'Stocks'], ['other', 'Indices, ETFs, commodities, FX'], ['crypto', 'Crypto']].map(([g, name]) => { const a = by(g);
      return a.length ? `<div class="pkh">${name} · ${a.length}</div><div class="pkg">${a.map(row).join('')}</div>` : ''; }).join('');
    msg();
  };
  const msg = () => { $('pickMsg').textContent = sel.size === 0 ? 'Tick one market, or several for a basket' : sel.size === 1 ? `${tk([...sel][0])} alone` : `Basket of ${sel.size} (equal weight)`; };
  list.onchange = e => { const c = e.target.value; if (e.target.checked) sel.add(c); else sel.delete(c); msg(); };
  q.oninput = render;
  $('pickPresets').innerHTML = `<button type="button" data-p="dflt">Your ${H.dflt.length}</button><button type="button" data-p="chips">Chips</button><button type="button" data-p="none">Clear</button>`;
  $('pickPresets').onclick = e => { const p = e.target.dataset.p; if (!p) return; sel.clear();
    const set = p === 'dflt' ? H.dflt : p === 'chips' ? ['xyz:NVDA', 'xyz:AMD', 'xyz:MU', 'xyz:AVGO', 'xyz:TSM', 'xyz:INTC', 'xyz:ARM', 'xyz:MRVL', 'xyz:QCOM', 'xyz:AMAT', 'xyz:LRCX', 'xyz:ASML'] : [];
    for (const c of set) if (H.all.includes(c)) sel.add(c); render(); };
  $('pickCancel').onclick = () => { pop.hidden = true; };
  $('pickGo').onclick = () => {
    if (!sel.size) { $('pickMsg').textContent = 'Tick at least one'; return; }
    pop.hidden = true; col.fmtSet = false;
    col.setSpec({ k: 'hl', c: H.all.filter(c => sel.has(c)) });
  };
  q.value = ''; render(); pop.hidden = false; q.focus();
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('pickPop').hidden) { $('pickPop').hidden = true; return; }
  if ($('board').dataset.solo) solo(null);
});
// one chart full screen (as TradingView's maximise), either slot; again (or Esc) for both
// ---- pane layout (owner 12/12/2026: "add the pane move and minimise options to the rdx page too"): order and minimised panes, the same on
// both charts, kept in this browser; RDX tab only
const PANES = [['main', 'Price', 3680], ['pa', 'MACD 2m / 1m', 757], ['pp', 'RDX PBR', 880], ['pb', 'MACD 9m / 5m / 3m', 767], ['pw', 'Waves', 764], ['pf', 'Force', 760]];
const LAY_KEY = 'nsb.rdx.panes';
const LAY = (() => { let v = null; try { v = JSON.parse(localStorage.getItem(LAY_KEY)); } catch (e) {} const ids = PANES.map(p => p[0]);
  const order = v && Array.isArray(v.order) && v.order.length === ids.length && ids.every(i => v.order.includes(i)) ? v.order : ids.slice();
  return { order, min: (v && v.min) || {} }; })();
const saveLay = () => { try { localStorage.setItem(LAY_KEY, JSON.stringify(LAY)); } catch (e) {} };
function layout() {
  const W = Object.fromEntries(PANES.map(p => [p[0], p[2]]));
  for (const k of ['c1', 'c2']) {
    const st = $(k).querySelector('.stack');
    st.style.gridTemplateRows = LAY.order.map(id => LAY.min[id] ? '22px' : `${W[id]}fr`).join(' ');
    LAY.order.forEach((id, i) => { const el = $(`${k}-${id}`); el.style.order = String(i); el.classList.toggle('mini', !!LAY.min[id]); el.classList.toggle('first', i === 0);
      const b = el.querySelector('.pctl'); if (b) { b.querySelector('[data-a="up"]').disabled = i === 0; b.querySelector('[data-a="dn"]').disabled = i === LAY.order.length - 1;
        const m = b.querySelector('[data-a="min"]'); m.textContent = LAY.min[id] ? '▢' : '–'; m.title = LAY.min[id] ? 'Restore this pane' : 'Minimise this pane'; } });
  }
  const last = [...LAY.order].reverse().find(id => !LAY.min[id]);   // the time axis under the lowest open pane (and the price pane)
  for (const c of Object.values(cols)) for (const [id, ch] of [['main', c.main], ['pa', c.pA], ['pp', c.pP], ['pb', c.pB], ['pw', c.pW], ['pf', c.pF]]) if (ch) ch.applyOptions({ timeScale: { visible: id === last || id === 'main' } });
}
function paneCtl(k) {
  for (const [id, name] of PANES) {
    const el = $(`${k}-${id}`); if (!el) continue; const d = document.createElement('div'); d.className = 'pctl';
    d.innerHTML = `<button type="button" data-a="up" title="Move ${name} up">▲</button><button type="button" data-a="dn" title="Move ${name} down">▼</button><button type="button" data-a="min" title="Minimise this pane">–</button>`;
    d.addEventListener('pointerdown', e => e.stopPropagation(), true);
    d.addEventListener('click', e => { const a = e.target.dataset.a; if (!a) return; e.stopPropagation(); const i = LAY.order.indexOf(id);
      if (a === 'up' && i > 0) [LAY.order[i - 1], LAY.order[i]] = [LAY.order[i], LAY.order[i - 1]];
      else if (a === 'dn' && i < LAY.order.length - 1) [LAY.order[i + 1], LAY.order[i]] = [LAY.order[i], LAY.order[i + 1]];
      else if (a === 'min') LAY.min[id] = !LAY.min[id];
      saveLay(); layout(); for (const c of Object.values(cols)) if (c.level) c.level(); });
    el.appendChild(d);
  }
}
function solo(key) {
  const b = $('board');
  if (!key || b.dataset.solo === key) delete b.dataset.solo; else b.dataset.solo = key;
  for (const k of ['c1', 'c2']) { const btn = $(`${k}-max`); const on = b.dataset.solo === k; btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? '⤡' : '⤢';
    btn.title = on ? 'Back to both charts (Esc)' : 'This chart alone, full width'; }
  try { localStorage.setItem('nsb.rdx.solo', b.dataset.solo || ''); } catch (e) {}
  const other = cols[b.dataset.solo === 'c1' ? 'c2' : 'c1'];
  if (!b.dataset.solo) for (const c of Object.values(cols)) if (c.R) c.full = true;
  void other;
}

// ---- screenshots: one chart, or both side by side (the top bar's button); saved as a PNG ----------------------------------------
function savePng(cv, name) { const a = document.createElement('a'); a.download = name; a.href = cv.toDataURL('image/jpeg', 0.92); /* JPEG (owner 05/12/2026: "jpegs for images") */ document.body.appendChild(a); a.click(); a.remove(); }
const stamp = () => { const z = zp(Date.now()); return `${z.y}${two(z.mo + 1)}${two(z.d)}_${z.hh}${z.mm}${TZ}`; };
function shotBoth() {
  const shown = Object.values(cols).filter(c => getComputedStyle($(c.key)).display !== 'none'), cvs = shown.map(c => c.shot());
  const cv = document.createElement('canvas'); cv.width = cvs.reduce((a, x) => a + x.width, 0) + (cvs.length - 1) * 2; cv.height = Math.max(...cvs.map(x => x.height));
  const g = cv.getContext('2d'); g.fillStyle = '#283240'; g.fillRect(0, 0, cv.width, cv.height);
  let x = 0; for (const c of cvs) { g.drawImage(c, x, 0); x += c.width + 2; }
  savePng(cv, `RDX_${shown.map(c => $(`${c.key}-symname`).textContent.replace(/[^A-Za-z0-9]+/g, '')).join('_')}_${stamp()}.jpg`);
}

// ---- start --------------------------------------------------------------------------------------------------------------------
async function start() {
  NsbDraw.setup({ key: 'nsb.rdx.draw', extra: true, when: ms => { const z = zp(ms); return `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm}`; } });
  cols.c1 = new Column('c1'); cols.c2 = new Column('c2');
  $('shotAll').addEventListener('click', shotBoth);
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('[data-fl]'); if (!b) return; e.stopPropagation(); flipToggle(b.dataset.fl); }, { capture: true });

  // the divider (owner 05/12/2026: "a proper chart separater and also the ability to increase the size of one chart and ... back to
  // 50/50"): drag between 15% and 85%, double-click or 50/50 to split evenly; kept in this browser
  const board = $('board'), split = $('split');
  const setW = p => { p = Math.max(15, Math.min(85, p)); board.style.setProperty('--w1', `${p}fr`); board.style.setProperty('--w2', `${100 - p}fr`);
    try { localStorage.setItem('nsb.rdx.split', String(p)); } catch (e) {} };
  { let p = 50; try { p = +localStorage.getItem('nsb.rdx.split') || 50; } catch (e) {} setW(p); }
  split.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault(); try { split.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } split.classList.add('drag'); document.body.classList.add('splitting');
    const r = board.getBoundingClientRect();
    const mv = ev => setW((ev.clientX - r.left) / r.width * 100);
    const up = () => { split.removeEventListener('pointermove', mv); split.classList.remove('drag'); document.body.classList.remove('splitting'); };
    split.addEventListener('pointermove', mv); split.addEventListener('pointerup', up, { once: true }); split.addEventListener('pointercancel', up, { once: true });
  });
  split.addEventListener('dblclick', () => setW(50));
  $('split50').addEventListener('click', e => { e.stopPropagation(); setW(50); });
  const tzSeg = $('tzSeg'), tzPaint = () => { for (const b of tzSeg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tz === TZ)); };
  tzSeg.addEventListener('click', e => { const z = e.target.dataset.tz; if (!z || z === TZ) return; TZ = z; try { localStorage.setItem('nsb.rdx.tz', z); } catch (x) {}
    tzPaint(); for (const c of Object.values(cols)) for (const ch of [c.main, ...c.panes]) { const o = chartOpts(true, true); ch.applyOptions({ timeScale: { tickMarkFormatter: o.timeScale.tickMarkFormatter }, localization: o.localization }); } });
  tzPaint();
  const bell = $('chimeBtn'), bellPaint = () => { bell.setAttribute('aria-pressed', String(CHIME.on)); bell.textContent = CHIME.on ? '🔔' : '🔕';
    bell.title = CHIME.on ? 'Chime on: a soft note when a signal blink holds, a chime on a star - click to mute' : 'Chime off - click to hear a soft note on a held blink and a chime on a star'; };
  bell.addEventListener('click', () => { CHIME.on = !CHIME.on; try { localStorage.setItem('nsb.rdx.chime', CHIME.on ? '1' : '0'); } catch (e) {} bellPaint(); if (CHIME.on) chime('star'); });
  bellPaint();
  const vol = $('chimeVol'); vol.value = String(CHIME.vol);
  vol.addEventListener('input', () => { CHIME.vol = +vol.value; try { localStorage.setItem('nsb.rdx.chimevol', vol.value); } catch (e) {} vol.title = `Chime volume ${vol.value}%`; });
  vol.addEventListener('change', () => { if (!CHIME.on) { CHIME.on = true; try { localStorage.setItem('nsb.rdx.chime', '1'); } catch (e) {} bellPaint(); } chime('star'); });   // let go: hear it
  vol.title = `Chime volume ${CHIME.vol}%`;
  // a live 24-hour clock and the date beside the switch (owner 05/12/2026: "put an actual 24hr clock along with the clock switches",
  // "and date"): the chosen zone large, the other one small
  const fmtOf = tz => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: tz });
  const fET = fmtOf('America/New_York'), fIST = fmtOf('Asia/Kolkata');
  const part = (f, d) => { const o = {}; for (const p of f.formatToParts(d)) o[p.type] = p.value; return { date: `${o.weekday} ${o.day} ${o.month}`, time: `${o.hour}:${o.minute}:${o.second}` }; };
  const tick = () => { const d = new Date(), et = part(fET, d), ist = part(fIST, d), m = TZ === 'IST' ? ist : et, o = TZ === 'IST' ? et : ist, on = TZ === 'IST' ? 'ET' : 'IST';
    $('clock').innerHTML = `<span class="cd">${m.date}</span><b class="num">${m.time}</b><small>${TZ}</small><span class="co num">${o.date === m.date ? '' : o.date + ' '}${o.time} ${on}</span>`; };
  tick(); setInterval(tick, 1000);
  tzSeg.addEventListener('click', tick);
  for (const k of ['c1', 'c2']) {
    $(`${k}-sym`).addEventListener('click', () => pickerOpen(cols[k]));
    $(`${k}-max`).addEventListener('click', () => solo(k));
    if ($(`${k}-bt`)) { let m = 'Time'; try { m = localStorage.getItem(`nsb.rdx.bars.${k}`) || 'Time'; } catch (e) {} cols[k].bmode = ['Time', 'Range', 'Renko', 'Tick'].includes(m) ? m : 'Time';
      for (const b of $(`${k}-bt`).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.b === cols[k].bmode));
      $(`${k}-bt`).addEventListener('click', e => { const m2 = e.target.dataset.b; if (m2 && m2 !== cols[k].bmode) cols[k].setBars(m2); });
      $(`${k}-bsv`).addEventListener('change', e => { const v = +e.target.value, c = cols[k]; if (!(v > 0)) { c.sizeBox(); return; } BCFG[c.sizeKey(c.bmode).p] = v; saveB();
        for (const o of Object.values(cols)) { o.full = true; o._db = null; o.sizeBox(); if (o.spec) o.tick(); } }); }
    $(`${k}-rec`).addEventListener('click', e => { if (window.NsbRec) NsbRec.toggleFor($(k), e.currentTarget); });   // record this chart (owner 05/12/2026)
    $(`${k}-shot`).addEventListener('click', () => savePng(cols[k].shot(), `RDX_${$(`${k}-symname`).textContent.replace(/[^A-Za-z0-9]+/g, '')}_${stamp()}.jpg`));
    $(`${k}-head`).addEventListener('dblclick', e => { if (!e.target.closest('button')) solo(k); });
  }
  NsbLive.start('VPS live stream (CME)', () => [...new Set(Object.values(cols).filter(c => c.spec && c.spec.k === 'cme').map(c => c.spec.s))], () => ({ want: Object.keys(CME) }));
  NsbStatus.add('Hyperliquid', () => {
    if (!Object.values(cols).some(c => c.spec && c.spec.k === 'hl')) return { state: 'live', last: Date.now() };
    const open = H.ws && H.ws.readyState === WebSocket.OPEN;
    return { state: open ? (Date.now() - H.wsLast < 2 * MIN ? 'live' : 'quiet') : 'reconnecting', last: H.wsLast, price: H.wsLast };
  });
  await Promise.all([hlUniverse(), futIndex(), NsbLive.ready(2500)]);
  const saved = k => { try { const s = JSON.parse(localStorage.getItem(SLOT_KEY(k))); if (s && (s.k === 'cme' && CME[s.s] || s.k === 'hl' && Array.isArray(s.c) && s.c.length)) return s; } catch (e) {} return null; };
  const s1 = LPM ? { k: 'cme', s: 'MNQ' } : saved('c1') || { k: 'cme', s: 'MNQ' }, s2 = LPM ? { k: 'cme', s: 'MNQ' } : saved('c2') || { k: 'hl', c: H.dflt.length ? H.dflt : ['xyz:NVDA'] };
  NsbLive.on((kind, s) => { for (const c of Object.values(cols)) if (c.spec && c.spec.k === 'cme' && (!s || c.spec.s === s)) c.tick(); });
  let sv = ''; try { sv = localStorage.getItem('nsb.rdx.solo') || ''; } catch (e) {}
  if (LPM) $('board').dataset.solo = 'c1'; else if (sv) solo(sv);
  if (hasForce()) { paneCtl('c1'); paneCtl('c2'); layout(); }   // the RDX tab only (not the Live Plan page)
  await Promise.all([cols.c1.setSpec(s1, false), cols.c2.setSpec(s2, false)]);
  ensureForce();
  $('loading').hidden = true;
  setTimeout(() => { const a = cols.c1, r = a.R && a.main.timeScale().getVisibleLogicalRange(); if (r) cols.c2.follow(a, r); }, 600);   // both on chart 1's times once laid out
  setInterval(async () => {   // newly saved futures days (every 10 minutes): a CME slot reloads when the list grew
    const before = F.days.join(); await futIndex();
    if (F.days.join() !== before) for (const c of Object.values(cols)) if (c.spec && c.spec.k === 'cme') c.setSpec(c.spec, false);
  }, 10 * MIN);
  setInterval(() => { for (const c of Object.values(cols)) if (c.spec) c.tick(); }, 15000);   // a quiet market: its forming minute closes anyway
}
window.addEventListener('DOMContentLoaded', () => { start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.NsbRdx = { compute, cols, H, F };
})();
