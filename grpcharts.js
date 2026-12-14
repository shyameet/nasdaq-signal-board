/* Indra Quant Signal Board: Group charts (owner 12/12/2026: "a split screen page where i need the leaders chart with indicators which are
   there on my current tv chart that is open minus the trend trades range candle / instead replace it with a 1/2m macd mtf indicator / rest
   of the indicators and their settings and their plot colors should remain identical"; "the other split screen should have the neutrals
   with the same config of the charts and i should be able to toggle between leaders neutrals and laggards on each chart"; "keep the
   option for me to select other time settings or ema / wave settings which are currently disabled as well").

   Each chart = one group of the Groups page (the nightly review's supporters / neutrals / laggards by 10-night sync with MNQ), drawn as
   an equal-weight composite of the members' Hyperliquid perps from 100. His TradingView layout "NQ RDX Confluence" (ANnG50zi, MNQ 1m),
   read 12/12/2026 (each script = the lab's Strategies/ copy byte for byte):
     price   RDX Magic MA v18: 5m EMA 8 / 21 (width 4) coloured by direction vs EMA 601; Mid = mean EMA 50 of 30/15/11/9m (Max and
             Entry lines off); Globex open line (yellow, width 2); plus the MACD MTF's Set 1 tint (82%) and ribbons, PBR Early's band
     pane 1  (TrendTrades' place) RDX MACD MTF Cross: MACD 12/26 on 2m and 1m, width 4, coloured by the zero cross
     pane 2  RDX MTF EMA Waves v29: 5m 8/47 + 21/47, 11m 8/47 + 21/47, 5m 8/21 + 21/47, in ticks (a basket: basis points)
     pane 3  RDX MACD MTF Cross v13: 5m and 7m with their signal lines; PBR marks (L / S / R / W) and the 1m wave
     pane 4  RDX PBR Early v3: Early preset, lines coloured by their stack, tint = his long / short look (7m wave, 5m EMA, 5m + 7m MACD)
   Not carried: the MACD script's v8 3m / 1m entries and result boxes, PBR Early's trades (a basket has no contract).
   Every higher-timeframe value is live; states change only at a candle's close (board rule 02/12/2026). */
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
// ---- his settings (NQ RDX Confluence ANnG50zi, MNQ chart, read 12/12/2026) - every one editable in Settings, kept in this browser ----
const DEF = {
  zero: { color: '#FFFFFF', w: 2 },
  // range / Renko candles on the price pane only (owner 12/12/2026), built from the 1-minute candles: MNQ / XYZ100 in ticks of 0.25, a group in bp
  bars: { mnqTicks: 30, xyzTicks: 30, tick: 0.25, bp: 10, renkoSame: false, renkoTicks: 30, renkoBp: 10, renkoXyz: 30,
    tkMNQ: 2500, tkXYZ: 30, tkGrp: 250 },   // tick bars (owner 12/12/2026: "we can also have tick charts right..ticks can remain custom too"): trades per bar; MNQ = contracts (no trade count in its minutes)   // every 0 line, every pane (owner 12/12/2026: "all 0 lines should have the same white color with 2 weight")
  magic: { tf: 5, l1: 8, l2: 21, l5: 601, w: 4, len: 8,   // len 8 (owner 12/12/2026: "it should be 8 ema on the max for magic mas and not 50")
    up: '#4CAF50', upRev: '#FFEB3B', down: '#FF5252', downRev: '#FFEB3B', flat: '#787B86',
    max: [1440, 240, 120, 60], mid: [30, 15, 11, 9], entry: [7, 5, 4], show1: true, show2: true, showMax: false, showMid: true, showEntry: false, aw: 4,
    stk: { bull: '#089981', bear: '#F23645', shallow: '#FFEB3B', deep: '#FF9800', flat: '#787B86' },
    gxOn: true, gxColor: '#FFEB3B', gxW: 2, pcOn: true, pcColor: '#FFFFFF', pcW: 1 },   // + the prior CME session's close (owner 12/12/2026)
  // pane 1 (in TrendTrades' place, owner 12/12/2026): the RDX MACD MTF Cross on 2m and 1m, as his old Bw3e3G instance
  macdA: { w: 4, sig: false, lines: [{ on: true, tf: 2, up: '#4caf50', dn: '#673ab7' }, { on: true, tf: 1, up: '#b8b8b8', dn: '#f57c00' },
    { on: false, tf: 3, up: '#00bcd4', dn: '#f57f17' }, { on: false, tf: 5, up: '#ffffff', dn: '#ab47bc' }] },
  // pane 3: RDX MACD MTF Cross v13 (gBlU1F): his 3m / 15m / 30m / 1h slots set to 5m / 7m / 15m (off) / 30m (off)
  macdB: { w: 4, sig: false, sigW: 4,   // no signal lines (owner 12/12/2026)
    lines: [{ on: true, tf: 5, up: '#089981', dn: '#f23645' }, { on: true, tf: 7, up: '#2962ff', dn: '#ffeb3b' },
      { on: false, tf: 15, up: '#ffffff', dn: '#ab47bc' }, { on: false, tf: 30, up: '#00bcd4', dn: '#f57f17' }],
    states: false, s1: { a: [10], ref: 15 }, s2: { a: [3, 5, 7], ref: 9 }, bgFrom: 'Set 1', bgTransp: 82, ribbons: true,   // off: no shading / ribbons on the price pane (owner 12/12/2026)
    tier: { 3: '#00e676', 2: '#a5d6a7', 1: '#81d4fa', '-1': '#ffcc80', '-2': '#ef9a9a', '-3': '#ff1744' },
    pbr: true, pbrWave: true, pbrLr: 27, pbrE1: 27, pbrE2: 34, pbrTfA: 3, pbrTfB: 9, qWU: '#26C6DA', qWD: '#FF8F00',
    qCL: '#3FBF7F', qCS: '#E8604C', qCW: '#F5A623' },
  // pane 2: RDX MTF EMA Waves v29 (vl3sbB): three timeframes, each up to three EMA pairs (A / B / C), in ticks (a basket: basis points)
  waves: { tfs: [5, 11, 5, 9], widths: [4, 4, 4], zeroW: 3, xDots: false, xWaves: false,   // + the 9m row and the cross marks (owner 12/12/2026)
    pairs: [
      [{ on: false, f: 8, s: 21, up: '#4caf50', dn: '#801922' }, { on: true, f: 8, s: 47, up: '#4caf50', dn: '#801922' }, { on: true, f: 21, s: 47, up: '#2962ff', dn: '#9c27b0' }],
      [{ on: false, f: 8, s: 21, up: '#4caf50', dn: '#801922' }, { on: true, f: 8, s: 47, up: '#b8b8b8', dn: '#e65100' }, { on: true, f: 21, s: 47, up: '#5b9cf6', dn: '#ffeb3b' }],
      [{ on: true, f: 8, s: 21, up: '#4caf50', dn: '#801922' }, { on: false, f: 8, s: 47, up: '#115E59', dn: '#991B1B' }, { on: true, f: 21, s: 47, up: '#00bcd4', dn: '#ff9800', step: true }],
      [{ on: false, f: 8, s: 21, up: '#a3e635', dn: '#c084fc' }, { on: true, f: 8, s: 47, up: '#22c55e', dn: '#fb7185' }, { on: true, f: 21, s: 47, up: '#4caf50', dn: '#673ab7' }]],
    zeroOn: false, zUp: '#089981', zDn: '#f23645' },
  // pane 4: RDX PBR Early v3 (hBU7K3), his inputs
  pbr: { preset: 'Early', cTfs: [30, 9, 1], cLr: false, cLn: 27, cE1: 13, cE2: 13, conf: 3, fan: 10,
    tint: false, band: false, marks: false, offMarks: false, cU: '#3FBF7F', cD: '#E8604C',   // PBR pane tint off (owner 12/12/2026: "remove the tints in the pbr pane")
      // no band / arrows on the price pane (owner 12/12/2026)
    tW: 7, tE: 5, tMa: 5, tMb: 7, mZero: 'True zero', mSg: 9,
    u: ['#089981', '#2962FF', '#FFFFFF'], d: ['#F23645', '#FFEB3B', '#AB47BC'], ns: '#787B86', nc: '#00E5FF', go: '#FF9100', goOn: false, showA: [true, true, true], showNc: true,
    // % change lines of MNQ / the groups / XYZ100 on this chart's minutes (owner 12/12/2026: "on the pbr..just the %change line for mnq / leads
    // neuts..and colors based on 0 cross"): each its own pair, the member by its side of 0
    pc: { S: true, N: true, L: false, MNQ: true, XYZ: false }, pcW: 2,
    // more PBR averages (owner 12/12/2026: "i also want other timeframes on the PBR too"): the same EMA 13 / 13 on price, each its own pair, coloured by its side of 0
    extra: [{ on: false, tf: 2, up: '#a3e635', dn: '#c084fc' }, { on: false, tf: 7, up: '#22c55e', dn: '#fb7185' }, { on: false, tf: 9, up: '#90caf9', dn: '#ffab91' }, { on: false, tf: 15, up: '#C6FF00', dn: '#FF4081' }], w: 4, ncW: 2, goW: 4 },   // no Globex line on the PBR pane (owner 12/12/2026)
  // pane 5: the Force Index (owner 12/12/2026): the group's members' MACD sides, -100 all bear .. +100 all bull
  // (12/12/2026: "plot the force index for leads neuts and mnq / xyz in a single pane / i should be able to select and deselect which ones
  // i want to show in the pane / just one line for each group"): every line = the mean sign of its MACDs x 100; a group = its members' mean
  // no thresholds: the 0 line only; each line its own colour PAIR, the member shown by its side of 0 (owner 12/12/2026)
  clean1: false, clean2: false, clean3: false, clean4: false, clean5: false, clean6: false, clean7: false,
  // the MNQ trend + entries (owner 12/12/2026): "if both pbr and force and their 3 groups are above 0 - then its a long bias / trade is the
  // 1m macd 0 cross / mirror for short ... mark these trend price pane tints and the 1m macd entries and a stop of 50pts and tp of 15pts on
  // 1 mini". On the MNQ chart only; states and entries at candle closes; flat 15:35 ET, no entries 15:30-18:00 ET
  bias: { tint: true,   // the price tint when all six lines are on one side (owner 12/12/2026: "tint the price pane when all 6 lines across pbr and force are fully flipped on one side"), on every chart
    full: true,   // owner 12/12/2026: "isolate full flips rather than one or two lines flipping and syncing" - a new trend only when
    // all six lines sync on the OPPOSITE side to the last sync (every line has crossed 0); a re-sync the same way is the same trend
    plan: 'B',   // B (owner 12/12/2026): "when both force and pbr become in sync and then one enters into a trade using 2 micros - tp of
    // 200 and sl of 600" = in at the close of the minute the tint starts, 2 MNQ, +$200 / -$600 on the position (50 / 150 pts)
    bQty: 6, bPv: 2, bFee: 1.90, bTp: 360, bSl: 1200,   // owner 12/12/2026: "change charts to 6 micros" (30 / 100 pts = $360 / $1,200);   // owner 12/12/2026: "make it 4 micros and points target of 30 pts and sl of 100 pts" ($240 / $800)
    split: false, sQ1: 4, sTp1: 25, sQ2: 2, sTp2: 100, sSl: 60,   // owner 12/12/2026: "add the split bracket option": 4 MNQ at +25, 2 at +100, one 60-pt stop (points)
    winFrom: 18, winTo: 24,   // owner 12/12/2026: "have the flip on the mnq charts from 1800 to 2400 only" - entries only from winFrom to winTo ET (hours; 0 / 24 = all day)
    per: 2, on: true, marks: true,   // per: only the first N trades of each new trend (owner 12/12/2026: "only focus on the first two trades"; 0 = every one)
    up: '#089981', dn: '#f23645', alpha: 0.13, tp: 15, sl: 50, pv: 20, fee: 5, slip: 1 },
  force: { on: true, tfs: [1, 5, 7, 9], look: 15, w: 3, w3: false,   // width 3 (owner 12/12/2026: "increase the weight of the force line by 1")
    show: { S: true, N: true, L: false, MNQ: true, XYZ: true },
    up: { S: '#089981', N: '#2962ff', L: '#b0bec5', MNQ: '#ffffff', XYZ: '#00bcd4' }, dn: { S: '#f23645', N: '#ffeb3b', L: '#ff9800', MNQ: '#ab47bc', XYZ: '#f57f17' } },
};
const CFG_KEY = 'nsb.grp.cfg.v3';   // v2 (12/12/2026): the new defaults apply to everyone
const clone = o => JSON.parse(JSON.stringify(o));
function merge(base, over) {   // a saved setting replaces its default; keys the page no longer has are dropped
  if (Array.isArray(base) && base.every(x => typeof x !== 'object')) return Array.isArray(over) && over.length && over.every(x => typeof x === typeof base[0]) ? over.slice() : base.slice();   // a list of timeframes: yours as typed
  if (Array.isArray(base)) return Array.isArray(over) ? base.map((b, i) => i < over.length ? merge(b, over[i]) : b).concat(over.slice(base.length).filter(x => typeof x === typeof base[0])) : base;
  if (base && typeof base === 'object') { const o = {}; for (const k of Object.keys(base)) o[k] = over && k in over ? merge(base[k], over[k]) : clone(base[k]); return o; }
  return over === undefined || typeof over !== typeof base ? base : over;
}
let CFG = (() => { try { return merge(DEF, JSON.parse(localStorage.getItem(CFG_KEY)) || {}); } catch (e) { return clone(DEF); } })();
const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } catch (e) {} };
// once (owner 12/12/2026: "remove all shadings and signals on the price pane...we will need to find better confluence based shades / tints
// later"): a page saved before then drops them too
// once (12/12/2026): the PBR pane shows just the % change lines
if (!CFG.clean2) { CFG.pbr.showA = [false, false, false]; CFG.pbr.showNc = false; CFG.pbr.extra.forEach(x => { x.on = false; }); CFG.clean2 = true; saveCfg(); }
if (!CFG.clean4) { Object.assign(CFG.bias, { bQty: 4, bTp: 240, bSl: 800 }); CFG.clean4 = true; saveCfg(); }
if (!CFG.clean6) { CFG.pbr.tint = false; CFG.bias.tint = true; CFG.clean6 = true; saveCfg(); }
if (!CFG.clean7) { Object.assign(CFG.bias, { bQty: 6, bTp: 360, bSl: 1200 }); CFG.clean7 = true; saveCfg(); }
if (!CFG.clean5) { Object.assign(CFG.bias, { winFrom: 18, winTo: 24 }); CFG.clean5 = true; saveCfg(); }
function biasWin(em) { const a = +CFG.bias.winFrom * 60, b = +CFG.bias.winTo * 60; if (!(b > a)) return true; return em >= a && em < b; }
if (!CFG.clean3) { CFG.bias.plan = 'B'; CFG.bias.full = true; CFG.bias.tint = false; CFG.bias.on = true; CFG.bias.marks = true; CFG.clean3 = true; saveCfg(); }
if (!CFG.clean1) { CFG.macdB.states = false; CFG.pbr.band = false; CFG.pbr.marks = false; CFG.pbr.offMarks = false; CFG.clean1 = true; saveCfg(); }
if (!CFG.force.w3) { if (CFG.force.w === 2) CFG.force.w = 3; CFG.force.w3 = true; saveCfg(); }   // a page saved at the old width 2 moves to 3 once
const tfName = m => m >= 1440 ? `${m / 1440}D` : m >= 60 ? `${m / 60}h` : `${m}m`;
const MACD_ZERO = '#787b86';
const fade = (hex, a) => { const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };

