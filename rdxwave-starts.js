/* Indra Quant Signal Board: where a chip move is beginning (owner 02/01/2027: "point me to a place on the chips chart when the move is
   beginning", "mark that point of time on the mnq chart", "mark on chart as E and NE").
   A mark = six chips together (each counts the same) moved, in the last 3 minutes, 3 times as far as they usually do in 3 minutes of that
   New York hour (the middle size of each of the 10 sessions before, and the middle of those). Known when the minute closes. A new mark the
   same way only after 30 minutes without such a move; the other way at once. Only while the CME trades.
   Strict (owner 02/01/2027: "how about making these moves more stringent"): 6 times as far, and every one of the six the same way by at least
   its own usual. Fewer marks, more of them part of a big move, but later in it; how often a move goes on stays about half.
   Lines and Setup (owner 02/01/2027: "like the first move after price on chips crossing the day open and other open lines and all indicators
   above their 0 and mirror for short"): after the six chips together cross above every open line there is so far that day (Globex, Japan,
   London, US pre-market, New York), only the first mark up; the mirror for down. Setup: and the 1, 5 and 9 minute MACD with their signals, and
   the 4 and 7 minute signal lines, are all above 0 too (below for down), each by its last closed candle.
   + 3 Line (owner 02/01/2027: "no entry if the continuous and the day are in opposite halfs"): the same, without the marks where XYZ100, the Top 5
   or the chips have the day's % (from 18:00 New York) and the continuous % (from 4,990 minutes earlier, as the 3 Line chart starts) on
   opposite sides of 0; and only the first of those a turn (owner, the same day: "we will only trade once per turn...turn is the 4 signal lines
   indicator"): a turn starts when the 4, 5, 7 and 9 minute signal lines have all arrived on the other side of 0.
     E   within 30 minutes after the Globex, Japan, London, US pre-market or New York open, or after a scheduled US release (NEWS below)
     NE  any other time
   The minutes: the board's daily files (data/1m), then Hyperliquid itself; this browser keeps the finished days. Nothing here is a trade signal. */
