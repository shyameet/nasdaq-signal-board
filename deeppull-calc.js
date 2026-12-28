/* The MACD deep pullback rule carried on in the browser from the watcher's last status (same steps as the watcher's mb_core.py; checked against it minute by minute).
   run(v, bars): v = one market of state.json, bars = 1-minute candles {t: ms, o, h, l, c} oldest first, the last one forming. Returns the market as it is now. */
(function (g) {
'use strict';
const ok = v => typeof v === 'number' && isFinite(v), K = { 5: 5, 7: 7, 9: 9 };
const val = (x, c) => { const a = x[0] + (c - x[0]) * 2 / 13, b = x[1] + (c - x[1]) * 2 / 27, s = x[2] + (a - b - x[2]) * 2 / 10; return [a, b, s]; };
function run(v0, bars, mk, now) {      // mk = { tick, tp, sl } (ticks); now = ms
  const v = { ...v0, tf: {}, tail: [], sig: 0 }, T = v.tf; for (const k in v0.tf) T[k] = v0.tf[k].slice(); let { al, saw, done } = v0, pos = v0.pos ? { ...v0.pos } : null, last = v0.price;
  const from = T[1][4] === null ? T[1][3] : T[1][3] - 60, endOf = (t, n) => { let so = v0.so, sc = v0.sc; while (t >= sc) { so += 86400; sc += 86400; } return t < so ? so + n * 60 : Math.min(so + (Math.floor((t - so) / (n * 60)) + 1) * n * 60, sc); };
  const side = () => { const L = [5, 7, 9].map(k => [T[k][0] - T[k][1], T[k][2]]); return L.every(([m, s]) => m > 0 && m > s) ? 1 : L.every(([m, s]) => m < 0 && m < s) ? -1 : 0; };
  const shut = (e, b) => {                // the 1m candle that ended at e, then the higher ones that ended with it
    const was = T[1][0] - T[1][1]; [T[1][0], T[1][1], T[1][2]] = val(T[1], T[1][4]); T[1][4] = null; const m = T[1][0] - T[1][1], a = side(); let mark = 0;
    if (a !== al) { al = a; saw = done = false; } if (a) { if (saw && !done && m * a > 0 && was * a <= 0) { done = true; mark = a; } if (m * a < 0) saw = true; }
    if (b) v.tail.push([Math.round((b.t / 1000 - v0.so) / 60), ...[b.o, b.h, b.l, b.c].map(x => Math.round(x / mk.tick)), m / mk.tick, a]);
    if (mark && !pos && e > v0.so && e < v0.flat) { v.sig = e; v.sigSide = mark; pos = { side: mark, t: e, entry: last, target: last + mark * mk.tp * mk.tick, stop: last - mark * mk.sl * mk.tick, flat: v0.flat }; }
  };
  const highs = e => { for (const k in K) if (T[k][4] !== null && T[k][3] <= e) { [T[k][0], T[k][1], T[k][2]] = val(T[k], T[k][4]); T[k][4] = null; } };
  let prev = null, fb = null;
  for (const b of bars) {
    const t = b.t / 1000; if (t < from || !ok(b.c)) continue;
    if (T[1][4] !== null && T[1][3] <= t) { const e = T[1][3]; shut(e, prev); highs(e); } highs(t);
    if (pos && t >= pos.t) { const u = pos.side > 0; if (t >= pos.flat || (u ? b.l <= pos.stop || b.h >= pos.target : b.h >= pos.stop || b.l <= pos.target)) pos = null; }
    T[1][3] = t + 60; T[1][4] = b.c; for (const k in K) { T[k][3] = endOf(t, K[k]); T[k][4] = b.c; } last = b.c; prev = fb = b;
  }
  if (T[1][4] !== null && T[1][3] * 1000 + 1200 <= now) { const e = T[1][3]; shut(e, prev); highs(e); fb = null; }
  const c = k => { const x = T[k]; return x[0] - x[1]; }, chk = sd => ({ 5: c(5) * sd > 0 && (c(5) - T[5][2]) * sd > 0, 7: c(7) * sd > 0 && (c(7) - T[7][2]) * sd > 0, 9: c(9) * sd > 0 && (c(9) - T[9][2]) * sd > 0 }), cnt = o => Object.values(o).filter(Boolean).length;
  const a = side(), rank = q => cnt(chk(q)) * 10 + [5, 7, 9].filter(k => c(k) * q > 0).length, sd = a || (rank(1) >= rank(-1) ? 1 : -1), f = T[1][4] === null ? T[1] : val(T[1], T[1][4]), nowx = T[1][4] !== null && (f[0] - f[1]) * sd > 0, x = now / 1000, open = x >= v0.so && x < v0.flat;
  if (a !== al) { al = a; saw = done = false; }
  v.al = al; v.saw = saw; v.done = done; v.pos = pos; v.price = last; v.t = x; v.side = sd; v.checks = chk(sd); v.n = cnt(v.checks); v.m1 = f[0] - f[1]; v.trigger = (T[1][1] * 25 / 27 - T[1][0] * 11 / 13) / (2 / 13 - 2 / 27); v.open = open;
  v.fb = fb ? [fb.t / 1000, fb.o, fb.h, fb.l, fb.c] : null; v.stage = pos ? 'trade' : !open ? 'closed' : !al ? 'wait' : done ? 'used' : saw ? (nowx ? 'crossing' : 'ready') : 'trend'; return v;
}
g.DeepPull = { run };
})(typeof window === 'undefined' ? globalThis : window);