// MACD 12/26 and a signal of any length, live (the last closed bar's EMAs stepped with this minute's close)
function macdSig(t, c, tf, sl) {
  const { k, cl } = barCloses(t, c, tf), f = ema(cl, 12), s = ema(cl, 26), mb = new Float64Array(cl.length);
  for (let b = 0; b < cl.length; b++) mb[b] = f[b] - s[b];
  const g = ema(mb, sl), a = 2 / (sl + 1), m = new Float64Array(t.length), sg = new Float64Array(t.length);
  for (let i = 0; i < t.length; i++) {
    const b = k[i]; if (b === 0) { m[i] = sg[i] = NaN; continue; }
    const x = (2 / 13 * c[i] + 11 / 13 * f[b - 1]) - (2 / 27 * c[i] + 25 / 27 * s[b - 1]);
    m[i] = x; sg[i] = isNaN(g[b - 1]) ? NaN : a * x + (1 - a) * g[b - 1];
  }
  return { m, sg };
}
// an average of the PBR family on tf bars of PRICE (no daily reset), live: EMA(e1) then EMA(e2), optionally over LinReg(ln)
function priceAvg(t, c, tf, lr, ln, e1, e2) {
  const { k, cl } = barCloses(t, c, tf), x = lr ? lrArr(cl, ln) : cl, a1 = ema(x, e1), a2 = ema(a1, e2), n = t.length;
  const v = new Float64Array(n), p = new Float64Array(n), k1 = 2 / (e1 + 1), k2 = 2 / (e2 + 1), win = lr ? new Float64Array(ln) : null;
  for (let i = 0; i < n; i++) {
    const b = k[i]; if (b === 0) { v[i] = p[i] = NaN; continue; }
    let xl = c[i];
    if (lr) { if (b < ln - 1) { v[i] = p[i] = NaN; continue; } for (let q = 0; q < ln - 1; q++) win[q] = cl[b - ln + 1 + q]; win[ln - 1] = c[i]; xl = lrEnd(win, ln - 1, ln); }
    const v1 = k1 * xl + (1 - k1) * a1[b - 1]; v[i] = k2 * v1 + (1 - k2) * a2[b - 1]; p[i] = a2[b - 1];
  }
  return { v, p };
}

// ---- every indicator of his chart on one series ------------------------------------------------------------------------------
// S: { t, o, h, l, c, n1 (first index of the 1-minute part), tick (the waves' unit: a basket's level / 10000 = basis points) }
function compute(S) {
  const { t, c } = S, n = t.length, n1 = S.n1, N = n - n1, cut = a => a.subarray(n1), M = CFG.magic;
  const R = { N, t: cut(t), o: cut(S.o), h: cut(S.h), l: cut(S.l), c: cut(c) };
  const tickAt = i => typeof S.tick === 'function' ? S.tick(i) : S.tick;
  // RDX Magic MA v18: 5m EMA 8 / 21 coloured by direction against EMA 601; Mid / Max / Entry = the average EMA(len) of their timeframes
  const e1 = emaLive(t, c, M.tf, M.l1), e2 = emaLive(t, c, M.tf, M.l2), e5 = emaLive(t, c, M.tf, M.l5);
  const colOf = (e, i) => { const d = e.v[i] > e.p[i] ? 1 : e.v[i] < e.p[i] ? -1 : 0, a = e1.v[i], f = e5.v[i];
    return d > 0 && a > f ? M.up : d < 0 && a > f ? M.upRev : d < 0 && a < f ? M.down : d > 0 && a < f ? M.downRev : M.flat; };
  const eL = {}; for (const tf of [...M.max, ...M.mid, ...M.entry]) if (!eL[tf]) eL[tf] = emaLive(t, c, tf, M.len).v;
  const mean = (tfs, i) => tfs.reduce((s, tf) => s + eL[tf][i], 0) / tfs.length;
  R.ma1 = new Float64Array(N); R.ma2 = new Float64Array(N); R.mx = new Float64Array(N); R.mid = new Float64Array(N); R.en = new Float64Array(N);
  R.ma1c = []; R.ma2c = []; R.agc = [];
  for (let j = 0; j < N; j++) {
    const i = j + n1, X = mean(M.max, i), Md = mean(M.mid, i), E = mean(M.entry, i), side = Md > X ? 1 : Md < X ? -1 : 0;
    R.ma1[j] = e1.v[i]; R.ma2[j] = e2.v[i]; R.ma1c[j] = colOf(e1, i); R.ma2c[j] = colOf(e2, i);
    R.mx[j] = X; R.mid[j] = Md; R.en[j] = E;
    R.agc[j] = side === 1 ? (E > Md ? M.stk.bull : E > X ? M.stk.shallow : M.stk.deep) : side === -1 ? (E < Md ? M.stk.bear : E < X ? M.stk.shallow : M.stk.deep) : M.stk.flat;
  }
  // each CME day's Globex open (18:00 ET): the open of its first minute, for days that start inside the loaded minutes
  R.gx = new Float64Array(N).fill(NaN); R.go = new Float64Array(N).fill(NaN);
  for (let j = 0, k0 = 0, g0 = -1; j < N; j++) {
    if (j === 0 || NsbCme.dayNo(R.t[j]) !== NsbCme.dayNo(R.t[j - 1])) { k0 = R.t[j] - NsbCme.day0(R.t[j]) < 5 * MIN ? j : -1; g0 = j; }
    if (k0 >= 0) R.gx[j] = R.o[k0];
    R.go[j] = R.o[g0];   // the day's first open on screen (PBR Early's Globex open: its first bar of the day)
  }
  // MACDs: pane 1 (2m / 1m) and pane 3 (his 5m / 7m slots) with their signal 9; the trend states Set 1 / Set 2 (reference signals)
  const mac = {}, need = new Set([1, ...CFG.macdA.lines.map(x => x.tf), ...CFG.macdB.lines.map(x => x.tf), ...CFG.macdB.s1.a, CFG.macdB.s1.ref, ...CFG.macdB.s2.a, CFG.macdB.s2.ref]);
  for (const tf of need) mac[tf] = macdLive(t, c, tf);
  R.macd = {}; R.sig = {}; for (const tf in mac) { R.macd[tf] = cut(mac[tf].m); R.sig[tf] = cut(mac[tf].sg); }
  const tier = (as, ref, i) => {
    const ms = as.map(tf => mac[tf].m[i]), m = mac[ref].m[i], s = mac[ref].sg[i];
    if (![...ms, m, s].every(ok)) return 0;
    const all = [...ms, m], up = all.every(x => x > s), dn = all.every(x => x < s), pos = all.every(x => x > 0), neg = all.every(x => x < 0);
    return up ? (pos && s > 0 ? 3 : pos && s < 0 ? 2 : 1) : dn ? (neg && s < 0 ? -3 : neg && s > 0 ? -2 : -1) : 0;
  };
  R.set1 = new Int8Array(N); R.set2 = new Int8Array(N);
  for (let j = 0; j < N; j++) { R.set1[j] = tier(CFG.macdB.s1.a, CFG.macdB.s1.ref, j + n1); R.set2[j] = tier(CFG.macdB.s2.a, CFG.macdB.s2.ref, j + n1); }
  // waves: EMA f - EMA s on each timeframe, in ticks (a basket: basis points)
  R.wave = CFG.waves.pairs.map((ps, k) => ps.map(p => {
    if (!p.on) return null; const a = emaLive(t, c, CFG.waves.tfs[k], p.f).v, b = emaLive(t, c, CFG.waves.tfs[k], p.s).v, o = new Float64Array(N);
    for (let j = 0; j < N; j++) { const i = j + n1; o[j] = (a[i] - b[i]) / tickAt(i); } return o; }));
  // MACD MTF v13's PBR marks in pane 3: the RDX PBR v7 trend recomputed (net change average on the chart + TF A + TF B, daily reset)
  const tt = R.t, cc = R.c, day = Int32Array.from(tt, x => NsbCme.dayNo(x)), B = CFG.macdB;
  const nc = new Float64Array(N); let ref = cc[0];
  for (let j = 0; j < N; j++) { if (j && day[j] !== day[j - 1]) ref = cc[j - 1]; nc[j] = (cc[j] / ref - 1) * 100; }
  R.ncReset = nc;
  if (B.pbr) {
    const avg = ema(ema(lrArr(nc, B.pbrLr), B.pbrE1), B.pbrE2), k1 = 2 / (B.pbrE1 + 1), k2 = 2 / (B.pbrE2 + 1), slot = {};
    for (const tf of [B.pbrTfA, B.pbrTfB]) {
      if (tf <= 1 || slot[tf]) continue;
      const k = codes(tt, tf), nb = N ? k[N - 1] + 1 : 0, cl = new Float64Array(nb), d0 = new Int32Array(nb), rb = new Float64Array(nb);
      for (let j = 0; j < N; j++) { cl[k[j]] = cc[j]; if (j === 0 || k[j] !== k[j - 1]) d0[k[j]] = day[j]; }
      const nbv = new Float64Array(nb); let r = cl[0];
      for (let b = 0; b < nb; b++) { if (b && d0[b] !== d0[b - 1]) r = cl[b - 1]; rb[b] = r; nbv[b] = (cl[b] / r - 1) * 100; }
      const L = B.pbrLr, a1 = ema(lrArr(nbv, L), B.pbrE1), a2 = ema(a1, B.pbrE2), v = new Float64Array(N), p = new Float64Array(N), win = new Float64Array(L);
      for (let j = 0; j < N; j++) {
        const b = k[j]; p[j] = b > 0 ? a2[b - 1] : NaN;
        if (b < L) { v[j] = NaN; continue; }
        for (let q = 0; q < L - 1; q++) win[q] = nbv[b - L + 1 + q];
        win[L - 1] = (cc[j] / rb[b] - 1) * 100;
        const a1L = k1 * lrEnd(win, L - 1, L) + (1 - k1) * a1[b - 1]; v[j] = k2 * a1L + (1 - k2) * a2[b - 1];
      }
      slot[tf] = { v, p };
    }
    const qM = ema(cc, 12).map((x, j, a) => x), qe26 = ema(cc, 26), qe21 = ema(cc, 21), qe47 = ema(cc, 47);
    R.qM = new Float64Array(N); R.qW = new Float64Array(N); R.qMk = [];
    let qTr = 0, wkU0 = false, wkD0 = false, bu0 = false, bd0 = false;
    const sl = Object.values(slot);
    for (let j = 0; j < N; j++) {
      const m = qM[j] - qe26[j], w = qe21[j] - qe47[j]; R.qM[j] = m; R.qW[j] = w;
      const avUp = j > 0 && avg[j] > avg[j - 1];
      let rise = avUp ? 1 : 0, fall = avUp ? 0 : 1;
      for (const s of sl) { if (ok(s.v[j])) { const pp = ok(s.p[j]) ? s.p[j] : s.v[j]; if (s.v[j] >= pp) rise++; else fall++; } }
      const qN = 1 + sl.length, up = avUp && rise === qN, dn = !avUp && fall === qN;
      const rvU = up && qTr === -1, rvD = dn && qTr === 1, wkU = qTr === 1 && !dn && fall >= 2, wkD = qTr === -1 && !up && rise >= 2;
      if (up) qTr = 1; if (dn) qTr = -1;
      const bu = m > 0 && w > 0, bd = m < 0 && w < 0;
      if (up && bu && !bu0) R.qMk.push({ j, text: 'L', up: true, color: B.qCL });
      if (dn && bd && !bd0) R.qMk.push({ j, text: 'S', up: false, color: B.qCS });
      if (rvU || rvD) R.qMk.push({ j, text: rvU ? 'R▲' : 'R▼', up: rvU, color: rvU ? B.qCL : B.qCS });
      if ((wkU && !wkU0) || (wkD && !wkD0)) R.qMk.push({ j, text: 'W', up: !wkU, color: B.qCW });
      wkU0 = wkU; wkD0 = wkD; bu0 = bu; bd0 = bd;
    }
  }
  // RDX PBR Early v3: three averages on PRICE (no reset), shown on today's % scale from the prior session's close
  const P = CFG.pbr, isO = P.preset === 'Original lines, reset removed', isC = P.preset === 'Custom';
  const tfs = isC ? P.cTfs : isO ? [1, 2, 3] : [1, 3, 5], lrU = isC ? P.cLr : isO, lrN = isC ? P.cLn : 27, eA = isC ? P.cE1 : isO ? 27 : 13, eB = isC ? P.cE2 : isO ? 34 : 13;
  const AV = tfs.map(tf => priceAvg(t, c, tf, lrU, lrN, eA, eB)), A = AV.map(x => cut(x.v)), Sl = AV.map(x => { const o = new Float64Array(N); for (let j = 0; j < N; j++) o[j] = x.v[j + n1] - x.p[j + n1]; return o; });
  // the prior CME session's close, the same one the % lines use (cmeRefIdx: Friday's for the Sunday-evening open on every chart, owner
  // 14/12/2026); a minute with none loaded keeps the old read, the last close of the grid's previous day (the first day: its first close)
  const refA = new Float64Array(N); { const ri = cmeRefIdx(t, n1); let r = cc[0]; for (let j = 0; j < N; j++) { if (j && day[j] !== day[j - 1]) r = cc[j - 1]; refA[j] = ri[j] >= 0 ? c[ri[j]] : r; } }
  const pct = (p, j) => (p / refA[j] - 1) * 100;
  R.pX = P.extra.map(x => x.on ? Float64Array.from(cut(priceAvg(t, c, x.tf, lrU, lrN, eA, eB).v), (v, j) => pct(v, j)) : null);
  R.refP = Float64Array.from(refA, (v, j) => day[j] === day[0] ? NaN : v);
  R.pA = A.map(a => Float64Array.from(a, (v, j) => pct(v, j))); R.pNc = Float64Array.from(cc, (v, j) => pct(v, j)); R.pGo = Float64Array.from(R.go, (v, j) => pct(v, j));
  R.stk = new Int8Array(N); R.sk = new Int8Array(N); R.tr = new Int8Array(N); R.fan = new Uint8Array(N); R.aln = new Int8Array(N);
  { let run = 0, lst = 0, tr = 0;
    const g = [new Float64Array(N), new Float64Array(N), new Float64Array(N)];
    // the tint's own reads: wave (EMA 8-21 vs 21-47) on tW, EMA 8 / 21 on tE, MACD on tMa and tMb (true zero or a signal line)
    const w8 = emaLive(t, c, P.tW, 8).v, w21 = emaLive(t, c, P.tW, 21).v, w47 = emaLive(t, c, P.tW, 47).v;
    const v8 = emaLive(t, c, P.tE, 8).v, v21 = emaLive(t, c, P.tE, 21).v;
    const mA = macdSig(t, c, P.tMa, P.mSg), mB = macdSig(t, c, P.tMb, P.mSg), sigZ = P.mZero === 'Signal line';
    for (let j = 0; j < N; j++) {
      const i = j + n1, a1 = A[0][j], a2 = A[1][j], a3 = A[2][j], p = cc[j];
      R.stk[j] = p > a1 && a1 > a2 && a2 > a3 ? 1 : p < a1 && a1 < a2 && a2 < a3 ? -1 : 0;
      R.sk[j] = a1 > a2 && a2 > a3 ? 1 : a1 < a2 && a2 < a3 ? -1 : 0;
      const ris = p > a1 && p > a2 && p > a3 && Sl[0][j] > 0 && Sl[1][j] > 0 && Sl[2][j] > 0 ? 1 : p < a1 && p < a2 && p < a3 && Sl[0][j] < 0 && Sl[1][j] < 0 && Sl[2][j] < 0 ? -1 : 0;
      if (isO) tr = R.stk[j];
      else { run = ris === 0 ? 0 : ris === lst ? run + 1 : 1; lst = ris; if (run >= P.conf) tr = ris; else if ((tr === 1 && Sl[0][j] < 0) || (tr === -1 && Sl[0][j] > 0)) tr = 0; }
      R.tr[j] = tr;
      g[0][j] = R.pNc[j] - R.pA[0][j]; g[1][j] = R.pA[0][j] - R.pA[1][j]; g[2][j] = R.pA[1][j] - R.pA[2][j];
      const b = j - P.fan;
      R.fan[j] = b >= 0 && R.stk[j] !== 0 && g.every(x => Math.abs(x[j]) > Math.abs(x[b]) && x[j] * x[b] > 0) ? 1 : 0;
      const q1 = w8[i] - w21[i], q2 = w21[i] - w47[i], ma = mA.m[i] - (sigZ ? mA.sg[i] : 0), mb = mB.m[i] - (sigZ ? mB.sg[i] : 0), go = R.go[j];
      R.aln[j] = v8[i] > v21[i] && Math.min(v8[i], v21[i]) > go && q1 > q2 && q2 > 0 && ma > 0 && mb > 0 && R.sk[j] === 1 ? 1
        : v8[i] < v21[i] && Math.max(v8[i], v21[i]) < go && q1 < q2 && q2 < 0 && ma < 0 && mb < 0 && R.sk[j] === -1 ? -1 : 0;
    }
  }
  return R;
}

