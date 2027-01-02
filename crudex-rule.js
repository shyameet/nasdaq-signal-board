/* Indra Quant Signal Board: CrudeX (owner 02/01/2027: "is it possible to make a similar one for other symbols...like say heating oil using crude",
   "and then a CrudeX", trading 1 HO). The ChipsX rule (rdxwave-starts.js) read on crude instead of six chips: the same marks, open lines, indicators,
   once a turn; the 3 Line filter on crude and on heating oil. Crude is MCL, the futures, so the candles stop at 17:00 New York and go on at 18:00.
   This file takes the place of window.RdxStarts on its pages: the same names, so rdxwave.js and chipsx.js need to know nothing of it.
   The minutes: the board's daily files (data/futures/1m) and live.js, contract changes smoothed (rolls.js). Nothing here is a trade signal. */
(() => {
'use strict';
const C = window.RdxStarts, X = window.RdxWaveCalc, CME = window.NsbCme, MIN = 60000, LONG = 4990, LEAD = 'MCL', PAIR = ['MCL', 'HO'];
// crude's own news besides the US releases: the weekly EIA report, Wednesday 10:30, in these weeks Thursday 12:00 (eia.gov, read 2 Jan 2027)
const LATE = ['2026-11-12', '2027-01-21', '2027-02-18', '2027-06-03', '2027-07-08', '2027-09-09', '2027-10-14'], early = k => LATE.includes(CME.next(k));
function event(t, k) { const m = (t - CME.open(k)) / MIN, w = new Date(k + 'T00:00:00Z').getUTCDay(), at = LATE.includes(k) ? 1080 : w === 3 && !early(k) ? 990 : -99; return m >= at && m < at + 30 ? 'EIA crude report' : C.event(t, k); }

const FILES = new Map(), A = { name: 'CrudeX', all: [], lines: [], setup: [], lines3: [], setup3: [], went: C.went, event, session: C.session, ends: C.ends, NEWS: C.NEWS, need: 17, now: null, on: null,
  about: `Where a crude move is beginning: crude moved 3 times as far as usual in 3 minutes, marked when the minute closes. E: within 30 minutes after an open, the weekly EIA crude report or a scheduled US release (dates known to ${C.NEWS.until}). NE: any other time. Hollow: undone before it doubled.\n\nCrudeX: a setup mark (below) with the day and the continuous line of crude, and of heating oil, on the same side of 0 (continuous: from 3.5 days before), only the first a turn of the 4, 5, 7 and 9 minute signal lines, none from 15:35 New York. Its trades are on the CrudeX page.\n\nSetup: the first mark after crude crosses every open line of the day, with every indicator on that side of 0.\nLines: the same without the indicators.\nAll: every mark.\n\nNot a trade signal.` };
const get = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const keysTo = (now, n) => { const o = []; for (let k = CME.key(now); o.length < n; k = CME.prev(k)) if (C.session(k)) o.unshift(k); return o; };
async function load() {
  const [j] = await Promise.all([get('data/futures/1m/index.json'), NsbRolls.load()]), from = new Date(CME.open(keysTo(Date.now(), A.need)[0])).toISOString().slice(0, 10), all = ((Array.isArray(j) ? j : j.dates) || []).map(String).sort().filter(d => d >= from), last = all.slice(-2);
  await Promise.all(all.map(async d => { if (FILES.has(d) && !last.includes(d)) return; const f = await get(`data/futures/1m/${d}.json`); FILES.set(d, Object.fromEntries(PAIR.map(s => [s, f[s] || []]))); }));
}
function minutes(s, now) {   // closed minutes only, oldest first
  const by = new Map(); for (const f of FILES.values()) for (const [t, o, h, l, c] of f[s]) by.set(t * 1000, { t: t * 1000, o, h, l, c }); for (const b of window.NsbLive ? NsbLive.bars(s) : []) if (b.c > 0) by.set(b.t, { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c });
  return X.clean(NsbRolls.adjust(s, [...by.values()].filter(b => b.t + MIN <= now).sort((a, b) => a.t - b.t)), now).rows;
}
const before = (a, t) => { let lo = 0, hi = a.length - 1; if (!a.length || a[0].t > t) return NaN; while (lo < hi) { const q = (lo + hi + 1) >> 1; if (a[q].t <= t) lo = q; else hi = q - 1; } return Math.log(a[lo].c); };   // the last price at t
function work() {
  const now = Date.now(), K = keysTo(now, A.need), S = PAIR.map(s => minutes(s, now)), L0 = S[0]; if (!L0.length) return;
  const M = new Map(L0.map(b => [b.t, b.c])), B = new Map(L0.map(b => [b.t, b])), top = L0[L0.length - 1].t, rows = [], day = []; let p = null;
  K.forEach(k => { for (let t = CME.open(k); t < C.ends(k) && t <= top; t += MIN) { const b = B.get(t); if (!p && !b) continue; rows.push(b ? { ...b } : { t, o: p.c, h: p.c, l: p.c, c: p.c }); p = b || p; day.push(k); } });
  const n = rows.length; if (!n) return; const all = C.calc([M], K, Math.min(now, top + MIN)); for (const m of all) m.ev = event(m.t, m.k);
  const F = [1, 4, 5, 7, 9].map(tf => X.macd(X.candles(rows, tf, CME))), last = (H, i) => { let k = H.of[i]; return H.end[k] > rows[i].t + MIN ? k - 1 : k; }, four = [], turn = new Int32Array(n), lines = {}, at = new Map(all.map(m => [m.t + '|' + m.side, m])); let side = 0, nth = 0;
  for (let i = 0; i < n; i++) { const s = F.slice(1).map(H => H.s[last(H, i)]), v = s.every(x => x > 0) ? 1 : s.every(x => x < 0) ? -1 : 0; four.push(s); if (v && v !== side) { side = v; nth++; } turn[i] = nth; }
  for (const z of X.sessions(rows, CME)) if (z.q !== X.SES[5]) (lines[z.k] || (lines[z.k] = [])).push(z);
  const zero = (i, g) => F.every(H => { const k = last(H, i); return k >= 0 && H.s[k] * g > 0 && (H.tf === 4 || H.tf === 7 || H.m[k] * g > 0); }), past = new Int8Array(n), out = { lines: [], setup: [] }, st = { arm: {}, zero: {}, gap: {} };
  const three = t => { const d = CME.day0(t) - MIN, c = t - LONG * MIN; return S.map(a => { const v = before(a, t); return { day: Math.exp(v - before(a, d)) - 1, cont: Math.exp(v - before(a, c)) - 1 }; }); };
  for (const g of [1, -1]) { let arm = { lines: false, setup: false }, prev = false;
    for (let i = 0; i < n; i++) {
      if (!i || day[i] !== day[i - 1]) { arm = { lines: false, setup: false }; prev = false; }
      const Z = (lines[day[i]] || []).filter(z => z.t0 <= rows[i].t), on = Z.length > 0 && Z.every(z => (rows[i].c - z.v) * g > 0); if (on && !prev) arm.lines = arm.setup = true; if (!on) arm.lines = arm.setup = false; prev = on; if (on) past[i] = g;
      const m = on && (arm.lines || arm.setup) && at.get(rows[i].t + '|' + g); if (!m) continue; m.turn = turn[i]; m.agree = three(m.t).every(z => z.day * z.cont > 0);
      if (arm.lines) { out.lines.push(m); arm.lines = false; } if (arm.setup && zero(i, g)) { out.setup.push(m); arm.setup = false; }
    }
    st.arm[g] = arm; }
  for (const l of ['lines', 'setup']) { out[l].sort((a, b) => a.t - b.t); A[l] = out[l]; A[l + '3'] = C.once(out[l].filter(m => m.agree)); } A.all = all;
  const z = n - 1, k = day[z], Z = (lines[k] || []).filter(y => y.t0 <= rows[z].t); for (const g of [1, -1]) { st.zero[g] = zero(z, g); st.gap[g] = Z.length ? Math.max(...Z.map(y => (y.v - rows[z].c) * g)) : 0; }
  A.now = { ...st, t: rows[z].t, k, c: rows[z].c, past: past[z], four: four[z], turn: turn[z], lines: Z.map(y => ({ name: y.q[0], col: y.q[1], v: y.v })), three: three(rows[z].t), jump: all.jump || 0 };
  A.day = q => { const r = []; for (let i = 0; i < n; i++) if (day[i] === q) r.push({ ...rows[i], past: past[i], four: four[i] }); return { rows: r, lines: (lines[q] || []).map(y => ({ name: y.q[0], col: y.q[1], solid: !y.q[2], t: y.t0, v: y.v })) }; };
  if (A.on) A.on();
}
A.day = () => null;
let wait = 0; const soon = ms => { if (!wait) wait = setTimeout(() => { wait = 0; try { work(); } catch (e) { console.error(e); } }, ms); };
A.start = async () => {
  for (let w = 5000; ; w = Math.min(60000, w * 2)) { try { await load(); break; } catch (e) { await new Promise(r => setTimeout(r, w)); } }
  work(); setInterval(() => load().then(work).catch(() => {}), 10 * MIN); const next = () => setTimeout(() => { soon(0); next(); }, MIN - Date.now() % MIN + 1500); next();
  if (window.NsbLive) NsbLive.on((kind, s) => { if (kind !== 'tick' && (!s || PAIR.includes(s))) soon(800); });
};
window.RdxStarts = A;
})();