(() => {
'use strict';
const MIN = 60000, H = 60 * MIN, DAY = 24 * H, API = 'https://api.hyperliquid.xyz/info', CME = window.NsbCme;
const COINS = ['NVDA', 'AMD', 'AVGO', 'MU', 'INTC', 'TSM'].map(c => 'xyz:' + c), MORE = ['XYZ100', 'AAPL', 'MSFT', 'AMZN', 'GOOGL'].map(c => 'xyz:' + c), EVERY = [...COINS, ...MORE], LONG = 4990, W = 3, TIMES = 3, HARD = 6, QUIET = 30, BACK = 30, AFTER = 30, PAST = 10, LEAST = 5;
const SHUT = new Set(['2026-12-25', '2027-01-01', '2027-03-26', '2027-12-24']);   // no CME session
const NYSE = new Set(['2026-11-26', '2027-01-18', '2027-02-15', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25']);   // no New York stock session; the CME stops at 13:00
const HALF = new Set(['2026-11-27', '2026-12-24', '2027-11-26']);   // the CME stops at 13:15
// scheduled US releases, New York time (BLS, BEA, Census, ISM and Federal Reserve calendars, read 2 Jan 2027; they run to the end of March 2027).
// Weekly jobless claims are added every Thursday at 08:30.
const NEWS = { until: '2027-03-31', '08:30': {
  CPI: '2026-11-10 2026-12-10 2027-01-13 2027-02-11 2027-03-10', Jobs: '2026-11-06 2026-12-04 2027-01-08 2027-02-05 2027-03-05', PPI: '2026-11-13 2026-12-15 2027-01-14 2027-02-12 2027-03-12',
  'Retail sales': '2026-11-17 2026-12-16 2027-01-15 2027-02-17 2027-03-16', GDP: '2026-10-29 2026-11-25 2026-12-23 2027-01-28 2027-02-25 2027-03-31' },
  '10:00': { ISM: '2026-11-02 2026-11-04 2026-12-01 2026-12-03 2027-01-05 2027-01-07 2027-02-01 2027-02-03 2027-03-01 2027-03-03' },
  '14:00': { Fed: '2026-10-28 2026-12-09 2027-01-27 2027-03-17', 'Fed minutes': '2026-11-18 2026-12-30 2027-02-17' } };
const LDN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' });
const mid = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : NaN; };
const session = k => { const w = new Date(k + 'T00:00:00Z').getUTCDay(); return w > 0 && w < 6 && !SHUT.has(k); };
const ends = k => CME.open(k) + (NYSE.has(k) ? 19 * H : HALF.has(k) ? 19.25 * H : 23 * H);   // counted from 18:00 New York

// the event minute t belongs to ('' if none); k: its trading day
function event(t, k) {
  const o = CME.open(k), m = (t - o) / MIN, ny = !NYSE.has(k), lon = Date.parse(k + 'T08:00:00Z') - (+LDN.format(Date.parse(k + 'T12:00:00Z')) - 12) * H, inn = (a, b) => a >= b && a < b + AFTER;
  let e = ''; if (inn(m, 0)) e = 'Globex open'; if (inn((t - Date.parse(k + 'T00:00:00Z')) / MIN, 0)) e = 'Japan open'; if (inn((t - lon) / MIN, 0)) e = 'London open';
  if (ny && inn(m, 600)) e = 'US pre-market open'; if (ny && inn(m, 930)) e = 'New York open'; if (ny && inn(m, 870) && new Date(k + 'T00:00:00Z').getUTCDay() === 4) e = 'Jobless claims';
  for (const h of ['08:30', '10:00', '14:00']) if (inn(m, 360 + 60 * +h.slice(0, 2) + +h.slice(3))) for (const [n, d] of Object.entries(NEWS[h])) if (d.includes(k)) e = n;
  return e;
}
// P: one Map (minute ms -> close) a chip; keys: the sessions, oldest first; now: minutes not closed by then are left out. -> [{ t, side, t0 (where the move starts), k, ev }]
function marks(P, keys, now, strict) {
  const S = keys.map(k => {   // one session's minutes: x = 100 x the mean log price, a chip's last price standing in for up to 3 minutes
    const o = CME.open(k), n = Math.max(0, Math.min(ends(k), Math.floor(now / MIN) * MIN) - o) / MIN | 0, x = new Float64Array(n), r = new Float64Array(n).fill(NaN), by = {}, one = strict ? P.map(() => new Float64Array(n)) : null;
    for (let i = 0; i < n; i++) { let s = 0; for (let p = 0; p < P.length; p++) { const m = P[p]; let v; for (let b = 0; b <= 3 && v === undefined; b++) v = m.get(o + (i - b) * MIN); s += v === undefined ? NaN : Math.log(v); if (one) one[p][i] = v === undefined ? NaN : Math.log(v) * 100; } x[i] = s * 100 / P.length; }
    for (let i = W; i < n; i++) { r[i] = x[i] - x[i - W]; if (r[i] === r[i]) (by[i / 60 | 0] || (by[i / 60 | 0] = [])).push(Math.abs(r[i])); }
    const med = {}; for (const h in by) med[h] = mid(by[h]);
    const own = one && one.map(a => { const z = {}; for (let i = W; i < n; i++) { const d = Math.abs(a[i] - a[i - W]); if (d === d) (z[i / 60 | 0] || (z[i / 60 | 0] = [])).push(d); } for (const h in z) z[h] = mid(z[h]); return z; });   // each chip's own usual
    return { k, o, n, x, r, med, one, own };
  });
  const out = [], last = { 1: -1e9, [-1]: -1e9 }; let side = 0, row = 0;
  S.forEach((s, q) => {
    for (let i = 0; i < s.n; i++, row++) {
      if (!(s.r[i] === s.r[i])) continue; const h = i / 60 | 0; if (s.u === undefined || s.uh !== h) { const v = S.slice(Math.max(0, q - PAST), q).map(z => z.med[h]).filter(z => z > 0); s.u = v.length >= LEAST ? mid(v) : NaN; s.uh = h; if (strict) s.w = P.map((_, p) => { const a = S.slice(Math.max(0, q - PAST), q).map(z => z.own[p][h]).filter(z => z >= 0); return a.length >= LEAST ? mid(a) : NaN; }); }
      if (!(Math.abs(s.r[i]) >= (strict ? HARD : TIMES) * s.u)) continue;
      const g = s.r[i] > 0 ? 1 : -1; if (strict && !s.one.every((a, p) => { const d = (a[i] - a[i - W]) * g; return d !== d || s.w[p] !== s.w[p] || (d > 0 && d >= s.w[p]); })) continue;
      const fresh = side !== g || row - last[g] >= QUIET; last[g] = row; if (!fresh) continue; side = g;
      let j = Math.max(0, i - BACK); for (let a = j; a <= i; a++) if (s.x[a] * g < s.x[j] * g || s.x[j] !== s.x[j]) j = a;
      if ((s.x[i] - s.x[j]) * g > 0) out.push({ t: s.o + i * MIN, side: g, t0: s.o + j * MIN, k: s.k, ev: event(s.o + i * MIN, s.k) });
    }
  });
  const e = S[S.length - 1]; if (e) { for (let i = e.n - 1; i >= 0; i--) if (e.r[i] === e.r[i]) { out.jump = e.r[i] / e.u; break; } }
  return out;
}
// the first mark after each crossing of the open lines: { lines, setup } out of `all` (P closes, Q opens, a Map a chip)
function firsts(P, Q, all, keys, now) {
  const X = window.RdxWaveCalc, t0 = Math.max(...P.map(m => m.size ? Math.min(...m.keys()) : Infinity)), t1 = Math.floor(now / MIN) * MIN, rows = [], was = P.map(m => m.get(t0)), N = P.length;
  if (!X || !isFinite(t0)) return { lines: [], setup: [] };
  for (let t = t0; t < t1; t += MIN) { let o = 0, c = 0; for (let p = 0; p < N; p++) { const v = P[p].get(t); if (v === undefined) { const l = Math.log(was[p]); o += l; c += l; } else { o += Math.log(Q[p].get(t)); c += Math.log(v); was[p] = v; } } o = Math.exp(o / N); c = Math.exp(c / N); rows.push({ t, o, h: Math.max(o, c), l: Math.min(o, c), c }); }
  const cal = { ...CME, dayEnd: t => CME.dayEnd(t) + 60 * MIN }, F = [1, 4, 5, 7, 9].map(tf => X.macd(X.candles(rows, tf, cal))), L = {}, at = new Map(all.map(m => [m.t + '|' + m.side, m])), out = { lines: [], setup: [] };
  const four = F.slice(1), turn = new Int32Array(rows.length); let side = 0, nth = 0; const S4 = new Array(rows.length);   // the turn every minute belongs to
  for (let i = 0; i < rows.length; i++) { const end = rows[i].t + MIN, s = four.map(H => { const k = H.of[i]; return H.s[H.end[k] > end ? k - 1 : k]; }), v = s.every(x => x > 0) ? 1 : s.every(x => x < 0) ? -1 : 0; S4[i] = s; if (v && v !== side) { side = v; nth++; } turn[i] = nth; }
  for (const z of X.sessions(rows, CME)) if (z.q !== X.SES[5]) (L[z.k] || (L[z.k] = [])).push(z);
  const zero = (i, g) => F.every(H => { let k = H.of[i]; if (H.end[k] > rows[i].t + MIN) k--; return k >= 0 && H.s[k] * g > 0 && (H.tf === 4 || H.tf === 7 || H.m[k] * g > 0); });
  const beyond = new Int8Array(rows.length), state = { arm: { 1: {}, [-1]: {} }, zero: {}, gap: {} };
  for (const g of [1, -1]) for (const k of keys) {
    const o = CME.open(k), Z = L[k] || [], arm = { lines: false, setup: false }; let prev = false;
    for (let i = Math.max(0, (o - t0) / MIN); i < rows.length && rows[i].t < ends(k); i++) {
      const z = Z.filter(z => z.t0 <= rows[i].t), on = z.length > 0 && z.every(z => (rows[i].c - z.v) * g > 0); if (on && !prev) arm.lines = arm.setup = true; if (!on) arm.lines = arm.setup = false; prev = on; if (on) beyond[i] = g;
      const m = on && (arm.lines || arm.setup) && at.get(rows[i].t + '|' + g); if (!m) continue; m.turn = turn[i];
      if (arm.lines) { out.lines.push(m); arm.lines = false; } if (arm.setup && zero(i, g)) { out.setup.push(m); arm.setup = false; }
    }
    if (k === keys[keys.length - 1]) state.arm[g] = arm;
  }
  const z = rows.length - 1, k = keys[keys.length - 1]; out.rows = rows; out.beyond = beyond; out.four = S4; out.L = L; out.t0 = t0;
  if (z >= 0) { const Z = (L[k] || []).filter(y => y.t0 <= rows[z].t); for (const g of [1, -1]) { state.zero[g] = zero(z, g); state.gap[g] = Z.length ? Math.max(...Z.map(y => (y.v - rows[z].c) * g)) : 0; } out.now = { ...state, t: rows[z].t, k, c: rows[z].c, past: beyond[z], four: S4[z], turn: turn[z], lines: Z.map(y => ({ name: y.q[0], col: y.q[1], v: y.v })) }; }
  for (const a of [out.lines, out.setup]) a.sort((x, y) => x.t - y.t); return out;
}
// the 3 Line filter at a mark's close: are the day and the continuous line on the same side of 0, for each of XYZ100, the Top 5 and the chips? (no prices that far back: no)
function sides(P, E, m) {
  const at = (M, t) => { for (let b = 0; b < 1440; b++) { const v = M.get(t - b * MIN); if (v !== undefined) return Math.log(v); } return NaN; }, d = CME.day0(m.t) - MIN, c = m.t - LONG * MIN;
  return [[E[0]], [P[0], ...E.slice(1)], P].map(L => { let x = 0, y = 0; for (const M of L) { const v = at(M, m.t); x += v - at(M, d); y += v - at(M, c); } return { day: Math.exp(x / L.length) - 1, cont: Math.exp(y / L.length) - 1 }; });
}
const agree = (P, E, m) => sides(P, E, m).every(z => z.day * z.cont > 0);
const once = a => { const u = new Set(); return a.filter(m => m.t + MIN < Math.min(CME.open(m.k) + 1295 * MIN, ends(m.k)) && !u.has(m.turn) && u.add(m.turn)); };   // ChipsX: the first of each turn, none from 15:35 New York
// how a mark went on one chart's own 1-minute rows: 1 the move doubled, -1 it was all undone first, 0 still open
function went(rows, m) {
  const at = t => { let lo = 0, hi = rows.length - 1; while (lo < hi) { const q = (lo + hi + 1) >> 1; if (rows[q].t <= t) lo = q; else hi = q - 1; } return lo; };
  const i = at(m.t), j = at(m.t0), a = Math.log(rows[i].c), D = (a - Math.log(rows[j].c)) * m.side, end = ends(m.k); if (!(D > 0)) return -1;
  for (let q = i + 1; q < rows.length && rows[q].t < end; q++) { const v = (Math.log(rows[q].c) - a) * m.side; if (v >= D) return 1; if (v <= -D) return -1; }
  return 0;
}

// ---- the prices ---------------------------------------------------------------------------------------------------------------------
const P = COINS.map(() => new Map()), Q = COINS.map(() => new Map()), E = MORE.map(() => new Map()), sleep = ms => new Promise(r => setTimeout(r, ms)), iso = t => new Date(t).toISOString().slice(0, 10);
let db0 = null; for (const n of ['nsb-starts', 'nsb-starts-2']) try { indexedDB.deleteDatabase(n); } catch (e) { /* the earlier versions' stores */ }
const db = () => db0 || (db0 = new Promise(res => { try { const r = indexedDB.open('nsb-starts-3', 1); r.onupgradeneeded = () => r.result.createObjectStore('day'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } }));
const kept = async d => { const b = await db(); return b ? new Promise(res => { try { const q = b.transaction('day').objectStore('day').get(d); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } }) : null; };
const keep = async (d, v) => { const b = await db(); if (b) try { b.transaction('day', 'readwrite').objectStore('day').put(v, d); } catch (e) { /* not kept: fine */ } };
async function tidy(from) { const b = await db(); if (b) try { b.transaction('day', 'readwrite').objectStore('day').delete(IDBKeyRange.upperBound(from, true)); } catch (e) { /* fine */ } }
const put = (i, t, c, o) => { if (i < COINS.length) { P[i].set(t, +c); Q[i].set(t, +o); } else E[i - COINS.length].set(t, +c); };
async function days(list) {   // whole UTC days from the board's files; -> the days it does not have
  const todo = list.slice(), miss = [], one = async () => { for (let d; (d = todo.shift());) {
    let v = await kept(d);
    if (!v) try { const r = await fetch(`data/1m/${d}.json`); if (!r.ok) throw 0; const j = await r.json(); v = EVERY.map(c => ((j.coins && j.coins[c]) || []).map(b => [b[0], b[4], b[1]])); if (v.every(a => a.length)) keep(d, v); } catch (e) { miss.push(d); continue; }
    v.forEach((a, i) => { for (const [t, c, o] of a) put(i, t, c, o); });
  } };
  await Promise.all([one(), one(), one()]); return miss;
}
async function ask(i, from) {
  for (let n = 0; ; n++) try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'candleSnapshot', req: { coin: EVERY[i], interval: '1m', startTime: from, endTime: Date.now() } }) });
    if (!r.ok) throw new Error(`Hyperliquid ${r.status}`); for (const b of await r.json()) put(i, b.t, b.c, b.o); return;
  } catch (e) { if (n >= 5) throw e; await sleep(Math.min(20000, 2000 * 2 ** n) + Math.random() * 1000); }
}
const A = { all: [], strict: [], lines: [], setup: [], lines3: [], setup3: [], went, event, calc: marks, firsts, agree, once, ends, need: 17, now: null, P, Q, E, days, session, NEWS, on: null };
// one session for the ChipsX page's charts: 1000 = the chips at its 18:00 New York open
function dayOpen(k) { const r = A.rows[Math.max(0, Math.round((CME.open(k) - A.t0) / MIN))]; return r ? r.o : 1; }
A.day = k => {
  if (!A.rows) return null; const f = 1000 / dayOpen(k), a = Math.max(0, Math.round((CME.open(k) - A.t0) / MIN)), z = Math.min(A.rows.length, Math.round((ends(k) - A.t0) / MIN)), rows = [];
  for (let i = a; i < z; i++) { const r = A.rows[i]; rows.push({ t: r.t, o: r.o * f, h: r.h * f, l: r.l * f, c: r.c * f, past: A.beyond[i], four: A.four[i] }); }
  return { rows, lines: (A.L[k] || []).map(y => ({ name: y.q[0], col: y.q[1], solid: !y.q[2], t: y.t0, v: y.v * f })) };
};
function keysTo(now, n) { const out = []; for (let k = CME.key(now); out.length < n; k = CME.prev(k)) if (session(k)) out.unshift(k); return out; }
let seen = 0;   // every chip's minutes are complete up to here
async function fresh() {   // the minutes since the last look (a little over, for a late last price)
  const now = Date.now(), from = Math.max(seen - 5 * MIN, now - 4990 * MIN); await Promise.all(EVERY.map((c, i) => ask(i, from))); seen = now;
  const keys = keysTo(now, A.need); A.all = marks(P, keys, now); A.strict = marks(P, keys, now, true); Object.assign(A, firsts(P, Q, A.all, keys, now)); for (const l of ['lines', 'setup']) { for (const m of A[l]) m.agree = agree(P, E, m); A[l + '3'] = once(A[l].filter(m => m.agree)); }
  if (A.now) { A.now.three = sides(P, E, { t: A.now.t }); A.now.jump = A.all.jump || 0; const f = 1000 / dayOpen(A.now.k); A.now.c *= f; for (const l of A.now.lines) l.v *= f; for (const g of [1, -1]) A.now.gap[g] *= f; } if (A.on) A.on();
}
A.start = async () => {
  const now = Date.now(), d0 = CME.open(keysTo(now, A.need)[0]), list = []; for (let t = Math.floor(d0 / DAY) * DAY; t < Math.floor(now / DAY) * DAY; t += DAY) list.push(iso(t));
  tidy(iso(d0 - 90 * DAY)); const miss = await days(list); seen = Math.floor(now / DAY) * DAY; for (const d of miss) seen = Math.min(seen, Date.parse(d + 'T00:00:00Z'));
  for (let wait = 5000; ; wait = Math.min(60000, wait * 2)) { try { await fresh(); break; } catch (e) { await sleep(wait); } }
  const next = () => setTimeout(async () => { try { await fresh(); } catch (e) { /* the next minute asks again from the same place */ } next(); }, MIN - Date.now() % MIN + 1500);
  next();
};
window.RdxStarts = A;
})();