const cols = {};
// range / Renko bars from 1-minute candles: each minute's path open -> (low, high or high, low) -> close; a bar closes when it spans `size`
// (range) or a brick of `size` is laid (Renko). An approximation of tick-built bars. j = the minute each bar closed in.
function buildBars(R, mode, size, cnt) {
  const out = [], N = R.N; if (!N || !(size > 0)) return out;
  if (mode === 'Tick') {   // a bar every `size` trades: each minute's trades spread evenly along its path open -> ext -> ext -> close
    let b = null, c0 = 0;
    const add = (p, j) => { if (!b) b = { o: p, h: p, l: p, c: p, j }; if (p > b.h) b.h = p; if (p < b.l) b.l = p; b.c = p; b.j = j; };
    for (let j = 0; j < N; j++) { const up = R.c[j] >= R.o[j], pts = [R.o[j], up ? R.l[j] : R.h[j], up ? R.h[j] : R.l[j], R.c[j]], n = cnt && cnt[j] > 0 ? cnt[j] : 0;
      add(pts[0], j);
      for (let q = 1; q < 4; q++) { const a = pts[q - 1], z = pts[q]; let w = n / 3, done = 0, guard = 0;
        while (c0 + w >= size && guard++ < 2000) { const need = size - c0; done += need; const p = a + (z - a) * Math.min(1, done / (n / 3 || 1)); add(p, j); out.push(b); b = null; add(p, j); w -= need; c0 = 0; }
        add(z, j); c0 += w; } }
    if (b) { b.forming = true; out.push(b); }
    if (out.length > 60000) out.splice(0, out.length - 60000);   // a size far too small for the data: keep the newest 60,000 bars
  let last = -Infinity; for (const x of out) { x.tm = Math.max(sec(R.t[x.j]), last + 1); last = x.tm; }
    return out;
  }
  if (mode === 'Range') {
    let b = { o: R.o[0], h: R.o[0], l: R.o[0], c: R.o[0], j: 0 };
    const go = (p, j) => { let guard = 0;
      while (guard++ < 500) {
        if (p > b.h) { if (p - b.l >= size) { const top = b.l + size; b.h = top; b.c = top; b.j = j; out.push(b); b = { o: top, h: top, l: top, c: top, j }; continue; } b.h = p; }
        if (p < b.l) { if (b.h - p >= size) { const bot = b.h - size; b.l = bot; b.c = bot; b.j = j; out.push(b); b = { o: bot, h: bot, l: bot, c: bot, j }; continue; } b.l = p; }
        b.c = p; b.j = j; break; } };
    for (let j = 0; j < N; j++) { const up = R.c[j] >= R.o[j]; go(R.o[j], j); go(up ? R.l[j] : R.h[j], j); go(up ? R.h[j] : R.l[j], j); go(R.c[j], j); }
    out.push(b);
  } else {
    // classic Renko: the next brick continues from the last brick's top (up) or bottom (down); a reversal needs a brick's size beyond the other end
    let top = R.c[0], bot = R.c[0];
    for (let j = 0; j < N; j++) { const up = R.c[j] >= R.o[j];
      for (const p of [R.o[j], up ? R.l[j] : R.h[j], up ? R.h[j] : R.l[j], R.c[j]]) {
        let guard = 0; while (p >= top + size && guard++ < 500) { out.push({ o: top, h: top + size, l: top, c: top + size, j }); bot = top; top += size; }
        guard = 0; while (p <= bot - size && guard++ < 500) { out.push({ o: bot, h: bot, l: bot - size, c: bot - size, j }); top = bot; bot -= size; } } }
    const lp = R.c[N - 1], lb = out.length ? out[out.length - 1].c : R.c[0]; out.push({ o: lb, h: Math.max(lb, lp), l: Math.min(lb, lp), c: lp, j: N - 1, forming: true });
  }
  let last = -Infinity;   // one time per bar, rising: its minute, or a second after the bar before it (a fast minute's bars spread over its seconds)
  for (const b of out) { b.tm = Math.max(sec(R.t[b.j]), last + 1); last = b.tm; }
  return out;
}
// ---- the Force Index lines: Leaders / Neutrals / Laggards (their members' mean), MNQ and XYZ100 (their own), on any chart's minutes ----
const FKEYS = ['S', 'N', 'L', 'MNQ', 'XYZ'], FNAME_ = { S: 'Leaders', N: 'Neutrals', L: 'Laggards', MNQ: 'MNQ', XYZ: 'XYZ100' };
const FD = { mnq: null, mnqP: null };
const forceCoins = () => { const f = CFG.force.on ? CFG.force.show : {}, p = CFG.pbr.pc, sh = k => f[k] || p[k] || (CFG.bias.on && BIASK.has(k));
  return [...['S', 'N', 'L'].filter(sh).flatMap(g => members(g).map(x => x.coin)), ...(sh('XYZ') ? ['xyz:XYZ100'] : [])]; };
// % change from the prior CME session's last close, for each line shown, on this chart's minutes (the first loaded day: none)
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
  const t = S.t, n1 = S.n1, N = t.length - n1, out = {}, P = CFG.pbr.pc, day = Int32Array.from(t.subarray(n1), x => NsbCme.dayNo(x));
  // the reference = each line's value at the CME close (the last minute before 17:00 ET) of the prior session, on every chart alike
  const ri = cmeRefIdx(t, n1);
  const pctOf = lv => { const o = new Float64Array(N).fill(NaN); for (let j = 0; j < N; j++) { const r = ri[j], ref = r >= 0 ? lv[r] : NaN; o[j] = ok(ref) && ref > 0 ? (lv[n1 + j] / ref - 1) * 100 : NaN; } return o; };
  for (const k of FKEYS) {
    if (!P[k] && !(need && need.has(k))) continue;
    if (k === own) { out[k] = pctOf(S.c); continue; }
    if (k === 'XYZ') { const c = onGrid(t, n1, 'xyz:XYZ100'); if (c) out[k] = pctOf(c); }
    else if (k === 'MNQ') { const M = FD.mnq && cmeSeries('MNQ', FD.mnq); if (M) { const c = new Float64Array(t.length); let q = 0, prev = NaN;
        for (let i = 0; i < t.length; i++) { while (q < M.t.length && M.t[q] <= t[i]) { prev = M.c[q]; q++; } c[i] = prev; }
        const cur = NsbLive.cur('MNQ'); if (cur && cur.t === t[t.length - 1]) c[t.length - 1] = cur.c; out[k] = pctOf(c); } }
    else { const ms = members(k).map(x => onGrid(t, n1, x.coin)).filter(Boolean); if (!ms.length) continue;   // the equal-weight composite: mean log return
      const lv = new Float64Array(t.length); let acc = 0;
      for (let i = 1; i < t.length; i++) { let sm = 0, n = 0; for (const c of ms) if (c[i] > 0 && c[i - 1] > 0) { sm += Math.log(c[i] / c[i - 1]); n++; } if (n) acc += sm / n; lv[i] = Math.exp(acc); }
      lv[0] = 1; out[k] = pctOf(lv); }
  }
  return out;
}
async function ensureForce() {
  if (CFG.force.on && CFG.force.show.MNQ && !FD.mnqP) FD.mnqP = cmeLoad('MNQ').then(d => { FD.mnq = d; }).catch(() => { FD.mnqP = null; });
  const cs = forceCoins().filter(c => !H.data.has(c));
  for (let i = 0; i < cs.length; i += 6) await Promise.all(cs.slice(i, i + 6).map(c => hlFetch(c).catch(() => null)));
  if (FD.mnqP) await FD.mnqP;
  hlStream(); for (const c of Object.values(cols)) { c._fc = null; if (c.spec) c.tick(); }
}
function lineToggle(path) {   // a line's switch in a pane's label: both charts, kept in this browser
  set(CFG, path, !get(CFG, path)); saveCfg(); if (path.startsWith('pbr.pc.')) ensureForce();
  for (const c of Object.values(cols)) { c.applyVis(); c.full = true; c._fN = -1; if (c.spec) c.tick(); }
}
function forceToggle(k) {
  CFG.force.show[k] = !CFG.force.show[k]; saveCfg();
  for (const c of Object.values(cols)) { c.fS[k].applyOptions({ visible: CFG.force.on && CFG.force.show[k] }); c._fc = null; c._fN = -1; c.full = true; }
  ensureForce();
}
// one line's side a minute (-1 .. +1) from closes on the grid t
function sideOf(t, c) { const sg = CFG.force.tfs.map(tf => macdLive(t, c, tf).m), n = t.length, o = new Float64Array(n);
  for (let i = 0; i < n; i++) { if (!(c[i] > 0)) { o[i] = NaN; continue; } let v = 0; for (const a of sg) v += a[i] > 0 ? 1 : a[i] < 0 ? -1 : 0; o[i] = v / sg.length; } return o; }
// the newest minute's side from any price: the last closed bar's EMA 12 / 26 on each timeframe, stepped with that price (as macdLive)
function tailOf(t, c) { const n = t.length, e = CFG.force.tfs.map(tf => { const { k, cl } = barCloses(t, c, tf), f = ema(cl, 12), s = ema(cl, 26), b = k[n - 1]; return b > 0 ? [f[b - 1], s[b - 1]] : [NaN, NaN]; });
  return p => { if (!(p > 0)) return NaN; let v = 0; for (const [f, s] of e) { const m = (2 / 13 * p + 11 / 13 * f) - (2 / 27 * p + 25 / 27 * s); v += m > 0 ? 1 : m < 0 ? -1 : 0; } return v / e.length; }; }
const hlLast = (coin, tl, prev) => { const d = H.data.get(coin), b = d && d.mins && d.mins.get(tl); return b ? b.c : prev; };
function onGrid(t, n1, coin) {   // a Hyperliquid market's closes on the grid (hours for the prefix, minutes after), carried forward
  const d = H.data.get(coin); if (!d || !d.mins) return null;
  const hm = new Map(d.hours.map(b => [b.t, b.c])), c = new Float64Array(t.length); let prev = NaN;
  for (let i = 0; i < t.length; i++) { const v = i < n1 ? hm.get(t[i]) : (d.mins.get(t[i]) || {}).c; if (v > 0) prev = v; c[i] = prev; } return c; }
const BIASK = new Set(['S', 'N', 'L']);
const etMinOf = (() => { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }), memo = new Map();
  return t => { const hk = Math.floor(t / HOUR); let o = memo.get(hk); if (o === undefined) { o = parseInt(f.format(new Date(hk * HOUR)), 10) % 24; memo.set(hk, o); } return o * 60 + Math.floor((t % HOUR) / MIN); }; })();
