/* Indra Quant Signal Board: the Convergence engine (owner 02/12/2026, chat "RDX DeepSeek").

   A line-by-line port of the lab's Backtest/mnq_pull/convergence.py (rdx-quant-lab), checked against it on saved nights
   by convergence_test.html. Pure functions, no page code. Needs cme.js (NsbCme: the CME trading day, 17:00 Chicago).

   His rules: Globex only (18:00 -> 09:29 ET); MACD(12, 26) on 1m, 5m, 7m, 9m against its zero line; the 5m EMA 8 / 21 / 47
   stack; the side of the Globex open; coffee = stand aside. Every higher-timeframe value is read LIVE at each 1-minute
   close: the bar still forming is rebuilt from the last closed bar's EMA and the current price (as his panes have read
   since 17/11), bars counted from the CME open.
   Mine, shown on the page as settings: the board's weight on MNQ's side >= 70%; DEVELOPING = the stack + MNQ's and the
   board's 7m and 9m; CONFIRMED = all four lines on both.
   RDX PBR (Strategies/RDX_Pullback_Reversal.pine, his settings 02/12 = the script's defaults) on MNQ's 1-minute bars.

   NsbConv.run(input) -> per MNQ minute: side, stack, MNQ and board MACD signs and values, the composite, W, the state
   ('A' confirmed up, 'a' developing up, 'B' / 'b' down, '0' coffee, '_' outside Globex), onsets and RDX PBR.
     input = { mnq: [{ t, o, h, l, c }] (ms UTC, sorted), grid0: ms of the perps' first minute, perps: { name: Float64Array
               of closes, one per minute from grid0, NaN before a market lists }, names: [...], weights: { name: share } }
*/
(() => {
'use strict';
const MIN = 60000, TFS = [1, 5, 7, 9], W_MIN = 0.70, GLOBEX_MIN = 930;   // 18:00 -> 09:30 ET (his study's window)
const SESSION_MIN = 1380;   // 18:00 -> 17:00 ET, the whole CME day: the board's pages run all day (owner 02/12/2026: "Run all day")

// pandas ewm(alpha = 2 / (n + 1), adjust = False): seeded with the first value; leading NaNs stay NaN
function ema(x, n) {
  const a = 2 / (n + 1), o = new Float64Array(x.length); let s = NaN;
  for (let i = 0; i < x.length; i++) { const v = x[i]; if (!isNaN(v)) s = isNaN(s) ? v : a * v + (1 - a) * s; o[i] = s; }
  return o;
}
// the bar each minute belongs to, on the CME clock (bars of tf minutes from the 17:00 Chicago open)
function barCodes(t, tf) {
  const codes = new Int32Array(t.length); let prev = null, k = -1;
  for (let i = 0; i < t.length; i++) {
    const d0 = NsbCme.day0(t[i]), key = NsbCme.dayNo(t[i]) * 100000 + Math.floor((t[i] - d0) / MIN / tf);
    if (key !== prev) { k++; prev = key; }
    codes[i] = k;
  }
  return codes;
}
const CODES = new WeakMap();   // t array -> { tf: codes }
function codesOf(t, tf) { let m = CODES.get(t); if (!m) { m = {}; CODES.set(t, m); } return m[tf] || (m[tf] = barCodes(t, tf)); }
// the forming EMA(n) of tf-minute bars at every minute: alpha x price + (1 - alpha) x the last CLOSED bar's EMA
function forming(t, c, tf, n) {
  const a = 2 / (n + 1), codes = codesOf(t, tf), nb = codes.length ? codes[codes.length - 1] + 1 : 0;
  const close = new Float64Array(nb); for (let i = 0; i < t.length; i++) close[codes[i]] = c[i];
  const e = new Float64Array(nb); let s = NaN; for (let b = 0; b < nb; b++) { const v = close[b]; if (!isNaN(v)) s = isNaN(s) ? v : a * v + (1 - a) * s; e[b] = s; }
  const out = new Float64Array(t.length);
  for (let i = 0; i < t.length; i++) out[i] = codes[i] === 0 ? NaN : a * c[i] + (1 - a) * e[codes[i] - 1];
  return out;
}
const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);   // NaN -> 0
function macd(t, c, tf) { const f = forming(t, c, tf, 12), s = forming(t, c, tf, 26), o = new Float64Array(t.length); for (let i = 0; i < t.length; i++) o[i] = f[i] - s[i]; return o; }
function stack(e8, e21, e47, i) { return e8[i] > e21[i] && e21[i] > e47[i] ? 1 : e8[i] < e21[i] && e21[i] < e47[i] ? -1 : 0; }
// the composite: a log level from 1-minute log returns, averaged over the names trading that minute (equal weight)
function composite(perps, names, n) {
  const out = new Float64Array(n); let lvl = 0;
  for (let i = 1; i < n; i++) {
    let s = 0, k = 0;
    for (const nm of names) { const p = perps[nm]; if (!p) continue; const a = p[i - 1], b = p[i]; if (a > 0 && b > 0) { s += Math.log(b) - Math.log(a); k++; } }
    if (k) lvl += s / k; out[i] = lvl;
  }
  return out;
}
// Pine ta.linreg(y, L, 0): the least-squares line through the last L bars, valued at the current bar
function linregEnd(y, L) {
  const o = new Float64Array(y.length).fill(NaN), sx = L * (L - 1) / 2, sxx = (L - 1) * L * (2 * L - 1) / 6;
  for (let i = L - 1; i < y.length; i++) {
    let sy = 0, sxy = 0; for (let k = 0; k < L; k++) { const v = y[i - L + 1 + k]; sy += v; sxy += k * v; }
    const b = (L * sxy - sx * sy) / (L * sxx - sx * sx), a = (sy - b * sx) / L; o[i] = a + b * (L - 1);
  }
  return o;
}
// RDX PBR on MNQ's 1-minute bars (his settings: the trend zone is +-16 MNQ points)
const PBR = { fast: 1, slow: 63, sm: 6, zone: 16, lr: 27, e1: 27, e2: 34, look: 2 };
const CHIP_ZONE_PCT = 0.157;   // owner approved 02/12: his +-16 matched to the chips by time in zone (64% outside both)
function pbr(m, P = PBR) {
  const n = m.length, t = new Float64Array(n), c = new Float64Array(n), o = new Float64Array(n);
  for (let i = 0; i < n; i++) { t[i] = m[i].t; c[i] = m[i].c; o[i] = m[i].o; }
  return pbrCore(t, c, o, () => P.zone, P);
}
// on the chip composite's minute grid: its candle opens at the previous minute's close; zone = +-0.157% of its level
function pbrChip(t, lvl, pct = CHIP_ZONE_PCT) {
  const o = new Float64Array(lvl.length); for (let i = 0; i < lvl.length; i++) o[i] = i ? lvl[i - 1] : lvl[0];
  return pbrCore(t, lvl, o, i => pct / 100 * lvl[i], PBR);
}
function pbrCore(t, c, o, zoneAt, P) {
  const n = c.length;
  const ef = ema(c, P.fast), es = ema(c, P.slow), d = new Float64Array(n); for (let i = 0; i < n; i++) d[i] = ef[i] - es[i];
  const osc = ema(d, P.sm), trend = new Int8Array(n); for (let i = 0; i < n; i++) { const z = zoneAt(i); trend[i] = osc[i] > z ? 1 : osc[i] < -z ? -1 : 0; }
  const nc = new Float64Array(n); let ref = c[0];
  for (let i = 0; i < n; i++) { if (i && NsbCme.dayNo(t[i]) !== NsbCme.dayNo(t[i - 1])) ref = c[i - 1]; nc[i] = (c[i] / ref - 1) * 100; }
  const avg = ema(ema(linregEnd(nc, P.lr), P.e1), P.e2);
  const pbl = new Uint8Array(n), pbs = new Uint8Array(n);
  for (let i = 1; i < n; i++) { pbl[i] = nc[i] < avg[i] && avg[i] > avg[i - 1] ? 1 : 0; pbs[i] = nc[i] > avg[i] && avg[i] < avg[i - 1] ? 1 : 0; }
  const within = p => { const w = new Uint8Array(n); for (let i = 0; i < n; i++) for (let k = 0; k <= P.look && k <= i; k++) if (p[i - k]) { w[i] = 1; break; } return w; };
  const inL = within(pbl), inS = within(pbs), arrow = new Int8Array(n);
  let armL = true, armS = true;
  for (let i = 0; i < n; i++) {
    if (pbl[i] && (i === 0 || !pbl[i - 1])) armL = true;
    if (pbs[i] && (i === 0 || !pbs[i - 1])) armS = true;
    const up = c[i] > o[i] && i > 0 && c[i - 1] < o[i - 1], dn = c[i] < o[i] && i > 0 && c[i - 1] > o[i - 1];
    if (trend[i] === 1 && inL[i] && up && armL) { arrow[i] = 1; armL = false; }
    else if (trend[i] === -1 && inS[i] && dn && armS) { arrow[i] = -1; armS = false; }
  }
  return { osc, trend, nc, avg, pbl, pbs, arrow };
}

function run(input) {
  const m = input.mnq, n = m.length, names = input.names, w = input.weights || {}, WIN = input.windowMin || GLOBEX_MIN;   // the minutes a state is worked out for
  const t = new Float64Array(n), c = new Float64Array(n);
  for (let i = 0; i < n; i++) { t[i] = m[i].t; c[i] = m[i].c; }
  // MNQ: session, side of the Globex open, Globex minutes, its MACDs and 5m stack
  const day = new Int32Array(n), first = new Int32Array(n), mos = new Int32Array(n);
  for (let i = 0; i < n; i++) { day[i] = NsbCme.dayNo(t[i]); first[i] = i && day[i] === day[i - 1] ? first[i - 1] : i; mos[i] = Math.round((t[i] - NsbCme.day0(t[i])) / MIN); }
  const side = new Int8Array(n), glob = new Uint8Array(n);
  for (let i = 0; i < n; i++) { side[i] = sgn(c[i] - m[first[i]].o); glob[i] = mos[i] < WIN ? 1 : 0; }
  const mm = {}, mmPct = {};
  for (const tf of TFS) { const v = macd(t, c, tf); mm[tf] = Int8Array.from(v, sgn); mmPct[tf] = Float64Array.from(v, (x, i) => x / c[i] * 100); }
  const me = [8, 21, 47].map(k => forming(t, c, 5, k)), st = new Int8Array(n); for (let i = 0; i < n; i++) st[i] = stack(me[0], me[1], me[2], i);
  // the board: the perps' minute grid, the composite and its lines, W
  const g0 = input.grid0, gn = Math.max(0, ...names.map(nm => (input.perps[nm] || []).length));
  const gt = new Float64Array(gn); for (let j = 0; j < gn; j++) gt[j] = g0 + j * MIN;
  const pos = Int32Array.from(t, x => Math.max(-1, Math.min(gn - 1, Math.floor((x - g0) / MIN))));
  const comp = composite(input.perps, names, gn), lvl = Float64Array.from(comp, Math.exp);
  const cm = {}, cmPct = {};
  for (const tf of TFS) { const v = macd(gt, comp, tf); cm[tf] = Int8Array.from(pos, p => (p >= 0 ? sgn(v[p]) : 0)); cmPct[tf] = Float64Array.from(pos, p => (p >= 0 ? v[p] * 100 : NaN)); }
  const ceG = [8, 21, 47].map(k => forming(gt, lvl, 5, k)), cst = new Int8Array(n);
  let wt = names.map(nm => w[nm] || 0); if (!wt.some(x => x > 0)) wt = names.map(() => 1);
  const W = new Float64Array(n), anchorOf = i => Math.min(gn - 1, Math.floor((t[first[i]] - MIN - g0) / MIN));
  const compLvl = new Float64Array(n), ce = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    const p = pos[i], a = anchorOf(i);
    if (p < 0) { W[i] = 0; compLvl[i] = NaN; continue; }
    let on = 0, den = 0;
    names.forEach((nm, j) => { const s = input.perps[nm]; if (!s || a < 0) return; const lv = s[p], an = s[a]; if (!(lv > 0) || !(an > 0)) return; den += wt[j]; if (sgn(lv - an) === side[i]) on += wt[j]; });
    W[i] = den > 0 ? on / den : 0;
    const k = a >= 0 ? lvl[a] / 100 : lvl[p] / 100;
    compLvl[i] = lvl[p] / k; for (let q = 0; q < 3; q++) ce[q][i] = ceG[q][p] / k;
    cst[i] = ceG[0][p] > ceG[1][p] && ceG[1][p] > ceG[2][p] ? 1 : ceG[0][p] < ceG[1][p] && ceG[1][p] < ceG[2][p] ? -1 : 0;
  }
  // the ladder
  const dev = new Int8Array(n), conf = new Int8Array(n), c0 = new Int8Array(n), state = new Array(n);
  for (let i = 0; i < n; i++) {
    const d = side[i];
    const isDev = d !== 0 && st[i] === d && mm[7][i] === d && mm[9][i] === d && cm[7][i] === d && cm[9][i] === d && W[i] >= W_MIN;
    const isConf = isDev && mm[1][i] === d && mm[5][i] === d && cm[1][i] === d && cm[5][i] === d;
    dev[i] = isDev ? d : 0; conf[i] = isConf ? d : 0;
    c0[i] = d !== 0 && st[i] === d && TFS.every(tf => mm[tf][i] === d) ? d : 0;
    state[i] = !glob[i] ? '_' : isConf ? (d > 0 ? 'A' : 'B') : isDev ? (d > 0 ? 'a' : 'b') : '0';
  }
  const onsets = (s, lv) => { const out = [];
    for (let i = 0; i < n; i++) {
      if (!s[i] || !glob[i] || mos[i] === WIN - 1) continue;
      const fresh = i === 0 || s[i] !== s[i - 1] || day[i] !== day[i - 1] || t[i] - t[i - 1] !== MIN;
      if (fresh) out.push({ i, t: t[i], d: s[i], lv });
    }
    return out; };
  // RDX PBR on the chips, on their own minute grid, read at MNQ's minutes
  const G = pbrChip(gt, lvl), at = (arr, Cls) => Cls.from(pos, p => (p >= 0 ? arr[p] : 0));
  const cpbr = { nc: at(G.nc, Float64Array), avg: at(G.avg, Float64Array), trend: at(G.trend, Int8Array), pbl: at(G.pbl, Uint8Array),
                 pbs: at(G.pbs, Uint8Array), arrow: new Int8Array(n) };
  for (let i = 0; i < n; i++) { const p = pos[i]; if (p >= 0 && G.arrow[p] && (i === 0 || pos[i - 1] !== p)) cpbr.arrow[i] = G.arrow[p]; }
  return { n, t, side, glob, mos, day, mm, mmPct, me, stack: st, comp: compLvl, ce, cstack: cst, cm, cmPct, W, dev, conf, c0, state,
           onsets: onsets(conf, 'C').concat(onsets(dev, 'D')).sort((x, y) => x.i - y.i), c0onsets: onsets(c0, 'G'), pbr: pbr(m), cpbr };
}

window.NsbConv = { run, ema, forming, macd, composite, linregEnd, pbr, pbrChip, TFS, W_MIN, GLOBEX_MIN, SESSION_MIN, CHIP_ZONE_PCT };
})();
