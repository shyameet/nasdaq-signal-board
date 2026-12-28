/* The 45 / 9 / 3 MACD signal-zero rule carried on in the browser from the watcher's last status (same steps as the watcher's sz_core.py; checked against it minute by minute).
   run(v, bars): v = one market of state.json, bars = 1-minute candles {t: ms, o, h, l, c} oldest first, the last one forming. Returns the market as it is now. */
(function (g) {
'use strict';
const ok = v => typeof v === 'number' && isFinite(v), K = { 3: 3, 9: 9, 45: 45 };
const val = (x, c) => { const a = x[0] + (c - x[0]) * 2 / 13, b = x[1] + (c - x[1]) * 2 / 27, s = x[2] + (a - b - x[2]) * 2 / 10; return [a, b, s]; };
function run(v0, bars, mk, now) {      // mk = { tick, tp, sl } (ticks); now = ms
  const v = { ...v0, tf: {}, tail: [], sig: 0 }, T = v.tf; for (const k in v0.tf) T[k] = v0.tf[k].slice(); let al = v0.al, pos = v0.pos ? { ...v0.pos } : null, last = v0.price, prev = null, fb = null;
  const from = T[1][4] === null ? T[1][3] : T[1][3] - 60, endOf = (t, n) => { let so = v0.so, sc = v0.sc; while (t >= sc) { so += 86400; sc += 86400; } return t < so ? so + n * 60 : Math.min(so + (Math.floor((t - so) / (n * 60)) + 1) * n * 60, sc); };
  const m = k => T[k][0] - T[k][1], chk = d => ({ 45: m(45) * d > 0 && T[45][2] * d > 0 && (m(45) - T[45][2]) * d > 0, 9: T[9][2] * d > 0 }), all = d => { const c = chk(d); return c[45] && c[9]; }, side = () => all(1) ? 1 : all(-1) ? -1 : 0;
  const commit = k => { [T[k][0], T[k][1], T[k][2]] = val(T[k], T[k][4]); T[k][4] = null; };
  const clock = t => { for (;;) {       // close every candle that ended by t, in time order, the higher ones first
    const E = Object.keys(T).filter(k => T[k][4] !== null && T[k][3] <= t); if (!E.length) return; const e = Math.min(...E.map(k => T[k][3])), due = k => T[k][4] !== null && T[k][3] === e; let mark = 0;
    for (const k of [45, 9]) if (due(k)) commit(k); al = side();
    if (due(3)) { const was = T[3][2]; commit(3); if (al && was * al <= 0 && T[3][2] * al > 0) mark = al; }
    if (due(1)) { commit(1); fb = null; const z = T[3][4] === null ? T[3][2] : val(T[3], T[3][4])[2], b = prev; if (b) v.tail.push([Math.round((b.t / 1000 - v0.so) / 60), ...[b.o, b.h, b.l, b.c].map(x => Math.round(x / mk.tick)), z / mk.tick, al]); }
    if (mark && !pos && e > v0.so && e < v0.flat) { v.sig = e; v.sigSide = mark; pos = { side: mark, t: e, entry: last, target: last + mark * mk.tp * mk.tick, stop: last - mark * mk.sl * mk.tick, flat: v0.flat }; } } };
  for (const b of bars) {
    const t = b.t / 1000; if (t < from || !ok(b.c)) continue; clock(t);
    if (pos && t >= pos.t) { const u = pos.side > 0; if (t >= pos.flat || (u ? b.l <= pos.stop || b.h >= pos.target : b.h >= pos.stop || b.l <= pos.target)) pos = null; }
    T[1][3] = t + 60; T[1][4] = b.c; for (const k in K) { T[k][3] = endOf(t, K[k]); T[k][4] = b.c; } last = b.c; prev = fb = b;
  }
  clock((now - 1200) / 1000);
  const cnt = o => Object.values(o).filter(Boolean).length, a = side(), sd = a || (cnt(chk(1)) - cnt(chk(-1)) || ((m(45) > 0) + (T[45][2] > 0) + (m(45) - T[45][2])) - ((m(45) < 0) + (T[45][2] < 0) - (m(45) - T[45][2])) ) >= 0 ? a || 1 : -1;
  const x = now / 1000, open = x >= v0.so && x < v0.flat, z = T[3][4] === null ? T[3] : val(T[3], T[3][4]), saw = T[3][2] * sd <= 0, nowx = T[3][4] !== null && z[2] * sd > 0; al = a;
  v.al = al; v.saw = saw; v.done = false; v.pos = pos; v.price = last; v.t = x; v.side = sd; v.checks = chk(sd); v.n = cnt(v.checks); v.m1 = z[2]; v.trigger = (T[3][1] * 25 / 27 - T[3][0] * 11 / 13 - 4 * T[3][2]) / (2 / 13 - 2 / 27); v.open = open;
  v.fb = fb ? [fb.t / 1000, fb.o, fb.h, fb.l, fb.c] : null; v.stage = pos ? 'trade' : !open ? 'closed' : !al ? 'wait' : saw ? (nowx ? 'crossing' : 'ready') : 'trend'; return v;
}
g.SigZero = { run };
})(typeof window === 'undefined' ? globalThis : window);