// the bias (all three groups' PBR % change AND Force above 0 = long, all below = short) and the 1m MACD 0-cross trades with a fixed
// bracket; nClosed = the minutes that have closed (the forming one gets no state, no entry)
function biasTrades(R, nClosed, trades = true) {
  const B0 = CFG.bias, N = R.N, bias = new Int8Array(N), P = R.pcl || {}, F = R.force || {}, m = R.macd[1], tick = 0.25, isB = B0.plan === 'B';
  const B = isB ? { tp: B0.bTp / (B0.bPv * B0.bQty), sl: B0.bSl / (B0.bPv * B0.bQty), pv: B0.bPv * B0.bQty, fee: B0.bFee * B0.bQty, slip: B0.slip, per: 0 } : B0;
  for (let j = 0; j < nClosed; j++) { let up = true, dn = true;
    for (const k of BIASK) { const a = P[k] ? P[k][j] : NaN, f = F[k] ? F[k][j] : NaN; if (!(a > 0 && f > 0)) up = false; if (!(a < 0 && f < 0)) dn = false; }
    bias[j] = up ? 1 : dn ? -1 : 0; }
  // the trend: the side of the last sync, held through the gaps; a full flip = the first sync on the other side
  // a full flip (owner 12/12/2026, on 8 Dec 19:43 not being marked): a sync in which EVERY one of the six lines has been on the other
  // side of 0 since the last synced minute (or since the start of the loaded history), so one or two lines wobbling never counts
  const trend = new Int8Array(N), flip = new Uint8Array(N), lines = [];
  for (const k of BIASK) { if (P[k]) lines.push(P[k]); if (F[k]) lines.push(F[k]); }
  { let last = 0; const neg = lines.map(() => false), pos = lines.map(() => false);
    for (let j = 0; j < nClosed; j++) {
      lines.forEach((a, i) => { if (a[j] < 0) neg[i] = true; else if (a[j] > 0) pos[i] = true; });
      if (bias[j] && (j === 0 || bias[j] !== bias[j - 1]) && lines.length === 6 && (bias[j] > 0 ? neg : pos).every(Boolean)) { flip[j] = 1; last = bias[j]; }
      else if (bias[j] && !last) last = bias[j];
      if (bias[j]) lines.forEach((a, i) => { neg[i] = a[j] < 0; pos[i] = a[j] > 0; });   // a synced minute: start counting again
      trend[j] = last; } }
  const tr = []; let open = null, cnt = 0;
  if (!trades) { R.bias = bias; R.btr = null; R.bflip = flip; R.btrend = trend; return; }
  for (let j = 1; j < nClosed; j++) {
    const em = etMinOf(R.t[j]), flatNow = em >= 15 * 60 + 35 && em < 18 * 60, newDay = NsbCme.dayNo(R.t[j]) !== NsbCme.dayNo(R.t[j - 1]);
    if (B0.full ? flip[j] || newDay : newDay || bias[j] !== bias[j - 1]) cnt = 0;   // a new trend (a full flip, or a new tint run if full flips are off; a new CME day)
    if (open && open.legs) { const d = open.d, st = open.sl, mv = B0.bPv, tk = tick; let all = null;
      if (newDay) all = { px: R.c[j - 1], why: '15:35 flat', j: j - 1 };
      else if (d > 0 ? R.l[j] <= st : R.h[j] >= st) all = { px: st, why: 'stop' };
      else { for (const L of open.legs) if (L.open && (d > 0 ? R.h[j] >= L.tg : R.l[j] <= L.tg)) { L.open = false; L.xj = j; L.xpx = L.tg; L.why = 'target'; }
        if (flatNow) all = { px: R.c[j], why: '15:35 flat' }; }
      if (all) for (const L of open.legs) if (L.open) { L.open = false; L.xj = all.j !== undefined ? all.j : j; L.xpx = all.px; L.why = all.why; }
      if (open.legs.every(L => !L.open)) {
        let usd = 0, q = 0; for (const L of open.legs) { const pts = (L.xpx - open.px) * d; usd += pts * L.q * mv - B0.bFee * L.q - (L.why === 'target' ? 1 : 2) * B0.slip * tk * L.q * mv; q += L.q; }
        const last = open.legs.reduce((x, L) => L.xj > x.xj ? L : x, open.legs[0]);
        open.xj = last.xj; open.xpx = last.xpx; open.usd = usd; open.pts = usd / (q * mv); open.why = open.legs.map(L => L.why === 'target' ? 'TP' + L.n : L.why === 'stop' ? 'stop' : 'flat').filter((v, i, x) => x.indexOf(v) === i).join(' + ');
        tr.push(open); open = null; }
      continue; }
    if (open) { const d = open.d, st = open.px - d * B.sl, tg = open.px + d * B.tp;
      let x = null;
      if (newDay) x = { px: R.c[j - 1], why: '15:35 flat', j: j - 1 };
      else if (d > 0 ? R.l[j] <= st : R.h[j] >= st) x = { px: st, why: 'stop' };
      else if (d > 0 ? R.h[j] >= tg : R.l[j] <= tg) x = { px: tg, why: 'target' };
      else if (flatNow) x = { px: R.c[j], why: '15:35 flat' };
      if (x) { open.xj = x.j !== undefined ? x.j : j; open.xpx = x.px; open.why = x.why; open.pts = (x.px - open.px) * d;
        open.usd = open.pts * B.pv - B.fee - (x.why === 'target' ? 1 : 2) * B.slip * tick * B.pv; tr.push(open); open = null; continue; } }
    if (!open && bias[j] && (!B.per || cnt < B.per) && !(em >= 15 * 60 + 30 && em < 18 * 60) && biasWin(em) && !newDay && (isB ? (B0.full ? flip[j] : bias[j] !== bias[j - 1]) : (!B0.full || trend[j] === bias[j]) && m[j - 1] * bias[j] <= 0 && m[j] * bias[j] > 0))
      { open = { j, d: bias[j], px: R.c[j], k: ++cnt, tp: R.c[j] + bias[j] * B.tp, sl: R.c[j] - bias[j] * B.sl };
        if (isB && B0.split) { const px = R.c[j], d = bias[j]; open.sl = px - d * B0.sSl; open.tp = px + d * B0.sTp1; open.tp2 = px + d * B0.sTp2;
          open.legs = [{ n: 1, q: +B0.sQ1, tg: open.tp, open: true }, { n: 2, q: +B0.sQ2, tg: open.tp2, open: true }].filter(L => L.q > 0); } }
  }
  if (open) { open.pts = (R.c[R.N - 1] - open.px) * open.d; open.usd = null; open.live = true; if (open.legs) open.why = open.legs.filter(L => !L.open).map(L => 'TP' + L.n).join(' + '); tr.push(open); }
  R.bias = bias; R.btr = tr; R.bflip = flip; R.btrend = trend;
}
function forceLines(S, own, need) {   // own: 'MNQ' / 'XYZ' when the chart is that market (its own closes). Returns the lines + a step for the newest price
  const t = S.t, n1 = S.n1, N = t.length - n1, out = {}, sh = CFG.force.show, tl = t[t.length - 1], tails = {};
  for (const k of FKEYS) {
    if (!(CFG.force.on && sh[k]) && !(need && need.has(k))) continue;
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
  // every price (owner 12/12/2026: "make force update with every price"): only the newest minute moves inside a minute, so it is stepped
  // from the newest prices; the whole history is redone at each new minute
  out.step = S2 => { for (const k in tails) if (out[k]) { const v = tails[k](S2); if (v === v) out[k][out[k].length - 1] = v * 100; } };
  return out;
}
// the Force pane's bands: 80-90 and 90-100 each side, faint
class Zones {
  constructor(chart, series) { this.chart = chart; this.series = series; this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {}
  render(target) {
    if (!CFG.force.zones) return;
    target.useMediaCoordinateSpace(({ context: g, mediaSize: m }) => {
      const y = v => this.series.priceToCoordinate(v);
      for (const [a, b, c] of [[80, 90, 'rgba(63,191,127,.08)'], [90, 100, 'rgba(63,191,127,.16)'], [-90, -80, 'rgba(232,96,76,.08)'], [-100, -90, 'rgba(232,96,76,.16)']]) {
        const ya = y(a), yb = y(b); if (ya === null || yb === null) continue; g.fillStyle = c; g.fillRect(0, Math.min(ya, yb), m.width, Math.abs(yb - ya)); }
    });
  }
}
// thin squares along the top or the bottom edge of the price pane, one row per state (his ribbons and PBR Early's trend band)
class Edge {
  constructor(chart, count, rows, top) { this.chart = chart; this.count = count; this.rows = rows; this.top = top; this.runs = [];
    this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const n = this.count(), ts = this.chart().timeScale(), out = [];
    const x0 = n ? ts.logicalToCoordinate(0) : null, x1 = n ? ts.logicalToCoordinate(1) : null, r = n ? ts.getVisibleLogicalRange() : null;
    if (x0 !== null && x1 !== null && r) {
      const step = x1 - x0, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(n - 1, Math.ceil(r.to) + 1);
      this.rows().forEach((fn, row) => { if (!fn) return;
        let i = lo, s = lo <= hi ? fn(lo) : null;
        for (let j = lo + 1; j <= hi + 1; j++) { const q = j <= hi ? fn(j) : undefined; if (q === s) continue; if (s) out.push([x0 + (i - 0.5) * step, x0 + (j - 0.5) * step, row, s]); i = j; s = q; }
      });
    }
    this.runs = out;
  }
  render(target) {
    target.useBitmapCoordinateSpace(({ context: c, bitmapSize: size, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      const h = Math.round(5 * vr), gap = Math.round(2 * vr);
      for (const [l, r, row, color] of this.runs) {
        const a = Math.max(0, Math.round(l * hr)), b = Math.min(size.width, Math.round(r * hr));
        const y = this.top ? gap + row * (h + gap) : size.height - (row + 1) * (h + gap);
        if (b > a) { c.fillStyle = color; c.fillRect(a, y, b - a, h); }
      }
    });
  }
}
// the Globex open line (Magic MA v8): one segment per CME day, his colour and width, labelled
class OpenLines {
  constructor(col) { this.col = col; this.segs = []; this.views = [{ zOrder: () => 'normal', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.segs = out; this.psegs = []; if (!R) return;
    const ts = c.main.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
    const x0 = ts.logicalToCoordinate(0), x1 = ts.logicalToCoordinate(1); if (x0 === null || x1 === null) return;
    const step = x1 - x0, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(c.nM() - 1, Math.ceil(r.to) + 1), gx = b => R.gx[c.mj(b)];
    const runs = (f, dst) => { let i = lo; while (i <= hi) { let j = i; const v = f(i); while (j + 1 <= hi && f(j + 1) === v) j++;
      if (ok(v)) { const y = c.candles.priceToCoordinate(v); if (y !== null) dst.push([x0 + (i - 0.5) * step, x0 + (j + 0.5) * step, y, v]); }
      i = j + 1; } };
    if (CFG.magic.gxOn) runs(gx, out);
    if (CFG.magic.pcOn && R.refP) runs(b => R.refP[c.mj(b)], this.psegs);
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g }) => {
      g.strokeStyle = CFG.magic.gxColor; g.lineWidth = CFG.magic.gxW; g.fillStyle = CFG.magic.gxColor; g.font = '11px "IBM Plex Mono", monospace'; g.textBaseline = 'bottom';
      for (const [a, b, y, v] of this.segs) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); if (b - a > 110) g.fillText('Globex open ' + v.toFixed(this.col.dig), b - 150, y - 2); }
      g.strokeStyle = CFG.magic.pcColor; g.fillStyle = CFG.magic.pcColor; g.lineWidth = CFG.magic.pcW; g.setLineDash([6, 4]);
      for (const [a, b, y, v] of this.psegs || []) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); if (b - a > 110) g.fillText('Prior close ' + v.toFixed(this.col.dig), b - 150, y - 2); }
      g.setLineDash([]);
    });
  }
}

// the MACD MTF's PBR tags (L / S / R / W) at the 1m MACD's value, drawn over the pane (no effect on its scale, as on his chart)
class Tags {
  constructor(col) { this.col = col; this.pts = []; this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.pts = out; if (!R || !R.qMk || !CFG.macdB.pbr) return;
    const ts = c.pB.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
    for (const m of R.qMk) { if (m.j < r.from - 1 || m.j > r.to + 1 || !c.closed(m.j)) continue;
      const x = ts.logicalToCoordinate(m.j), y = c.qM.priceToCoordinate(R.qM[m.j]); if (x !== null && y !== null) out.push([x, y, m]); }
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g }) => {
      g.font = '600 9px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [x, y, m] of this.pts) { const w = g.measureText(m.text).width + 5, h = 11, yy = m.up ? y + 9 : y - 9;
        g.fillStyle = m.color; g.fillRect(x - w / 2, yy - h / 2, w, h); g.fillStyle = '#262626'; g.fillText(m.text, x, yy + 0.5); }
    });
  }
}
// the waves' cross marks drawn over the pane (no effect on its scale): dots at a wave's 0 cross, triangles where the fast wave crosses 21/47
// each bias trade as a position box: entry to target (green), entry to stop (red), from the entry to the exit, with its result
class PosBoxes {
  constructor(col) { this.col = col; this.boxes = []; this.views = [{ zOrder: () => 'normal', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  idx(j) { const c = this.col; if (!c.bars) return j; const B = c.bars; let lo = 0, hi = B.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (B[m].j >= j) hi = m; else lo = m + 1; } return lo; }
  updateAllViews() {
    const c = this.col, R = c.R, out = []; this.boxes = out; if (!R || !R.btr || !CFG.bias.on || !CFG.bias.marks) return;
    const ts = c.main.timeScale(), y = v => c.candles.priceToCoordinate(v);
    for (const q of R.btr) { const a = ts.logicalToCoordinate(this.idx(q.j)), b = ts.logicalToCoordinate(this.idx(q.xj !== undefined ? q.xj : R.N - 1));
      const ye = y(q.px), yt = y(q.tp2 !== undefined ? q.tp2 : q.tp), ys = y(q.sl); if (a === null || b === null || ye === null || yt === null || ys === null) continue; out.push([a, Math.max(b, a + 4), ye, yt, ys, q]); }
  }
  render(target) {
    // owner 12/12/2026: "put the markings more clearly - draw some lines too": solid entry / target / stop lines with their prices,
    // a box edge, the path to the exit and an exit mark, the result in a label
    target.useMediaCoordinateSpace(({ context: g }) => {
      const dig = this.col.dig, f = v => v.toFixed(dig), money = v => (v >= 0 ? '+' : '−') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
      const B = CFG.bias, isB = B.plan === 'B', mult = isB ? B.bPv * B.bQty : B.pv;
      const tag = (x, y, text, bg, fg) => { g.font = '600 11px "IBM Plex Mono", monospace'; const w = g.measureText(text).width + 8; g.fillStyle = bg; g.fillRect(x, y - 8, w, 16); g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, x + 4, y); return w; };
      const hline = (a, b, y, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); g.setLineDash([]); };
      for (const [a, b, ye, yt, ys, q] of this.boxes) {
        const win = q.usd !== null && q.usd > 0, done = q.usd !== null, rc = !done ? '#d1d4dc' : win ? '#3FBF7F' : '#E8604C';
        g.fillStyle = 'rgba(8,153,129,.28)'; g.fillRect(a, Math.min(ye, yt), b - a, Math.abs(yt - ye));
        g.fillStyle = 'rgba(242,54,69,.24)'; g.fillRect(a, Math.min(ye, ys), b - a, Math.abs(ys - ye));
        g.strokeStyle = 'rgba(209,212,220,.55)'; g.lineWidth = 1; g.strokeRect(a, Math.min(yt, ys), b - a, Math.abs(ys - yt));
        hline(a, b, yt, '#089981', 2); hline(a, b, ys, '#f23645', 2); hline(a, b, ye, '#ffffff', 2);
        g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, Math.min(yt, ys)); g.lineTo(a, Math.max(yt, ys)); g.stroke();   // the entry edge
        if (q.xpx !== undefined) { const yx = this.col.candles.priceToCoordinate(q.xpx);
          if (yx !== null) { g.strokeStyle = rc; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(a, ye); g.lineTo(b, yx); g.stroke(); g.setLineDash([]);
            g.fillStyle = rc; g.beginPath(); g.arc(b, yx, 4.5, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#131722'; g.lineWidth = 1.5; g.stroke(); } }
        const lx = a + 4;
        if (q.legs) { const L1 = q.legs.find(L => L.n === 1), L2 = q.legs.find(L => L.n === 2), y1 = this.col.candles.priceToCoordinate(q.tp);
          if (y1 !== null && L1) { hline(a, b, y1, '#3FBF7F', 2, [6, 3]);
            tag(lx, y1 + (q.d > 0 ? -10 : 10), `TP1 ${f(q.tp)}  ${L1.q} MNQ ${money(B.sTp1 * L1.q * B.bPv)}`, 'rgba(8,153,129,.9)', '#ffffff'); }
          if (L2) tag(lx, yt + (q.d > 0 ? -10 : 10), `TP2 ${f(q.tp2)}  ${L2.q} MNQ ${money(B.sTp2 * L2.q * B.bPv)}`, 'rgba(8,153,129,.9)', '#ffffff');
          tag(lx, ys + (q.d > 0 ? 10 : -10), `SL ${f(q.sl)}  ${money(-B.sSl * (+B.sQ1 + +B.sQ2) * B.bPv)}`, 'rgba(242,54,69,.9)', '#ffffff'); }
        else {
        tag(lx, yt + (q.d > 0 ? -10 : 10), `TP ${f(q.tp)}  ${money((q.tp - q.px) * q.d * mult)}`, 'rgba(8,153,129,.9)', '#ffffff');
        tag(lx, ys + (q.d > 0 ? 10 : -10), `SL ${f(q.sl)}  ${money((q.sl - q.px) * q.d * mult)}`, 'rgba(242,54,69,.9)', '#ffffff'); }
        const head = `${q.d > 0 ? 'LONG' : 'SHORT'} @ ${f(q.px)}`, res = !done ? `open ${q.pts >= 0 ? '+' : ''}${q.pts.toFixed(2)} pts${q.why ? ' (' + q.why + ' hit)' : ''}` : `${money(q.usd)} ${q.why}`;
        const yh = q.d > 0 ? Math.min(yt, ys) - 26 : Math.max(yt, ys) + 26;
        const w1 = tag(lx, yh, head, 'rgba(19,23,34,.92)', '#ffffff'); tag(lx + w1 + 4, yh, res, 'rgba(19,23,34,.92)', rc);
      }
    });
  }
}
class WaveMarks {
  constructor(col) { this.col = col; this.pts = []; this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: t => this.render(t) }) }]; }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  paneViews() { return this.views; }
  updateAllViews() {
    const c = this.col, out = []; this.pts = out; if (!c.wMarks || !c.R) return;
    const ts = c.pW.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
    for (const m of c.wMarks) { if (m.j < r.from - 1 || m.j > r.to + 1) continue; const x = ts.logicalToCoordinate(m.j), y = c.zW.priceToCoordinate(m.v); if (x !== null && y !== null) out.push([x, y, m]); }
  }
  render(target) {
    target.useMediaCoordinateSpace(({ context: g }) => {
      g.font = '600 9px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [x, y, m] of this.pts) {
        g.fillStyle = m.color;
        if (m.k === 'dot') { g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill(); continue; }
        const d = m.k === 'up' ? 1 : -1, yy = y + d * 8; g.beginPath(); g.moveTo(x, yy - d * 5); g.lineTo(x - 4, yy + d * 2); g.lineTo(x + 4, yy + d * 2); g.closePath(); g.fill();
        g.fillText(m.text, x, yy + d * 9);
      }
    });
  }
}
let syncing = false, touched = false;
const GROUP = { S: 'Leaders', N: 'Neutrals', L: 'Laggards', MNQ: 'MNQ', XYZ: 'XYZ100' };
const GROUP_TIP = { MNQ: 'Micro Nasdaq-100 (CME)', XYZ: 'XYZ100 (Hyperliquid)', S: 'Leaders (the Groups page\'s supporters): 10-night sync with MNQ 0.84 or more', N: 'Neutrals: sync 0.75 to 0.84', L: 'Laggards: sync under 0.75' };
class Column {
  constructor(key) {
    this.key = key; this.dig = 2; this.mdig = 4; this.R = null; this.drawnN = 0; this.drawnT0 = 0; this.forming = false; this.hover = null;
    const el = $(key), mk = (id, main, time) => LightweightCharts.createChart($(`${key}-${id}`), chartOpts(main, time));
    const pl = (chart, color, width, extra) => chart.addLineSeries(Object.assign({ color, lineWidth: width, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, extra || {}));
    const M = CFG.magic;
    this.main = mk('main', true, true);
    this.candles = this.main.addCandlestickSeries({ upColor: C.up, downColor: C.down, borderVisible: false, wickUpColor: C.up, wickDownColor: C.down, priceFormat: { type: 'price', precision: 2, minMove: 0.01 } });
    this.candles.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.08 } });
    this.ma2 = pl(this.main, M.flat, M.w); this.ma1 = pl(this.main, M.flat, M.w);
    this.mx = pl(this.main, M.stk.flat, M.aw, { visible: M.showMax }); this.mid = pl(this.main, M.stk.flat, M.aw, { visible: M.showMid }); this.en = pl(this.main, M.stk.flat, M.aw, { visible: M.showEntry });
    // MACD MTF v13's trend-state tint (Set 1 by default, his transparency) and ribbons (Set 1 along the bottom, Set 2 along the top)
    const B = CFG.macdB, tc = v => v ? B.tier[v] : null, al = (100 - B.bgTransp) / 100;
    this.btint = new Bands(() => this.main, () => this.nM(), b => { const j = this.mj(b), Bb = CFG.bias, r = this.R; if (!Bb.on || !Bb.tint || !r || !r.bias || !this.closed(j) || !r.bias[j]) return null; return fade(r.bias[j] > 0 ? Bb.up : Bb.dn, r.bflip && Bb.full && r.bflip[j] ? Math.min(0.9, Bb.alpha * 4) : Bb.alpha); });
    this.candles.attachPrimitive(this.btint);
    this.bg = new Bands(() => this.main, () => this.nM(), b => { const j = this.mj(b); if (!B.states || !this.closed(j)) return null; const v = B.bgFrom === 'Set 1' ? this.R.set1[j] : B.bgFrom === 'Set 2' ? this.R.set2[j] : 0; return v ? fade(B.tier[v], al) : null; });
    this.candles.attachPrimitive(this.bg);
    this.ribB = new Edge(() => this.main, () => this.nM(), () => [B.states && B.ribbons ? b => { const j = this.mj(b); return this.closed(j) ? tc(this.R.set1[j]) : null; } : null], false);
    this.ribT = new Edge(() => this.main, () => this.nM(), () => [B.states && B.ribbons ? b => { const j = this.mj(b); return this.closed(j) ? tc(this.R.set2[j]) : null; } : null,
      CFG.pbr.band ? b => { const j = this.mj(b); return this.R.tr[j] === 1 ? CFG.pbr.cU : this.R.tr[j] === -1 ? CFG.pbr.cD : null; } : null], true);
    this.candles.attachPrimitive(this.ribB); this.candles.attachPrimitive(this.ribT);
    this.candles.attachPrimitive(new DayLines(() => this.main, () => this.dayBars(), 30, 'cme'));
    this.gxl = new OpenLines(this); this.candles.attachPrimitive(this.gxl);
    this.pbox = new PosBoxes(this); this.candles.attachPrimitive(this.pbox);
    const fmt = { type: 'price', precision: 4, minMove: 0.0001 };
    // pane 1: MACD 2m / 1m (in TrendTrades' place)
    this.pA = mk('pa', false, false); this.zA = pl(this.pA, MACD_ZERO, 1, { priceFormat: fmt });
    this.sA = CFG.macdA.lines.map(x => pl(this.pA, x.up, 1, { priceFormat: fmt, visible: x.on && CFG.macdA.sig }));
    this.mA = CFG.macdA.lines.map(x => pl(this.pA, x.up, CFG.macdA.w, { priceFormat: fmt, lastValueVisible: x.on, visible: x.on }));
    // pane 2: waves
    const wf = { type: 'price', precision: 1, minMove: 0.1 };
    this.pW = mk('pw', false, false); this.zW = pl(this.pW, 'rgba(120, 123, 134, 0.6)', CFG.waves.zeroW, { priceFormat: wf });
    this.wmk = new WaveMarks(this); this.zW.attachPrimitive(this.wmk);
    this.wv = CFG.waves.pairs.map((ps, k) => ps.map((p, q) => pl(this.pW, p.up, CFG.waves.widths[q], { priceFormat: wf, lastValueVisible: p.on, visible: p.on, lineType: p.step ? 1 : 0 })));
    // pane 3: MACD MTF (5m / 7m) with its signal lines and the PBR marks + wave
    this.pB = mk('pb', false, false); this.zB = pl(this.pB, MACD_ZERO, 1, { priceFormat: fmt });
    this.sB = B.lines.map(x => pl(this.pB, x.up, B.sigW, { priceFormat: fmt, visible: x.on && B.sig }));
    this.mB = B.lines.map(x => pl(this.pB, x.up, B.w, { priceFormat: fmt, lastValueVisible: x.on, visible: x.on }));
    this.qW = pl(this.pB, B.qWU, 1, { priceFormat: fmt, visible: B.pbr && B.pbrWave });
    this.qM = pl(this.pB, 'rgba(0,0,0,0)', 1, { priceFormat: fmt, visible: B.pbr, autoscaleInfoProvider: () => null });
    this.tags = new Tags(this); this.qM.attachPrimitive(this.tags);
    // pane 4: RDX PBR Early
    const pf = { type: 'price', precision: 3, minMove: 0.001 }, P = CFG.pbr;
    this.pP = mk('pp', false, true); this.zP = pl(this.pP, '#B0B0B0', 1, { priceFormat: pf });
    this.ptint = new Bands(() => this.pP, () => this.n(), j => P.tint && this.closed(j) && this.R.aln[j] ? fade(this.R.aln[j] > 0 ? P.cU : P.cD, 0.22) : null);
    this.zP.attachPrimitive(this.ptint);
    this.goS = pl(this.pP, P.go, P.goW, { priceFormat: pf, lineType: 0, visible: P.goOn });
    this.aS = [2, 1, 0].map(k => pl(this.pP, P.u[k], P.w, { priceFormat: pf, lastValueVisible: true }));
    this.ncS = pl(this.pP, P.nc, P.ncW, { priceFormat: pf, lastValueVisible: true });
    this.pcS = {}; for (const k of FKEYS) this.pcS[k] = pl(this.pP, CFG.force.up[k], P.pcW, { priceFormat: pf, lastValueVisible: P.pc[k], visible: P.pc[k] });
    this.xS = P.extra.map(x => pl(this.pP, x.up, 2, { priceFormat: pf, lastValueVisible: x.on, visible: x.on }));
    // pane 5: the Force Index
    const FC = CFG.force, ff = { type: 'custom', minMove: 1, formatter: v => (v > 0 ? '+' : '') + v.toFixed(0) }, fix = () => ({ priceRange: { minValue: -100, maxValue: 100 } });
    this.pF = mk('pf', false, true); this.zF = pl(this.pF, 'rgba(232,238,246,.45)', 1, { priceFormat: ff, autoscaleInfoProvider: fix });
    this.fS = {}; for (const k of FKEYS) this.fS[k] = pl(this.pF, FC.up[k], FC.w, { priceFormat: ff, lastValueVisible: true, visible: FC.on && FC.show[k], autoscaleInfoProvider: fix });
    $(`${key}-tf`).addEventListener('pointerdown', e => { const b = e.target.closest('[data-f]'); if (!b) return; e.stopPropagation(); forceToggle(b.dataset.f); });
    for (const id of ['tm', 'ta', 'tw', 'tb', 'tp']) $(`${key}-${id}`).addEventListener('pointerdown', e => { const pl = e.target.closest('[data-plan]'); if (pl) { e.stopPropagation(); CFG.bias.plan = CFG.bias.plan === 'B' ? 'A' : 'B'; saveCfg(); for (const c of Object.values(cols)) { c.full = true; if (c.spec) c.tick(); } return; } const b = e.target.closest('[data-l]'); if (!b) return; e.stopPropagation(); lineToggle(b.dataset.l); });
    this.panes = [this.pA, this.pW, this.pB, this.pP, this.pF];   // his TV order: TrendTrades' place (MACD 2m / 1m), Waves, MACD 5m / 7m, RDX PBR Early
    this.drawing = NsbDraw.add({ id: () => 'grp:' + (this.spec ? this.spec.g : this.key), chart: this.main, series: this.candles, el: $(`${key}-main`), bars: () => this.drawBars(), tf: () => 1, fmt: v => v.toFixed(this.dig), days: 'cme' });
    for (const [p, z] of [[this.pA, this.zA], [this.pW, this.zW], [this.pB, this.zB], [this.pP, this.zP], [this.pF, this.zF]]) this.drawing.pane(p, z);
    this.scaleW = 70;
    const level = () => setTimeout(() => {
      const w = Math.max(70, ...[this.main, ...this.panes].map(ch => ch.priceScale('right').width()));
      if (w !== this.scaleW) { this.scaleW = w; for (const ch of [this.main, ...this.panes]) ch.applyOptions({ rightPriceScale: { minimumWidth: w } }); }
    }, 60);
    this.level = level;
    for (const ch of [this.main, ...this.panes]) ch.timeScale().subscribeVisibleLogicalRangeChange(level);
    this.zeros = [this.zA, this.zB, this.zW, this.zP, this.zF];
    for (const z of this.zeros) z.applyOptions({ color: CFG.zero.color, lineWidth: CFG.zero.w });
    this.main.timeScale().subscribeVisibleLogicalRangeChange(r => {
      if (!r) return;
      const pr = this.bars && this.R ? { from: this.posAt(this.mTimeAt(r.from)), to: this.posAt(this.mTimeAt(r.to)) } : r;
      for (const p of this.panes) p.timeScale().setVisibleLogicalRange(pr);
      if (!syncing && this.driver) { const other = this.other(); if (other) other.follow(this, r); }
    });
    for (const ev of ['pointerdown', 'pointerenter', 'wheel', 'touchstart']) el.addEventListener(ev, () => { for (const c of Object.values(cols)) c.driver = c === this; }, { capture: true, passive: true });
    for (const ev of ['pointerdown', 'wheel', 'touchstart']) $(`${key}-main`).addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });
    const all = [{ chart: this.main, series: this.candles, v: j => this.R.c[j] }, { chart: this.pA, series: this.zA, v: () => 0 }, { chart: this.pB, series: this.zB, v: () => 0 },
                 { chart: this.pW, series: this.zW, v: () => 0 }, { chart: this.pP, series: this.zP, v: () => 0 }, { chart: this.pF, series: this.zF, v: () => 0 }];
    for (const self of all) self.chart.subscribeCrosshairMove(p => {
      if (!p.sourceEvent) return;
      const j = p.time === undefined ? null : this.idx(p.time);
      for (const o of all) if (o !== self) { if (j === null) o.chart.clearCrosshairPosition(); else o.chart.setCrosshairPosition(o.v(j), o.chart === this.main ? this.mSec(j) : sec(this.R.t[j]), o.series); }
      this.hover = j; this.legend();
      const other = this.other(); if (other) other.cursorAt(j === null ? null : this.R.t[j]);
    });
    this.all = all;
    this.applyVis();
    el.addEventListener('mouseleave', () => { this.hover = null; this.legend(); const o = this.other(); if (o) o.cursorAt(null); });
  }
  setFormat(dig, mdig) {
    this.dig = dig; this.mdig = mdig;
    const f = d => ({ priceFormat: { type: 'price', precision: d, minMove: Math.pow(10, -d) } });
    for (const s of [this.candles, this.ma1, this.ma2, this.mx, this.mid, this.en]) s.applyOptions(f(dig));
    for (const s of [this.zA, ...this.mA, ...this.sA, this.zB, ...this.mB, ...this.sB, this.qW, this.qM]) s.applyOptions(f(mdig));
  }
  n() { return this.R ? this.R.N : 0; }
  nM() { return this.bars ? this.bars.length : this.n(); }               // the price pane's bars
  mj(b) { return this.bars ? (this.bars[Math.max(0, Math.min(this.bars.length - 1, b))] || {}).j : b; }   // a price-pane bar's minute
  mSec(j) { if (!this.bars) return sec(this.R.t[j]); const B = this.bars; let lo = 0, hi = B.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (B[m].j >= j) hi = m; else lo = m + 1; } return B[lo].tm; }   // the price-pane time of a minute
  mTimeAt(x) { if (!this.bars) return this.timeAt(x); const B = this.bars, n = B.length; if (x >= n - 1) return B[n - 1].tm * 1000 + (x - (n - 1)) * MIN; if (x <= 0) return B[0].tm * 1000 + x * MIN;
    const j = Math.floor(x); return (B[j].tm + (x - j) * (B[j + 1].tm - B[j].tm)) * 1000; }
  mPosAt(t) { if (!this.bars) return this.posAt(t); const B = this.bars, n = B.length, ts = t / 1000; if (ts >= B[n - 1].tm) return n - 1 + (ts - B[n - 1].tm) / 60; if (ts <= B[0].tm) return (ts - B[0].tm) / 60;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m].tm <= ts) lo = m; else hi = m; } return lo + (ts - B[lo].tm) / Math.max(1, B[hi].tm - B[lo].tm); }
  applyVis() {   // every line's on / off from the settings (owner 12/12/2026: "why cant i edit which lines i want in each indicator..i.e. enable disable")
    const M = CFG.magic, A = CFG.macdA, B = CFG.macdB, W = CFG.waves, P = CFG.pbr, FC = CFG.force, v = (s, on) => s.applyOptions({ visible: !!on, lastValueVisible: !!on });
    v(this.ma1, M.show1); v(this.ma2, M.show2); v(this.mx, M.showMax); v(this.mid, M.showMid); v(this.en, M.showEntry);
    A.lines.forEach((x, k) => { v(this.mA[k], x.on); this.sA[k].applyOptions({ visible: x.on && A.sig }); });
    B.lines.forEach((x, k) => { v(this.mB[k], x.on); this.sB[k].applyOptions({ visible: x.on && B.sig }); });
    v(this.qW, B.pbr && B.pbrWave);
    W.pairs.forEach((ps, k) => ps.forEach((p, q) => v(this.wv[k][q], p.on)));
    [2, 1, 0].forEach((k, q) => v(this.aS[q], P.showA[k])); v(this.ncS, P.showNc); P.extra.forEach((x, k) => v(this.xS[k], x.on)); this.goS.applyOptions({ visible: P.goOn });
    for (const k of FKEYS) v(this.fS[k], FC.on && FC.show[k]);
    for (const k of FKEYS) v(this.pcS[k], P.pc[k]);
    if (this.gxl.requestUpdate) this.gxl.requestUpdate();
  }
  tickCounts() {   // trades a minute: a group = its members' trades together; MNQ = contracts traded (its minutes carry no trade count)
    const R = this.R, s = this.spec, n = new Float64Array(R.N);
    if (s.k === 'cme') { const v = new Map(); for (const r of (this.data && this.data.rows) || []) v.set(r.t, r.v); for (const b of NsbLive.bars('MNQ')) if (b.v != null) v.set(b.t, b.v);
      for (let j = 0; j < R.N; j++) n[j] = +v.get(R.t[j]) || 0; }
    else for (const coin of s.c) { const d = H.data.get(coin); if (!d || !d.mins) continue;
      // older minutes (the board's archive) carry no trade count (and their volume is in other units): this coin's median count a minute
      const ns = []; for (const b of d.mins.values()) if (b.n > 0) ns.push(+b.n); ns.sort((x, y) => x - y); const med = ns.length ? ns[ns.length >> 1] : 0;
      for (let j = 0; j < R.N; j++) { const b = d.mins.get(R.t[j]); if (!b) continue; n[j] += b.n != null ? +b.n || 0 : b.v === 0 ? 0 : med; } }
    return n; }
  sizeKey(mode) {   // the setting behind this chart's size box, and its unit (owner 12/12/2026: "the ability to change the range renko candle tick units")
    const g = this.spec ? this.spec.g : '', k = g === 'MNQ' ? 'm' : g === 'XYZ' ? 'x' : 'g';
    if (mode === 'Tick') return { p: { m: 'tkMNQ', x: 'tkXYZ', g: 'tkGrp' }[k], u: k === 'm' ? 'contracts' : 'trades' };
    if (mode === 'Renko') return { p: { m: 'renkoTicks', x: 'renkoXyz', g: 'renkoBp' }[k], u: k === 'g' ? 'bp' : 'ticks' };
    return { p: { m: 'mnqTicks', x: 'xyzTicks', g: 'bp' }[k], u: k === 'g' ? 'bp' : 'ticks' };
  }
  sizeBox() { const m = this.bmode || 'Time', el = $(`${this.key}-bs`); if (!el) return; el.hidden = m === 'Time' || !this.spec; if (m === 'Time' || !this.spec) return;   // (no group yet at start: setGroup calls it again)
    const { p, u } = this.sizeKey(m), inp = $(`${this.key}-bsv`); if (document.activeElement !== inp) inp.value = CFG.bars[p]; $(`${this.key}-bsu`).textContent = u;
    el.title = `${m} size for ${GROUP[this.spec.g]}: ${CFG.bars[p]} ${u}${u === 'ticks' ? ` (${CFG.bars.tick} each)` : ''} - type a new number`; }
  barSize(mode) { const B = CFG.bars, { p, u } = this.sizeKey(mode); if (u === 'ticks') return B[p] * B.tick; if (u === 'bp') return (this.R ? this.R.c[this.R.N - 1] : 100) * B[p] / 10000; return B[p]; }
  setBars(m) { this.bmode = m; setTimeout(() => this.sizeBox(), 0); try { localStorage.setItem(`nsb.grp.bars.${this.key}`, m); } catch (e) {} for (const b of $(`${this.key}-bt`).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.b === m)); this.full = true; this._db = null; this.tick(); }
  closed(i) { return this.R && i < this.R.N - (this.forming ? 1 : 0); }   // states at a candle's close only
  drawBars() { const R = this.R; if (!R) return []; if (this.bars) return this.bars.map(b => ({ time: b.tm * 1000, open: b.o, close: b.c })); if (!this._dw || this._dw.n !== R.N || this._dw.c !== R.c[R.N - 1]) this._dw = { n: R.N, c: R.c[R.N - 1], a: Array.from(R.t, (t, j) => ({ time: t, open: R.o[j], close: R.c[j] })) }; return this._dw.a; }
  dayBars() { if (!this.R) return []; const n = this.nM(); if (!this._db || this._db.n !== n || this._db.b !== !!this.bars) this._db = { n, b: !!this.bars, a: this.bars ? this.bars.map(b => ({ time: b.tm * 1000 })) : Array.from(this.R.t, t => ({ time: t })) }; return this._db.a; }
  idx(ts) { const t = ts * 1000, a = this.R.t; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= t) lo = m; else hi = m - 1; } return a.length ? lo : null; }
  other() { return cols[this.key === 'c1' ? 'c2' : 'c1']; }
  timeAt(x) { const a = this.R.t, n = a.length; if (x >= n - 1) return a[n - 1] + (x - (n - 1)) * MIN; if (x <= 0) return a[0] + x * MIN; const j = Math.floor(x); return a[j] + (x - j) * (a[j + 1] - a[j]); }
  posAt(t) { const a = this.R.t, n = a.length; if (t >= a[n - 1]) return n - 1 + (t - a[n - 1]) / MIN; if (t <= a[0]) return (t - a[0]) / MIN;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m; else hi = m; } return lo + (t - a[lo]) / (a[hi] - a[lo]); }
  follow(src, r) {
    if (!r || !this.R || !src.R || !this.R.N || !src.R.N) return;
    syncing = true;
    try { this.main.timeScale().setVisibleLogicalRange({ from: this.mPosAt(src.mTimeAt(r.from)), to: this.mPosAt(src.mTimeAt(r.to)) }); } catch (e) { /* not drawn yet */ }
    setTimeout(() => { syncing = false; }, 0);
  }
  cursorAt(t) {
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
    const put = (series, fn) => { if (full) { const d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = fn(j); series.setData(d); } else for (let j = from; j < R.N; j++) series.update(fn(j)); };
    const pt = (v, color) => ok(v) ? (color ? { value: v, color } : { value: v }) : {};
    const line = (arr, col) => j => ({ time: T(j), ...pt(arr[j], col ? col(j) : null) });
    const M = CFG.magic, B = CFG.macdB, P = CFG.pbr, W = CFG.waves;
    // the price pane: 1-minute candles, or range / Renko bars with the Magic MA read at each bar's minute
    const bm = this.bmode || 'Time', size = bm === 'Time' ? 0 : this.barSize(bm);
    const wasBars = !!this.bars; this.bars = bm === 'Time' ? null : buildBars(R, bm, size, bm === 'Tick' ? this.tickCounts() : null);
    if (this.bars) { const Bs = this.bars, ml = (arr, col) => Bs.map(b => ({ time: b.tm, ...pt(arr[b.j], col ? col(b.j) : null) }));
      this.candles.setData(Bs.map(b => ({ time: b.tm, open: b.o, high: b.h, low: b.l, close: b.c })));
      this.ma1.setData(ml(R.ma1, j => R.ma1c[j])); this.ma2.setData(ml(R.ma2, j => R.ma2c[j]));
      this.mx.setData(ml(R.mx, j => R.agc[j])); this.mid.setData(ml(R.mid, j => R.agc[j])); this.en.setData(ml(R.en, j => R.agc[j])); }
    else { const fm = full || wasBars, putM = (series, fn) => { if (fm) { const d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = fn(j); series.setData(d); } else for (let j = from; j < R.N; j++) series.update(fn(j)); };
      putM(this.candles, j => ({ time: T(j), open: R.o[j], high: R.h[j], low: R.l[j], close: R.c[j] }));
      putM(this.ma1, line(R.ma1, j => R.ma1c[j])); putM(this.ma2, line(R.ma2, j => R.ma2c[j]));
      putM(this.mx, line(R.mx, j => R.agc[j])); putM(this.mid, line(R.mid, j => R.agc[j])); putM(this.en, line(R.en, j => R.agc[j])); }
    // PBR Early's trend-on / trend-off marks on the price pane (closed candles only)
    const mkB = R.btr ? R.btr.length + ':' + (R.btr.length ? R.btr[R.btr.length - 1].xj : '') : '' + '|' + (R.bflip ? (() => { let h = 0, n = 0; for (let j = 0; j < R.bflip.length; j++) if (R.bflip[j]) { n++; h = (h * 31 + j * (R.bias[j] > 0 ? 1 : 2)) % 1000000007; } return n + ':' + h; })() : '');   // the flips too: they change when late perps arrive
    if (full || this._mkN !== R.N || this.bars || this._mkB !== mkB) { this._mkN = R.N; this._mkB = mkB; const mk = [], seen = new Set();
      for (let j = 1; j < R.N; j++) { if (!this.closed(j)) continue; const a = R.tr[j], b = R.tr[j - 1], tm = this.mSec(j); if (seen.has(tm)) continue;
        if (P.marks && a === 1 && b !== 1) { mk.push({ time: tm, position: 'belowBar', shape: 'arrowUp', color: P.cU, size: 1 }); seen.add(tm); }
        else if (P.marks && a === -1 && b !== -1) { mk.push({ time: tm, position: 'aboveBar', shape: 'arrowDown', color: P.cD, size: 1 }); seen.add(tm); }
        else if (P.offMarks && a === 0 && b !== 0) { mk.push({ time: tm, position: 'aboveBar', shape: 'circle', color: '#8d99ab', size: 0.5 }); seen.add(tm); } }
      if (CFG.bias.on && CFG.bias.marks && R.btr) for (const q of R.btr) { const u = q.d > 0;
        mk.push({ time: this.mSec(q.j), position: u ? 'belowBar' : 'aboveBar', shape: u ? 'arrowUp' : 'arrowDown', color: u ? CFG.bias.up : CFG.bias.dn, size: 1.4, text: CFG.bias.full && CFG.bias.plan === 'B' ? (u ? 'FLIP L' : 'FLIP S') : (u ? 'L' : 'S') + (q.k || '') });
        if (false && q.xj !== undefined) { const w = q.usd > 0; mk.push({ time: this.mSec(q.xj), position: u ? 'aboveBar' : 'belowBar', shape: 'circle', color: w ? '#3FBF7F' : '#E8604C', size: 0.8,
          text: (w ? '+' : '−') + '$' + Math.abs(Math.round(q.usd)).toLocaleString('en-US') + (q.why === '15:35 flat' ? ' flat' : '') }); } }
      if (CFG.bias.on && CFG.bias.marks && R.bflip && !R.btr) for (let j = 0; j < R.N; j++) if (R.bflip[j]) { const u = R.bias[j] > 0;
          mk.push({ time: this.mSec(j), position: u ? 'belowBar' : 'aboveBar', shape: u ? 'arrowUp' : 'arrowDown', color: u ? CFG.bias.up : CFG.bias.dn, size: 1.4, text: u ? 'FLIP L' : 'FLIP S' }); }
      if (CFG.bias.on && CFG.bias.marks && CFG.bias.full && R.bflip && R.btr) { const taken = new Set(R.btr.map(q => q.j));
        for (let j = 0; j < R.N; j++) if (R.bflip[j] && !taken.has(j)) { const u = R.bias[j] > 0;
          mk.push({ time: this.mSec(j), position: u ? 'belowBar' : 'aboveBar', shape: u ? 'arrowUp' : 'arrowDown', color: '#8d99ab', size: 1, text: (em => em >= 930 && em < 1080 ? 'flip (no entries 15:30-18:00)' : !biasWin(em) ? 'flip (outside ' + String(CFG.bias.winFrom).padStart(2, '0') + ':00-' + String(CFG.bias.winTo).padStart(2, '0') + ':00)' : j > 0 && NsbCme.dayNo(R.t[j]) !== NsbCme.dayNo(R.t[j - 1]) ? 'flip (first minute of the CME day)' : 'flip (in a trade)')(etMinOf(R.t[j])) }); } }
      mk.sort((x, y) => x.time - y.time); this.candles.setMarkers(mk); }
    const zero = j => ({ time: T(j), value: 0 });
    for (const z of this.zeros) put(z, zero);
    CFG.macdA.lines.forEach((x, k) => { const m = R.macd[x.tf], s = R.sig[x.tf];
      put(this.mA[k], line(m, j => m[j] >= 0 ? x.up : x.dn)); put(this.sA[k], line(s, j => fade(m[j] >= 0 ? x.up : x.dn, 0.45))); });
    B.lines.forEach((x, k) => { const m = R.macd[x.tf], s = R.sig[x.tf];
      put(this.mB[k], line(m, j => m[j] >= 0 ? x.up : x.dn)); put(this.sB[k], line(s, j => fade(m[j] >= 0 ? x.up : x.dn, 0.45))); });
    W.pairs.forEach((ps, k) => ps.forEach((p, q) => { const a = R.wave[k][q]; if (a) put(this.wv[k][q], line(a, j => a[j] > 0 ? p.up : p.dn)); }));
    // the wave pane's zero line: grey, or (his switch, off) green / red by the first two waves shown
    if (W.zeroOn) { const sh = R.wave.flat().filter(Boolean); if (sh.length > 1) put(this.zW, j => ({ time: T(j), value: 0, color: sh[0][j] > sh[1][j] ? W.zUp : sh[0][j] < sh[1][j] ? W.zDn : CFG.zero.color })); }
    if (B.pbr) {
      put(this.qW, line(R.qW, j => R.qW[j] >= 0 ? B.qWU : B.qWD)); put(this.qM, line(R.qM));
    }
    put(this.goS, line(R.pGo));
    [2, 1, 0].forEach((k, q) => put(this.aS[q], line(R.pA[k], j => R.sk[j] === 1 ? P.u[k] : R.sk[j] === -1 ? P.d[k] : P.ns)));
    put(this.ncS, line(R.pNc));
    if (R.pcl) for (const k of FKEYS) { const a = R.pcl[k], up = CFG.force.up[k], dn = CFG.force.dn[k]; const sr = this.pcS[k], f0 = line(a || [], j => a[j] >= 0 ? up : dn), sig = a ? R.t[0] + ':' + R.N + ':' + (a.findIndex(ok)) : ''; if (!a) { if (sr._sig) { sr.setData([]); sr._sig = ''; } } else if (full || sr._sig !== sig) { const d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = f0(j); sr.setData(d); sr._sig = sig; } else put(sr, f0); }
    P.extra.forEach((x, k) => { const a = R.pX[k]; if (a) put(this.xS[k], line(a, j => a[j] >= 0 ? x.up : x.dn)); else if (full) this.xS[k].setData([]); });
    // a line whose data arrived after the chart's first full draw (the perps load a few seconds after MNQ) is drawn in full, not just its newest point
    if (R.force) for (const k of FKEYS) { const a = R.force[k], up = CFG.force.up[k], dn = CFG.force.dn[k], sr = this.fS[k], sig = a ? R.t[0] + ':' + R.N + ':' + a.findIndex(ok) : '';
      if (!a) { if (full || sr._sig) { sr.setData([]); sr._sig = ''; } }
      else if (full || sr._sig !== sig) { const f0 = line(a, j => a[j] >= 0 ? up : dn), d = new Array(R.N); for (let j = 0; j < R.N; j++) d[j] = f0(j); sr.setData(d); sr._sig = sig; }
      else put(sr, line(a, j => a[j] >= 0 ? up : dn)); }
    // the waves' cross marks (his Waves script's "Dot every cross", and where the fast wave crosses the slow one on a timeframe)
    if (full || this._wN !== R.N) { this._wN = R.N; const out = [];
      W.pairs.forEach((ps, k) => ps.forEach((p, q) => { const a = R.wave[k][q];
        if (a && W.xDots) for (let j = 1; j < R.N; j++) if (this.closed(j) && a[j] * a[j - 1] < 0) out.push({ j, v: 0, k: 'dot', color: a[j] > 0 ? p.up : p.dn });
        if (a && W.xWaves && q === 2) { const fast = R.wave[k][1] || R.wave[k][0]; if (fast) for (let j = 1; j < R.N; j++) { if (!this.closed(j)) continue; const d0 = fast[j - 1] - a[j - 1], d1 = fast[j] - a[j];
          if (d0 * d1 < 0) out.push({ j, v: a[j], k: d1 > 0 ? 'up' : 'dn', color: d1 > 0 ? p.up : p.dn, text: tfName(W.tfs[k]) }); } } }));
      this.wMarks = out; }
    this.drawnN = R.N; this.drawnT0 = R.t[0];
    for (const p of [this.pbox, this.btint, this.bg, this.ribB, this.ribT, this.gxl, this.ptint, this.tags, this.wmk]) if (p.requestUpdate) p.requestUpdate();
    if (this.level) this.level();
    NsbDraw.redraw();
    if (first || (full && !touched)) requestAnimationFrame(() => requestAnimationFrame(() => {
      if (touched && !first) return;
      const o = this.other(), lead = this.key === 'c1' || !o || !o.R, N = this.R.N;
      if (lead) { const r = this.bars ? { from: this.mPosAt(this.R.t[Math.max(0, N - 360)]), to: this.nM() + 4 } : { from: Math.max(0, N - 360), to: N + 4 }; this.main.timeScale().setVisibleLogicalRange(r); if (o && o.R) o.follow(this, r); }
      else this.follow(o, o.main.timeScale().getVisibleLogicalRange());
    }));
    this.legend();
  }
  // the panes' labels: values at the hovered minute, else the newest
  legend() {
    const R = this.R; if (!R || !R.N) return;
    const j = this.hover !== null && this.hover < R.N ? this.hover : R.N - 1;
    const fx = (v, d) => ok(v) ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) : '–';
    const tag = (id, html) => { const e = $(`${this.key}-${id}`); if (e) e.innerHTML = html; };
    const val = (v, col, d) => `<b class="t-v" style="color:${col}">${fx(v, d)}</b>`;
    const M = CFG.magic, B = CFG.macdB, P = CFG.pbr, W = CFG.waves, dg = this.mdig;
    const d0 = (() => { let k = j; const dn = NsbCme.dayNo(R.t[j]); while (k > 0 && NsbCme.dayNo(R.t[k - 1]) === dn) k--; return R.c[k]; })(), chg = (R.c[j] / d0 - 1) * 100;
    $(`${this.key}-sl`).innerHTML = `<span class="px num">${R.c[j].toFixed(this.dig)}</span><span class="num ${chg >= 0 ? 'up' : 'down'}">${fx(chg, 2)}%</span>`;
    // each line a switch: on = its name and value (click to hide), off = dim "+name" (click to show)
    const chip = (path, on, name, col, value) => on ? `<span class="lc" data-l="${path}" title="${name}: click to hide"><i style="color:${col}">${name}</i> ${value}</span>`
      : `<span class="lc off" data-l="${path}" title="${name}: click to show">+${name}</span>`;
    const px = v => `<b class="t-v">${ok(v) ? v.toFixed(this.dig) : '–'}</b>`;
    tag('tm', `<span class="tn">Magic MA ${M.tf}m</span>` + chip('magic.show1', M.show1, `EMA ${M.l1}`, R.ma1c[j], px(R.ma1[j])) + chip('magic.show2', M.show2, `EMA ${M.l2}`, R.ma2c[j], px(R.ma2[j])) +
      chip('magic.showMax', M.showMax, `Max ${M.len}`, R.agc[j], px(R.mx[j])) + chip('magic.showMid', M.showMid, `Mid ${M.len}`, R.agc[j], px(R.mid[j])) + chip('magic.showEntry', M.showEntry, `Entry ${M.len}`, R.agc[j], px(R.en[j])) +
      chip('magic.gxOn', M.gxOn, 'Globex open', M.gxColor, px(R.gx[j])) + chip('magic.pcOn', M.pcOn, 'Prior close', M.pcColor, px(R.refP[j])) +
      (R.bias && !R.btr ? (() => { const Bb = CFG.bias, v = R.bias[Math.min(j, R.N - 1)], cl = v > 0 ? Bb.up : v < 0 ? Bb.dn : '#787b86';
        return chip('bias.tint', Bb.tint, 'sync tint', cl, `<b style="color:${cl}">${v > 0 ? 'ALL LONG' : v < 0 ? 'ALL SHORT' : 'mixed'}</b>`) +
          chip('bias.marks', Bb.marks, 'full flips', '#d1d4dc', `<b class="t-v">${R.bflip ? R.bflip.reduce((a, v) => a + v, 0) : 0}</b> (traded on MNQ only)`); })() : '') +
      (R.bias && R.btr ? (() => { const Bb = CFG.bias, v = R.bias[Math.min(j, R.N - 1)], done = R.btr.filter(q => q.usd !== null), net = done.reduce((a, q) => a + q.usd, 0), w = done.filter(q => q.usd > 0).length, lv = R.btr.find(q => q.live), cl = v > 0 ? Bb.up : v < 0 ? Bb.dn : '#787b86';
        return chip('bias.tint', Bb.tint, 'sync tint', cl, `<b style="color:${cl}">${v > 0 ? 'LONG' : v < 0 ? 'SHORT' : '–'}</b>`) +
          `<span>full flips <b class="t-v">${R.bflip ? R.bflip.reduce((a, v) => a + v, 0) : 0}</b></span>` + (Bb.plan === 'B' ? chip('bias.split', Bb.split, 'split bracket', '#E97132', `${Bb.sQ1}@+${Bb.sTp1} & ${Bb.sQ2}@+${Bb.sTp2}, SL ${Bb.sSl}`) : '') + chip('bias.marks', Bb.marks, Bb.plan === 'B' ? `${Bb.full ? 'full-flip trades' : 'in at sync'}${+Bb.winTo > +Bb.winFrom ? ` ${String(Bb.winFrom).padStart(2, '0')}:00-${String(Bb.winTo).padStart(2, '0')}:00 ET` : ''} (${this.spec.g === 'XYZ' ? 'XYZ100 prices, $ as MNQ: ' : ''}${Bb.split ? `${Bb.sQ1} MNQ +${Bb.sTp1} & ${Bb.sQ2} MNQ +${Bb.sTp2}, SL ${Bb.sSl} pts = +$${Bb.sTp1 * Bb.sQ1 * Bb.bPv} / +$${Bb.sTp2 * Bb.sQ2 * Bb.bPv} / −$${Bb.sSl * (+Bb.sQ1 + +Bb.sQ2) * Bb.bPv}` : `${Bb.bQty} MNQ, TP ${+(Bb.bTp / (Bb.bPv * Bb.bQty)).toFixed(2)} / SL ${+(Bb.bSl / (Bb.bPv * Bb.bQty)).toFixed(2)} pts = +$${Bb.bTp} / −$${Bb.bSl}`})` : `1m MACD trades${Bb.per ? `, first ${Bb.per} a trend` : ''} (TP ${Bb.tp} / SL ${Bb.sl} pts, 1 NQ)`, '#d1d4dc', `<b class="t-v">${done.length} · ${w} won · <span style="color:${net >= 0 ? '#3FBF7F' : '#E8604C'}">${net >= 0 ? '+' : '−'}$${Math.abs(Math.round(net)).toLocaleString('en-US')}</span>${lv ? ` · open ${lv.d > 0 ? 'L' : 'S'} ${lv.pts >= 0 ? '+' : ''}${lv.pts.toFixed(2)} pts` : ''}</b>`); })() : '') +
      (B.states ? `<span>Set 1 <b style="color:${R.set1[j] ? B.tier[R.set1[j]] : '#787b86'}">${TIER_NAME[R.set1[j]]}</b></span><span>Set 2 <b style="color:${R.set2[j] ? B.tier[R.set2[j]] : '#787b86'}">${TIER_NAME[R.set2[j]]}</b></span>` : ''));
    const macTag = (Q, base) => `<span class="tn">MACD</span>` + Q.lines.map((x, k) => { const m = R.macd[x.tf][j]; return chip(`${base}.lines.${k}.on`, x.on, tfName(x.tf), x.up, val(m, m >= 0 ? x.up : x.dn, dg)); }).join('') +
      chip(`${base}.sig`, Q.sig, 'signals', '#8d99ab', '');
    tag('ta', macTag(CFG.macdA, 'macdA'));
    tag('tb', macTag(B, 'macdB') + (B.pbr ? chip('macdB.pbrWave', B.pbrWave, 'wave 1m', B.qWU, val(R.qW[j], R.qW[j] >= 0 ? B.qWU : B.qWD, dg)) : ''));
    tag('tw', `<span class="tn">Waves · ${this.unit}</span>` + W.pairs.map((ps, k) => ps.map((p, q) => { const a = R.wave[k][q];
      return chip(`waves.pairs.${k}.${q}.on`, p.on, `${tfName(W.tfs[k])} ${p.f}/${p.s}`, p.up, a ? val(a[j], a[j] > 0 ? p.up : p.dn, 1) : '…'); }).join('')).join('') +
      chip('waves.xDots', W.xDots, '0-cross dots', '#8d99ab', '') + chip('waves.xWaves', W.xWaves, 'wave crosses', '#8d99ab', ''));
    { const FC = CFG.force, F_ = R.force || {};
      tag('tf', `<span class="tn">Force</span>` + FKEYS.map(k => { const on = FC.show[k], a = F_[k], v = a ? a[j] : NaN, col = ok(v) && v < 0 ? FC.dn[k] : FC.up[k];
        if (!on) return `<span class="lc off" data-f="${k}" title="${FNAME_[k]}: click to add">+${FNAME_[k]}</span>`;
        return `<span class="lc" data-f="${k}" title="${FNAME_[k]}: click to hide"><i style="color:${col}">${FNAME_[k]}</i> <b class="t-v" style="color:${col}">${ok(v) ? (v > 0 ? '+' : '') + v.toFixed(0) : a ? '–' : '…'}</b></span>`; }).join('')); }
    const nm = P.preset === 'Early' ? ['1m', '3m', '5m'] : P.preset === 'Custom' ? P.cTfs.map(tfName) : ['1m', '2m', '3m'];
    tag('tp', `<span class="tn">RDX PBR Early</span>` + FKEYS.map(k => { const a = R.pcl && R.pcl[k], v = a ? a[j] : NaN, col = ok(v) && v < 0 ? CFG.force.dn[k] : CFG.force.up[k];
        return chip(`pbr.pc.${k}`, P.pc[k], `${FNAME_[k]} %`, col, a ? val(v, col, 2) : '…'); }).join('') +
      chip('pbr.showNc', P.showNc, 'this chart % chg', P.nc, val(R.pNc[j], P.nc, 3)) +
      [0, 1, 2].map(k => chip(`pbr.showA.${k}`, P.showA[k], nm[k], R.sk[j] === 1 ? P.u[k] : R.sk[j] === -1 ? P.d[k] : P.ns, val(R.pA[k][j], R.sk[j] === 1 ? P.u[k] : R.sk[j] === -1 ? P.d[k] : P.ns, 3))).join('') +
      P.extra.map((x, k) => { const a = R.pX[k]; return chip(`pbr.extra.${k}.on`, x.on, tfName(x.tf), a && a[j] < 0 ? x.dn : x.up, a ? val(a[j], a[j] >= 0 ? x.up : x.dn, 3) : ''); }).join('') +
      chip('pbr.goOn', P.goOn, 'Globex open', P.go, val(R.pGo[j], P.go, 3)) +
      `<span>trend <b style="color:${R.tr[j] > 0 ? P.cU : R.tr[j] < 0 ? P.cD : '#8d99ab'}">${R.tr[j] > 0 ? 'UP' : R.tr[j] < 0 ? 'DOWN' : 'off'}</b></span>` +
      `<span>look <b style="color:${R.aln[j] > 0 ? P.cU : R.aln[j] < 0 ? P.cD : '#8d99ab'}">${R.aln[j] > 0 ? 'LONG' : R.aln[j] < 0 ? 'SHORT' : '–'}</b></span>`);
  }
}
const TIER_NAME = { 3: 'Strong bull', 2: 'Bull', 1: 'Weak bull', 0: 'Mixed', '-1': 'Weak bear', '-2': 'Bear', '-3': 'Strong bear' };

// ---- MNQ: the board's saved CME days + the VPS live stream (as the RDX tab) ----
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
  const want = [...new Set([...Object.values(cols).filter(c => c.spec).flatMap(c => c.spec.c), ...forceCoins()])].sort(), key = want.join();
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
    const fz = forceCoins().includes(r.s); for (const c of Object.values(cols)) if (c.spec && (fz || c.spec.c.includes(r.s))) c.tick();
  };
  ws.onclose = () => setTimeout(() => { if (H.ws === ws) { H.subs = ''; hlStream(); } }, 3000);
}
setInterval(() => { if (H.ws && H.ws.readyState === WebSocket.OPEN) H.ws.send('{"method":"ping"}'); }, 30000);
// ---- the groups (the Groups page's nightly review: data/convergence/groups.json) ------------------------------------------------
const G = { names: [], asof: '' };
async function loadGroups() {
  const j = await (await fetch('data/convergence/groups.json', { cache: 'no-cache' })).json();
  G.names = (j.names || []).filter(x => x.coin && GROUP[x.group]); G.asof = j.asof || '';
}
const members = g => g === 'MNQ' || g === 'XYZ' ? [] : G.names.filter(x => x.group === g).sort((a, b) => b.sync - a.sync);

// ---- a slot: its group, loaded and drawn (throttled to ~3 a second, board rule 02/12/2026) --------------------------------------
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (timer) return; const w = Math.max(0, due - Date.now()); timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, w); }; };
const SLOT_KEY = k => `nsb.grp.slot.${k}`;
Object.assign(Column.prototype, {
  async setGroup(g, save = true) {
    // MNQ / XYZ100: their Force pane shows the LEADERS' force on their own minutes (owner 12/12/2026: "on the mnq chart - add just the
    // leaders data for force")
    const ms = members(g), spec = g === 'MNQ' ? { k: 'cme', s: 'MNQ', g, c: [] } : g === 'XYZ' ? { k: 'hl', g, c: ['xyz:XYZ100'] } : { k: 'hl', g, c: ms.map(x => x.coin) };
    this.spec = spec; this.R = null; this.drawnN = 0; this.minute = 0; this.ver = (this.ver || 0) + 1; this.fmtSet = false; this.unit = 'bp';
    const v = this.ver;
    if (save) try { localStorage.setItem(SLOT_KEY(this.key), g); } catch (e) {}
    for (const b of $(`${this.key}-grp`).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.g === g));
    setTimeout(() => this.sizeBox(), 0);
    $(`${this.key}-list`).textContent = ms.length ? `${ms.length} · ` + ms.map(x => x.tk).join(' ') : GROUP_TIP[g];
    $(`${this.key}-list`).title = !ms.length ? GROUP_TIP[g] : `${GROUP_TIP[g]}. Equal-weight composite of their Hyperliquid perps from 100 (review of ${G.asof}):\n` + ms.map(x => `${x.tk} ${x.sync.toFixed(3)}`).join(', ');
    $(`${this.key}-note`).textContent = 'Loading…';
    for (const s of [this.candles, this.ma1, this.ma2, this.mx, this.mid, this.en, ...this.zeros, ...this.mA, ...this.sA, ...this.mB, ...this.sB, this.qW, this.qM, ...this.wv.flat(), this.goS, ...this.aS, this.ncS, ...Object.values(this.fS), ...Object.values(this.pcS), ...this.xS]) s.setData([]); this.wMarks = [];
    if (spec.k === 'hl' && !spec.c.length) { $(`${this.key}-note`).textContent = 'No names in this group tonight'; return; }
    try {
      if (spec.k === 'cme') { const d = await cmeLoad('MNQ'); if (v !== this.ver) return; this.data = d; this.fmtSet = true; this.unit = 'ticks'; this.setFormat(2, 4); }
      for (let i = 0; i < spec.c.length; i += 6) await Promise.all(spec.c.slice(i, i + 6).map(c => hlFetch(c).catch(() => null)));
      if (v !== this.ver) return;
      hlStream();
    } catch (e) { $(`${this.key}-note`).textContent = 'Could not load: ' + e.message; return; }
    $(`${this.key}-note`).textContent = '';
    this.full = true; this.first = true; this.tick();
  },
  build() {
    const s = this.spec; if (!s) return null;
    const S = s.k === 'cme' ? (this.data ? cmeSeries('MNQ', this.data) : null) : hlSeries(s.c);
    if (S && !this.fmtSet) { this.fmtSet = true; this.setFormat(2, 4); }
    return S;
  },
});
const ticks = new WeakMap();
Column.prototype.tick = function () {
  if (!ticks.has(this)) ticks.set(this, calm(() => {
    const S = this.build(); if (!S || S.t.length <= S.n1) return;
    const R = compute(S), lastT = R.t[R.N - 1];
    if (!this._fc || this._fc.t !== lastT || this._fc.n !== R.N) this._fc = { t: lastT, n: R.N, f: forceLines(S, this.spec.g === 'MNQ' || this.spec.g === 'XYZ' ? this.spec.g : null, CFG.bias.on ? BIASK : null) };
    else this._fc.f.step(S);   // the newest minute with the newest prices
    R.force = this._fc.f;
    R.pcl = pcLines(S, this.spec.g === 'MNQ' || this.spec.g === 'XYZ' ? this.spec.g : null, R, CFG.bias.on ? BIASK : null);
    if (CFG.bias.on) { if (this.spec.g === 'MNQ') { const cur = NsbLive.cur('MNQ'); biasTrades(R, R.N - (cur && cur.t === lastT ? 1 : 0)); } else biasTrades(R, R.N - (lastT + MIN > Date.now() ? 1 : 0), this.spec.g === 'XYZ'); }   // owner 12/12/2026: trades on XYZ100 too, same rule and bracket in points else { R.bias = null; R.btr = null; }
    { const ri = cmeRefIdx(S.t, S.n1); R.refP = Float64Array.from(ri, r => r >= 0 ? S.c[r] : NaN); }   // the prior CME close, as the % lines
    if (lastT !== this.minute) { this.full = true; this.minute = lastT; }   // a new minute: everything again (the closed states too)
    const cur = this.spec.k === 'cme' ? NsbLive.cur('MNQ') : null, forming = this.spec.k === 'cme' ? !!cur && cur.t === lastT : lastT + MIN > Date.now();
    if (this.first) { this.first = false; this.R = null; }
    this.draw(R, forming);
  }, 330));
  ticks.get(this)();
};

// ---- Settings: every input of his four scripts, the ones he has switched off too (owner 12/12/2026: "keep the option for me to
// select other time settings or ema / wave settings which are currently disabled as well") --------------------------------------
const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const set = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
function settingsForm() {
  const f = (p, label, type, opts) => ({ p, label, type: type || (typeof get(CFG, p) === 'boolean' ? 'bool' : typeof get(CFG, p) === 'number' ? 'num' : /^#|^rgba?\(/.test(get(CFG, p)) ? 'color' : 'text'), opts });
  const lines = (base, n) => Array.from({ length: n }, (_, i) => [f(`${base}.${i}.on`, `Line ${i + 1}`), f(`${base}.${i}.tf`, 'timeframe (min)'), f(`${base}.${i}.up`, 'above 0'), f(`${base}.${i}.dn`, 'below 0')]);
  const S = [];
  S.push(['Every pane', [[f('zero.color', '0 line colour'), f('zero.w', '0 line width')],
    [f('bars.mnqTicks', 'Range: MNQ ticks'), f('bars.xyzTicks', 'XYZ100 ticks'), f('bars.tick', 'tick size'), f('bars.bp', 'groups (bp)')],
    [f('bars.renkoTicks', 'Renko: MNQ ticks'), f('bars.renkoXyz', 'XYZ100 ticks'), f('bars.renkoBp', 'groups (bp)')],
    [f('bars.tkMNQ', 'Tick bars: MNQ contracts a bar'), f('bars.tkXYZ', 'XYZ100 trades'), f('bars.tkGrp', 'groups (members\' trades together)')]]]);
  S.push(['MNQ bias + 1m MACD trades (MNQ chart)', [[f('bias.on', 'tint the bias'), f('bias.marks', 'mark the trades'), f('bias.up', 'long colour'), f('bias.dn', 'short colour'), f('bias.alpha', 'tint strength')],
    [f('bias.tint', 'sync tint'), f('bias.full', 'full flips only'), f('bias.plan', 'plan (A / B)'), f('bias.per', 'A: trades a trend (0 = all)'), f('bias.tp', 'target (pts)'), f('bias.sl', 'stop (pts)'), f('bias.pv', '$ a point (NQ 20)'), f('bias.fee', 'fee a round trip ($)'), f('bias.slip', 'slippage a market fill (ticks)')],
    [f('bias.bQty', 'B: micros'), f('bias.bPv', 'B: $ a point a micro'), f('bias.bFee', 'B: fee a micro ($)'), f('bias.bTp', 'B: target ($)'), f('bias.bSl', 'B: stop ($)'), f('bias.sQ1', 'split: micros at target 1'), f('bias.sTp1', 'split: target 1 (pts)'), f('bias.sQ2', 'split: micros at target 2'), f('bias.sTp2', 'split: target 2 (pts)'), f('bias.sSl', 'split: stop (pts)'), f('bias.winFrom', 'entries from (ET hour)'), f('bias.winTo', 'entries until (ET hour, 24 = midnight)')]]]);
  S.push(['Price · RDX Magic MA', [[f('magic.tf', 'EMA timeframe (min)'), f('magic.l1', 'EMA 1'), f('magic.l2', 'EMA 2'), f('magic.l5', 'colour against EMA'), f('magic.w', 'width')],
    [f('magic.len', 'Max / Mid / Entry: EMA length'), f('magic.max', 'Max TFs (min)', 'list'), f('magic.mid', 'Mid TFs', 'list'), f('magic.entry', 'Entry TFs', 'list')],
    [f('magic.showMax', 'Max line'), f('magic.showMid', 'Mid line'), f('magic.showEntry', 'Entry line'), f('magic.aw', 'their width')],
    [f('magic.up', 'EMA up'), f('magic.upRev', 'up, falling'), f('magic.down', 'down'), f('magic.flat', 'flat')],
    [f('magic.gxOn', 'Globex open line'), f('magic.gxColor', 'colour'), f('magic.gxW', 'width')],
    [f('magic.pcOn', 'Prior close line'), f('magic.pcColor', 'colour'), f('magic.pcW', 'width')]]]);
  S.push(['Pane 1 · MACD (TrendTrades\' place)', [[f('macdA.w', 'MACD width'), f('macdA.sig', 'signal lines')], ...lines('macdA.lines', CFG.macdA.lines.length)]]);
  S.push(['Pane 2 · RDX MTF EMA Waves', [[...CFG.waves.tfs.map((x, k) => f(`waves.tfs.${k}`, `TF ${k + 1} (min)`)), f('waves.widths.0', 'width A'), f('waves.widths.1', 'B'), f('waves.widths.2', 'C')],
    [f('waves.xDots', 'a dot at every 0 cross'), f('waves.xWaves', 'mark where the fast wave crosses 21/47')],
    ...CFG.waves.pairs.flatMap((ps, k) => ps.map((p, q) => [f(`waves.pairs.${k}.${q}.on`, `TF ${k + 1} ${'ABC'[q]}`), f(`waves.pairs.${k}.${q}.f`, 'fast EMA'), f(`waves.pairs.${k}.${q}.s`, 'slow EMA'), f(`waves.pairs.${k}.${q}.up`, 'above'), f(`waves.pairs.${k}.${q}.dn`, 'below')])),
    [f('waves.zeroW', 'zero width'), f('waves.zeroOn', 'colour the zero line by the first two waves'), f('waves.zUp', 'above'), f('waves.zDn', 'below')]]]);
  S.push(['Pane 3 · RDX MACD MTF Cross', [[f('macdB.w', 'MACD width'), f('macdB.sig', 'signal lines'), f('macdB.sigW', 'signal width')], ...lines('macdB.lines', CFG.macdB.lines.length),
    [f('macdB.states', 'trend states on the price pane'), f('macdB.s1.a', 'Set 1 MACDs', 'list'), f('macdB.s1.ref', 'Set 1 MACD + signal'), f('macdB.s2.a', 'Set 2 MACDs', 'list'), f('macdB.s2.ref', 'Set 2 MACD + signal')],
    [f('macdB.bgFrom', 'background tint from', 'sel', ['Set 1', 'Set 2', 'Off']), f('macdB.bgTransp', 'transparency'), f('macdB.ribbons', 'ribbons')],
    [f('macdB.pbr', 'PBR marks in this pane'), f('macdB.pbrWave', 'wave line'), f('macdB.pbrLr', 'LinReg'), f('macdB.pbrE1', 'EMA'), f('macdB.pbrE2', 'EMA'), f('macdB.pbrTfA', 'TF A'), f('macdB.pbrTfB', 'TF B')]]]);
  S.push(['Pane 4 · RDX PBR Early', [[f('pbr.preset', 'settings', 'sel', ['Early', 'Original lines, reset removed', 'Custom']), f('pbr.cTfs', 'Custom TFs', 'list'), f('pbr.cLr', 'LinReg'), f('pbr.cLn', 'length'), f('pbr.cE1', 'EMA'), f('pbr.cE2', 'then EMA')],
    [f('pbr.conf', 'closes in a row to turn on'), f('pbr.fan', 'fan: N bars ago'), f('pbr.band', 'trend band'), f('pbr.marks', 'trend-on marks'), f('pbr.offMarks', 'trend-off marks')],
    [f('pbr.tint', 'tint (long / short look)'), f('pbr.tW', 'wave TF'), f('pbr.tE', 'EMA 8/21 TF'), f('pbr.tMa', 'MACD TFs'), f('pbr.tMb', ''), f('pbr.mZero', 'MACD 0', 'sel', ['True zero', 'Signal line']), f('pbr.mSg', 'signal length')],
    [f('pbr.u.0', 'Fast stacked long'), f('pbr.d.0', 'short'), f('pbr.u.1', 'Middle long'), f('pbr.d.1', 'short'), f('pbr.u.2', 'Slow long'), f('pbr.d.2', 'short'), f('pbr.ns', 'not stacked')],
    [f('pbr.nc', '% change'), f('pbr.go', 'Globex open'), f('pbr.cU', 'up'), f('pbr.cD', 'down'), f('pbr.w', 'average width'), f('pbr.ncW', '% change width'), f('pbr.goW', 'Globex width')]]]);
  S.push(['Pane 5 · Force Index', [[f('force.on', 'show the pane'), f('force.tfs', 'MACD timeframes (min)', 'list'), f('force.look', 'improving: against N min ago'), f('force.w', 'width')],
    FKEYS.flatMap(k => [f(`force.show.${k}`, FNAME_[k]), f(`force.up.${k}`, 'above 0'), f(`force.dn.${k}`, 'below 0')])]]);
  S[5][1].push(CFG.pbr.extra.flatMap((x, k) => [f(`pbr.extra.${k}.on`, `Extra ${k + 1}`), f(`pbr.extra.${k}.tf`, 'TF (min)'), f(`pbr.extra.${k}.up`, 'above 0'), f(`pbr.extra.${k}.dn`, 'below 0')]));
  S[5][1].push([f('pbr.goOn', 'Globex open line (PBR pane)')]);
  S[5][1].push([...FKEYS.map(k => f(`pbr.pc.${k}`, `${FNAME_[k]} % change`)), f('pbr.pcW', 'their width')]);
  return S;
}
function settingsOpen() {
  const pop = $('setPop'), body = $('setBody'), draft = clone(CFG), S = settingsForm();
  const hex = v => /^#[0-9a-f]{6}/i.test(v) ? v.slice(0, 7) : (() => { const m = String(v).match(/\d+/g); return m ? '#' + m.slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('') : '#888888'; })();
  const input = x => { const v = get(draft, x.p), id = 'set_' + x.p.replace(/\./g, '_');
    const lab = x.label ? `<span>${x.label}</span>` : '';
    if (x.type === 'bool') return `<label class="sf b">${lab}<input type="checkbox" id="${id}" data-p="${x.p}" data-t="bool"${v ? ' checked' : ''}></label>`;
    if (x.type === 'color') return `<label class="sf">${lab}<input type="color" id="${id}" data-p="${x.p}" data-t="color" value="${hex(v)}"></label>`;
    if (x.type === 'sel') return `<label class="sf">${lab}<select id="${id}" data-p="${x.p}" data-t="sel">${x.opts.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`;
    if (x.type === 'list') return `<label class="sf">${lab}<input type="text" id="${id}" data-p="${x.p}" data-t="list" value="${v.join(', ')}" size="14"></label>`;
    return `<label class="sf">${lab}<input type="number" id="${id}" data-p="${x.p}" data-t="num" value="${v}" min="1" step="1" style="width:64px"></label>`; };
  body.innerHTML = S.map(([name, rows]) => `<details${name.startsWith('Price') ? ' open' : ''}><summary>${name}</summary>${rows.map(r => `<div class="sr">${r.map(input).join('')}</div>`).join('')}</details>`).join('');
  body.onchange = e => { const el = e.target, p = el.dataset.p; if (!p) return;
    const t = el.dataset.t, v = t === 'bool' ? el.checked : t === 'num' ? +el.value : t === 'list' ? el.value.split(/[ ,]+/).map(Number).filter(x => x > 0) : el.value;
    if (t === 'num' && !(v > 0)) return; set(draft, p, v); };
  $('setCancel').onclick = () => { pop.hidden = true; };
  $('setReset').onclick = () => { try { localStorage.removeItem(CFG_KEY); } catch (e) {} location.reload(); };
  $('setGo').onclick = () => { CFG = draft; saveCfg(); location.reload(); };
  pop.hidden = false;
}

// ---- pane layout: order and minimised panes, the same on both charts, kept in this browser ----
const PANES = [['main', 'Price', 3602], ['pa', 'MACD 2m / 1m', 909], ['pw', 'Waves', 835], ['pb', 'MACD MTF', 767], ['pp', 'RDX PBR Early', 1000], ['pf', 'Force', 900]];
const LAY_KEY = 'nsb.grp.panes';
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
  // the time axis under the lowest open pane only
  const last = [...LAY.order].reverse().find(id => !LAY.min[id]);
  for (const c of Object.values(cols)) for (const [id, ch] of [['main', c.main], ['pa', c.pA], ['pw', c.pW], ['pb', c.pB], ['pp', c.pP], ['pf', c.pF]]) ch.applyOptions({ timeScale: { visible: id === last || id === 'main' } });
}
function paneCtl(k) {
  for (const [id, name] of PANES) {
    const el = $(`${k}-${id}`), d = document.createElement('div'); d.className = 'pctl';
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
  for (const k of ['c1', 'c2']) { const btn = $(`${k}-max`); const on = b.dataset.solo === k; btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? '⤡' : '⤢'; }
  for (const c of Object.values(cols)) if (c.R) c.full = true;
}

async function start() {
  NsbDraw.setup({ key: 'nsb.grp.draw', extra: true, when: ms => { const z = zp(ms); return `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm}`; } });
  cols.c1 = new Column('c1'); cols.c2 = new Column('c2');
  const board = $('board'), split = $('split');
  const setW = p => { p = Math.max(15, Math.min(85, p)); board.style.setProperty('--w1', `${p}fr`); board.style.setProperty('--w2', `${100 - p}fr`); try { localStorage.setItem('nsb.grp.split', String(p)); } catch (e) {} };
  { let p = 50; try { p = +localStorage.getItem('nsb.grp.split') || 50; } catch (e) {} setW(p); }
  split.addEventListener('pointerdown', e => {
    e.preventDefault(); try { split.setPointerCapture(e.pointerId); } catch (x) {} split.classList.add('drag');
    const r = board.getBoundingClientRect(), mv = ev => setW((ev.clientX - r.left) / r.width * 100);
    const up = () => { split.removeEventListener('pointermove', mv); split.classList.remove('drag'); };
    split.addEventListener('pointermove', mv); split.addEventListener('pointerup', up, { once: true }); split.addEventListener('pointercancel', up, { once: true });
  });
  split.addEventListener('dblclick', () => setW(50));
  const tzSeg = $('tzSeg'), tzPaint = () => { for (const b of tzSeg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tz === TZ)); };
  tzSeg.addEventListener('click', e => { const z = e.target.dataset.tz; if (!z || z === TZ) return; TZ = z; try { localStorage.setItem('nsb.rdx.tz', z); } catch (x) {}
    tzPaint(); for (const c of Object.values(cols)) for (const ch of [c.main, ...c.panes]) { const o = chartOpts(true, true); ch.applyOptions({ timeScale: { tickMarkFormatter: o.timeScale.tickMarkFormatter }, localization: o.localization }); } });
  tzPaint();
  { const fmtOf = tz => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: tz });
    const fET = fmtOf('America/New_York'), fIST = fmtOf('Asia/Kolkata');
    const part = (f, d) => { const o = {}; for (const p of f.formatToParts(d)) o[p.type] = p.value; return { date: `${o.weekday} ${o.day} ${o.month}`, time: `${o.hour}:${o.minute}:${o.second}` }; };
    const tk_ = () => { const d = new Date(), et = part(fET, d), ist = part(fIST, d), m = TZ === 'IST' ? ist : et, o = TZ === 'IST' ? et : ist, on = TZ === 'IST' ? 'ET' : 'IST';
      $('clock').innerHTML = `<span class="cd">${m.date}</span><b class="num">${m.time}</b><small>${TZ}</small><span class="co num">${o.date === m.date ? '' : o.date + ' '}${o.time} ${on}</span>`; };
    tk_(); setInterval(tk_, 1000); tzSeg.addEventListener('click', tk_); }
  $('setBtn').addEventListener('click', settingsOpen);
  paneCtl('c1'); paneCtl('c2'); layout();
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('setPop').hidden) { $('setPop').hidden = true; return; } if (board.dataset.solo) solo(null); });
  for (const k of ['c1', 'c2']) {
    $(`${k}-grp`).addEventListener('click', e => { const g = e.target.dataset.g; if (g && (!cols[k].spec || cols[k].spec.g !== g)) cols[k].setGroup(g); });
    $(`${k}-max`).addEventListener('click', () => solo(k));
    { let m = 'Time'; try { m = localStorage.getItem(`nsb.grp.bars.${k}`) || 'Time'; } catch (e) {} cols[k].bmode = ['Time', 'Range', 'Renko', 'Tick'].includes(m) ? m : 'Time';
      for (const b of $(`${k}-bt`).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.b === cols[k].bmode));
      $(`${k}-bt`).addEventListener('click', e => { const m2 = e.target.dataset.b; if (m2 && m2 !== cols[k].bmode) cols[k].setBars(m2); });
      cols[k].sizeBox();
      $(`${k}-bsv`).addEventListener('change', e => { const v = +e.target.value, c = cols[k]; if (!(v > 0)) { c.sizeBox(); return; }
        CFG.bars[c.sizeKey(c.bmode).p] = v; saveCfg(); for (const o of Object.values(cols)) { o.full = true; o._db = null; o.sizeBox(); if (o.spec) o.tick(); } }); }
  }
  NsbStatus.add('Hyperliquid', () => { const open = H.ws && H.ws.readyState === WebSocket.OPEN;
    return { state: open ? (Date.now() - H.wsLast < 2 * MIN ? 'live' : 'quiet') : 'reconnecting', last: H.wsLast, price: H.wsLast }; });
  NsbLive.start('VPS live stream (CME)', () => Object.values(cols).some(c => c.spec && c.spec.k === 'cme') ? ['MNQ'] : [], () => ({ want: ['MNQ'] }));
  NsbLive.on((kind, sym) => { for (const c of Object.values(cols)) if (c.spec && c.spec.k === 'cme' && (!sym || sym === 'MNQ')) c.tick(); });
  await Promise.all([loadGroups(), futIndex(), NsbLive.ready(2500)]);
  const saved = (k, d) => { try { const g = localStorage.getItem(SLOT_KEY(k)); if (GROUP[g]) return g; } catch (e) {} return d; };
  await Promise.all([cols.c1.setGroup(saved('c1', 'S'), false), cols.c2.setGroup(saved('c2', 'N'), false)]);
  ensureForce();
  $('loading').hidden = true;
  setTimeout(() => { const a = cols.c1, r = a.R && a.main.timeScale().getVisibleLogicalRange(); if (r) cols.c2.follow(a, r); }, 600);
  setInterval(() => { for (const c of Object.values(cols)) if (c.spec) c.tick(); }, 15000);   // a quiet market: its forming minute closes anyway
}
window.addEventListener('DOMContentLoaded', () => { start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.NsbGrp = { compute, cols, H, G, get CFG() { return CFG; } };
})();
