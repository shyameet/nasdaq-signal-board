/* Indra Quant Signal Board: WKE Shadow (owner 02/01/2027: "make a weekend shadow chart - WKE Shadow where u show the current xyz 100, the shadow
   mnq tracing the xyz100 and the actual stopped mnq at friday close"). One chart, one price scale:
     XYZ100       Hyperliquid's Nasdaq 100 perp, which trades all weekend
     MNQ          the real futures, up to their last price before the break; that price then runs on as a flat dashed line
     at close     the perp's own price at that minute, a flat dashed line (owner: "also add the perp friday close line")
     Shadow MNQ   that last price moved by the same % as XYZ100 has moved since that minute
   A break is any stop of 12 hours or more (weekends, holidays beside them). Once the futures trade again the shadow ends, the real MNQ runs on,
   and the page says how far off it was; the next break takes its place. The saved minutes: data/futures/1m (MNQ), data/1m (XYZ100).
   Later the same day (owner): "i want to see more past weekends" and "can we do a similar shadow for mgc too?" So: ?m=MGC is the same page for gold
   (Hyperliquid's gold perp), and the list on the right opens any weekend or holiday since the perp began. Those come from data/wkeshadow-<market>.json
   (real prices of the contract that traded at the stop; 5-minute steps, the perp coarser the older it is); the ones after that file are worked out here.
   The predictor (owner 02/01/2027: "a predictor tool which will use these weekend prices ... to assess the direction of the new week open", with "minimum
   weekend moves to decide confidence levels"): see `call`. Its cut-offs were chosen on the weekends up to 27/12/2026, so
   the calls shown on those (owner: "add the predictor to the past weekends too") are marked and stay out of the score: only openings from 03/01/2027 count. Do not change a cut-off without starting the score again.
   Round it (owner: "Add all three"): the range 8 in 10 openings fell in, "too close to call" under 0.25%, and the first 90 minutes after the open in six
   15-minute boxes, range and contracts against the usual weekend (data/wkeshadow-open.json: medians up to 27/12/2026 and the boxes of the past ones).
   ?m=MCL (owner 02/01/2027: "Add crude"): crude with Hyperliquid's CL perp. Its predictor and boxes (owner, the same day: "add the predictor and 15m boxes
   for crude too") have their own numbers, from crude's 51 weekends of 2026: 0.25% again, 80% of the move, Brent's perp as the second market, and a range
   that grows with the move (40% of it from 1.25% on), because crude's weekends are far larger. */
(() => {
'use strict';
const LW = LightweightCharts, MIN = 60000, H = 60 * MIN, DAY = 24 * H, SYM = (m => m === 'MGC' || m === 'MCL' ? m : 'MNQ')(new URLSearchParams(location.search).get('m')), API = 'https://api.hyperliquid.xyz/info', LONG = 12 * H;
const { coin: COIN, perp: PERP, dp: DP, tick: TICK, unit: UNIT } = { MNQ: { coin: 'xyz:XYZ100', perp: 'XYZ100', dp: 2, tick: 0.25, unit: v => `${num(v, 0)} points` }, MGC: { coin: 'xyz:GOLD', perp: 'Gold perp', dp: 1, tick: 0.1, unit: v => `$${num(v, 1)}` }, MCL: { coin: 'xyz:CL', perp: 'CL perp', dp: 2, tick: 0.01, unit: v => `$${num(v, 2)}` } }[SYM];
const MATE = SYM === 'MCL' ? { coin: 'xyz:BRENTOIL', perp: 'the Brent perp' } : SYM === 'MGC' ? { coin: 'xyz:XYZ100', perp: 'XYZ100' } : { coin: 'xyz:GOLD', perp: 'the gold perp' };   // the other market, for the predictor
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v), sleep = ms => new Promise(r => setTimeout(r, ms));
const C = { bg: '#0f0f0f', grid: 'rgba(242, 242, 242, 0.06)', text: '#b8b8b8', cross: '#ffee58', label: '#3a3f49', xyz: '#e8eef6', mnq: '#40a9ff', sh: '#ffb300', shut: 'rgb(17, 22, 34)' };
const SHUT = new Set(['2026-12-25', '2027-01-01', '2027-03-26', '2027-12-24']);   // weekdays without any CME session (also in rdxwave-calc.js)
const TZS = { ET: 'America/New_York', IST: 'Asia/Kolkata' }, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let TZ = (() => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } })();
const FM = {};
function zp(ms) {
  const f = FM[TZ] || (FM[TZ] = new Intl.DateTimeFormat('en-GB', { timeZone: TZS[TZ], month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value; return { mo: +o.month - 1, d: +o.day, wd: o.weekday, hh: o.hour, mm: o.minute };
}
const label = ms => { const z = zp(ms); return `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm} ${TZ}`; };
const num = (v, d = DP) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), sign = (v, d) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), d)}`;

// ---- prices ------------------------------------------------------------------------------------------------------------------------
async function getJson(u) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { cache: 'no-cache' }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.json(); }
    catch (e) { if (i >= 2) throw e; await sleep(500 * (i + 1)); }
  }
}
const M = new Map(), F = new Map();   // minute (ms) -> [o, h, l, c]: XYZ100, the saved MNQ
let heard = 0, ws = null, top = 0;
const put = r => { M.set(r.t, [+r.o, +r.h, +r.l, +r.c]); if (r.t > top) top = r.t; };
let got = 0;   // the saved days read so far, newest first
async function futures(more) {   // the newest days; older ones only until the last break and the session before it are in
  const [j] = await Promise.all([getJson('data/futures/1m/index.json'), NsbRolls.load()]), all = ((Array.isArray(j) ? j : j && j.dates) || []).map(String).sort().reverse(); dates = all.slice().reverse();
  const read = ds => Promise.all(ds.map(async d => { const f = await getJson(`data/futures/1m/${d}.json`); for (const [t, o, h, l, c, v] of (f && f[SYM]) || []) F.set(t * 1000, [o, h, l, c, v || 0]); }));
  if (more) { await read(all.slice(0, 2)); return; }
  for (got = 0; got < 12;) { await read(all.slice(got, got + 3)); got += 3; const a = F.size ? mnq() : [], B = a.length ? last(a, Date.now()) : null; if (B && a[0].t < NsbCme.day0(B.stop.t) + 3 * H) return; }
  if (!F.size) throw new Error('no saved MNQ prices');
}
function mnq() {
  const by = new Map(F); for (const b of NsbLive.bars(SYM)) if (ok(b.c)) by.set(b.t, [b.o, b.h, b.l, b.c, Math.max(b.v || 0, (by.get(b.t) || [])[4] || 0)]);
  return NsbRolls.adjust(SYM, [...by].sort((a, b) => a[0] - b[0]).map(([t, b]) => ({ t, o: b[0], h: b[1], l: b[2], c: b[3], v: b[4] })));
}
async function ask(interval, from, coin = COIN) {   // Hyperliquid answers with at most its last 5000 candles of a step
  for (let i = 0; ; i++) {
    try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'candleSnapshot', req: { coin, interval, startTime: from, endTime: Date.now() } }) }); if (!r.ok) throw new Error(`Hyperliquid ${r.status}`); return await r.json(); }
    catch (e) { if (i >= 6) throw new Error(`no ${coin === COIN ? PERP : MATE.perp} prices from Hyperliquid`); $('loading-text').textContent = 'Hyperliquid is busy, trying again…'; await sleep(Math.min(15000, 1500 * 2 ** i)); }
  }
}
const perp = async from => { (await ask('1m', Math.max(from, Date.now() - 4990 * MIN))).forEach(put); };
async function older(from) {   // before that: the board's daily files; gold and crude have none, so their 5-minute closes
  const first = Math.min(...M.keys()), days = []; if (from >= first) return;
  if (SYM !== 'MNQ') { for (const b of await ask('5m', from)) { const t = b.t + 4 * MIN; if (t < first) M.set(t, [+b.o, +b.h, +b.l, +b.c]); } return; }
  for (let d = Math.floor(from / DAY) * DAY; d < first; d += DAY) days.push(new Date(d).toISOString().slice(0, 10));
  await Promise.all(days.map(async k => { const j = await getJson(`data/1m/${k}.json`).catch(() => null); for (const b of (j && j.coins && j.coins[COIN]) || []) if (!M.has(b[0])) M.set(b[0], b.slice(1, 5)); }));
}

const X2 = new Map();   // the other perp: a candle's end (ms) -> its close
async function mate() { const B = last(mnq(), Date.now()); if (B) for (const b of await ask('5m', B.stop.t - H, MATE.coin)) X2.set(b.t + 5 * MIN, +b.c); }
const before = (a, t, far) => { let k = -Infinity, v = null; for (const [q, c] of a) if (q <= t && q > k) { k = q; v = c; } return v !== null && (far === undefined || t - k <= far) ? v : null; };
const pct2 = (a, stop, end, far) => { const p = before(a, stop, far), q = before(a, end); return p && q ? (q / p - 1) * 100 : null; };   // the other perp's move over the same hours

function stream() {
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} }
  const w = ws = new WebSocket('wss://api.hyperliquid.xyz/ws'); heard = Date.now();
  w.onopen = () => { for (const coin of [COIN, MATE.coin]) w.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin, interval: '1m' } })); };
  w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.channel === 'pong') { heard = Date.now(); return; } if (m.channel !== 'candle' || !m.data) return; if (m.data.s === MATE.coin) { X2.set(m.data.t + MIN, +m.data.c); return; } if (m.data.s !== COIN) return; heard = Date.now(); const was = top; put(m.data); if (m.data.t === was) move(); else full(); };
  w.onclose = () => { if (ws === w) again(); };
}
let busy = false;
async function again() { if (busy) return; busy = true; try { await sleep(3000); stream(); await Promise.all([perp(Math.max(0, top - 5 * MIN)), mate()]); full(); } catch (e) { /* the watch asks again */ } busy = false; }

// ---- the break ---------------------------------------------------------------------------------------------------------------------
function opens(t) { let k = NsbCme.next(NsbCme.key(t)); for (;;) { const w = new Date(k + 'T00:00:00Z').getUTCDay(); if (w > 0 && w < 6 && !SHUT.has(k)) return NsbCme.open(k); k = NsbCme.next(k); } }   // the next session's 18:00 New York
function last(rows, now) {   // the newest break: { stop: the last candle before it, open: the first after it (null: still shut), due }
  const z = rows[rows.length - 1], due = opens(z.t);
  if (due - z.t >= LONG && now >= NsbCme.dayEnd(z.t) - H) return { stop: z, open: null, due };
  for (let i = rows.length - 1; i > 0; i--) if (rows[i].t - rows[i - 1].t >= LONG) return { stop: rows[i - 1], open: rows[i], due: rows[i].t };
  return null;
}
const xyzAt = t => { for (let q = t; q > t - 15 * MIN; q -= MIN) { const b = M.get(q); if (b) return b[3]; } return null; };
function build() {   // -> every line, a value a minute
  const rows = mnq(), now = Date.now(), B = last(rows, now); if (!B) return null; const from = NsbCme.day0(B.stop.t), to = Math.max(top, B.open ? rows[rows.length - 1].t : 0), base = xyzAt(B.stop.t), by = new Map(rows.filter(r => r.t >= from).map(r => [r.t, r.c]));
  const S = { ...B, from, base, k: base ? B.stop.c / base : null, t: [], x: [], m: [], s: [] }; let x = null; const end = B.open ? B.open.t : Infinity;
  for (let t = from; t <= to; t += MIN) { const b = M.get(t); if (b) x = b[3]; S.t.push(t); S.x.push(x); S.m.push(by.has(t) ? by.get(t) : null); S.s.push(t >= B.stop.t && t < end && ok(x) && S.k ? (t === B.stop.t ? B.stop.c : x * S.k) : null); }
  S.q = B.open ? quarters(rows, B.open.t) : null; return S;
}

// ---- the predictor -----------------------------------------------------------------------------------------------------------------
const FIRST = Date.UTC(2027, 0, 3, 12), BIG = 0.25, KEEP = SYM === 'MCL' ? 0.8 : 0.7, NAMES = ['', 'Low', 'Medium', 'High'], BAND = { MNQ: [0.21, 0.28, 0.48], MGC: [0.25, 0.28, 0.59], MCL: [0.27, 0.5, 0.5] }[SYM], GROW = SYM === 'MCL' ? 0.4 : 0;   // BAND: 8 in 10 openings were this close to the likely price, % (moves under 0.25, under 0.5, above); GROW: or this share of the move itself, when that is more
function call(mv, other, left) {   // mv, other: the two perps' moves since the futures stopped, %; left: ms to the open (0: read at the open)
  if (!ok(mv) || mv === 0) return null; const big = Math.abs(mv) >= BIG, same = ok(other) && Math.sign(other) === Math.sign(mv), early = left > 12 * H;
  return { dir: Math.sign(mv), mv, other, big, same, early, level: Math.max(1, (big ? same ? 3 : 2 : 1) - (early ? 1 : 0)), at: c => Math.round(c * (1 + KEEP * mv / 100) / TICK) * TICK, band: c => [-1, 1].map(d => Math.round(c * (1 + (KEEP * mv + d * Math.max(BAND[big ? Math.abs(mv) >= 0.5 ? 2 : 1 : 0], big ? GROW * Math.abs(mv) : 0)) / 100) / TICK) * TICK) };   // the open kept about 0.7 of the shadow's move (crude 0.8)
}
const pastCall = o => call((o.shadow / o.stop[1] - 1) * 100, o.mate, 0), counts = o => o.open[0] * 1000 >= FIRST, sure = k => k.big ? `${NAMES[k.level]} confidence` : 'Too close to call', word = d => d > 0 ? 'higher' : d < 0 ? 'lower' : 'unchanged';

let OPEN = null;   // { usual: [[range %, contracts] x 6], past: { open (s): the same } }
function quarters(rows, open) {   // the first 90 minutes: [range %, contracts, minutes received] each, null: nothing yet
  return [0, 1, 2, 3, 4, 5].map(k => { const a = rows.filter(b => b.t >= open + 15 * k * MIN && b.t < open + 15 * (k + 1) * MIN); return a.length ? [(Math.max(...a.map(b => b.h)) / Math.min(...a.map(b => b.l)) - 1) * 100, a.reduce((n, b) => n + (b.v || 0), 0), a.length] : null; });
}
function boxes() {
  const u = OPEN && OPEN.usual, el = $('q90'); if (!S || !u) { el.hidden = true; return; } el.hidden = false;
  const q = S.old ? S.old.q || OPEN.past[S.old.open[0]] : S.q, t0 = S.open ? S.open.t : S.due, hm = ms => { const z = zp(ms); return `${z.hh}:${z.mm}`; }, big = v => num(v, 0), x = v => `${num(v, 1)}x`, now = Date.now();
  const h = `<p><b>First 90 minutes</b><small>${q ? 'x: against the usual weekend' : S.old ? 'not saved for this one' : 'the usual weekend'}</small></p>` + u.map(([ur, uv], k) => {
    const a = q && q[k], done = S.old || now >= t0 + 15 * (k + 1) * MIN, pts = r => UNIT(r / 100 * S.stop.c), short = a && done && a[2] !== undefined && a[2] < 13;
    const body = a ? `<b>${pts(a[0])}${done && !short ? ` <i>${x(a[0] / ur)}</i>` : ''}</b><span>${big(a[1])} contracts${done && !short ? ` <i>${x(a[1] / uv)}</i>` : ''}</span>${done ? short ? `<small>only ${a[2]} of 15 minutes received</small>` : '' : '<small>so far</small>'}` : `<span>${pts(ur)}</span><span>${big(uv)} contracts</span>`;
    return `<div class="${a ? 'on' : ''}"><h4>${hm(t0 + 15 * k * MIN)} to ${hm(t0 + 15 * (k + 1) * MIN)}</h4>${body}</div>`;
  }).join('');
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
}

// ---- past weekends ----------------------------------------------------------------------------------------------------------------
let past = [], pick = null, dates = [];   // newest first; pick: the one on the chart (null: live)
const pack = a => [a.length ? a[0][0] / 1000 : 0, a.map(p => (p[0] - a[0][0]) / MIN), a.map(p => p[1])];
async function pastLoad() {
  getJson('data/wkeshadow-open.json').then(j => { OPEN = j && j[SYM]; legend(); }).catch(e => console.warn(e));
  const j = await getJson(`data/wkeshadow-${SYM}.json`); past = ((j && j.weekends) || []).slice().reverse();
  if (past.some(o => o.mate === undefined)) { const q = await getJson(`data/wkeshadow-${SYM === 'MGC' ? 'MNQ' : 'MGC'}.json`); for (const o of past) { const p = ((q && q.weekends) || []).find(w => Math.abs(w.open[0] - o.open[0]) < 6 * 3600); if (p) o.mate = (p.shadow / p.stop[1] - 1) * 100; } }
  list(); await newer();
}
async function newer() {
  try { const add = await since(past.length ? past[0].open[0] * 1000 : 0); if (add.length) { past = add.reverse().concat(past); list(); } } catch (e) { console.warn(e); }
}
async function since(after) {   // finished breaks newer than the file: the saved days around each, and the finest perp step that still reaches back
  const out = [], read = async d => NsbRolls.adjust(SYM, (((await getJson(`data/futures/1m/${d}.json`)) || {})[SYM] || []).map(([t, o, h, l, c, v]) => ({ t: t * 1000, o, h, l, c, v, raw: c }))), steps = {};
  const on = dates.filter(d => Date.parse(d) > after && (new Date(d + 'T00:00:00Z').getUTCDay() === 0 || SHUT.has(d))).slice(-12);
  for (const d of on) {
    const ot = NsbCme.open(NsbCme.next(d)), next = dates.find(x => x > d), day0 = (await read(d)).concat(next ? await read(next) : []), B0 = day0.find(b => b.t >= ot && b.t < ot + 6 * MIN); if (!B0) continue; let A = [];
    for (const q of dates.filter(x => x < d).slice(-4).reverse()) { A = (await read(q)).filter(b => b.t < ot); if (A.length) break; }
    const z = A[A.length - 1]; if (!z || ot - z.t < LONG) continue;
    const off = z.c - z.raw, B = { t: B0.t, o: B0.o - off }, day = day0.map(b => ({ t: b.t, c: b.c - off })); A = A.map(b => ({ t: b.t, c: b.c - off })); z.c = z.raw;   // at the real prices of the contract that traded at the stop
    const age = Date.now() - z.t + 8 * H, [iv, n] = age < 17 * DAY ? ['5m', 5] : age < 51 * DAY ? ['15m', 15] : ['1h', 60]; if (!steps[iv]) { steps[iv] = await ask(iv, Date.now() - 4990 * n * MIN); steps[iv].mate = (await ask(iv, Date.now() - 4990 * n * MIN, MATE.coin)).map(b => [b.t + n * MIN, +b.c]); }
    const X = steps[iv].map(b => [b.t + n * MIN, +b.c]), stop = z.t + MIN, r = X.filter(p => p[0] <= stop).pop(), e = X.filter(p => p[0] <= ot).pop(), at = r && A.filter(b => b.t < r[0]).pop(); if (!r || !at) continue;
    const t0 = r[0] - 6 * H, t1 = ot + 6 * H, near = [...A, ...day.filter(b => b.t >= ot)].map(b => [b.t + MIN, b.c]).filter(p => p[0] >= t0 && p[0] <= t1 && ((p[0] - r[0]) / MIN % 5 === 0 || p[0] === stop));
    out.push({ stop: [stop / 1000, z.c], open: [B.t / 1000, B.o], ref: [r[0] / 1000, at.c, r[1]], end: [e[0] / 1000, e[1]], shadow: at.c * e[1] / r[1], mate: pct2(steps[iv].mate, r[0], e[0], H), step: n, q: quarters(day0, B.t), x: pack(X.filter(p => p[0] >= t0 && p[0] <= t1)), m: pack(near) });
  }
  return out;
}
function old(o) {   // one of them, in the shape build() gives; the file's times are the candles' ends, the chart's their last minute
  const un = ([t0, d, v]) => new Map(d.map((m, i) => [(t0 + m * 60) * 1000 - MIN, v[i]])), x = un(o.x), m = un(o.m), stop = o.stop[0] * 1000 - MIN, open = o.open[0] * 1000, ref = o.ref[0] * 1000 - MIN, end = o.end[0] * 1000 - MIN, k = o.ref[1] / o.ref[2], T = new Set([stop, open, ...x.keys(), ...m.keys()]);
  for (let t = Math.min(...T), z = Math.max(...T); t <= z; t += 5 * MIN) T.add(t);
  const t = [...T].sort((a, b) => a - b), val = (a, q) => a.has(q) ? a.get(q) : null;
  return { old: o, stop: { t: stop, c: o.stop[1] }, open: { t: open, o: o.open[1] }, due: open, base: o.stop[1] / k, k, t, x: t.map(q => val(x, q)), m: t.map(q => val(m, q)), s: t.map(q => q === stop ? o.stop[1] : q > ref && q > stop && q <= end && x.has(q) ? x.get(q) * k : null) };
}
const span = o => { const a = new Date(o.stop[0] * 1000 - 12 * H), b = new Date(o.open[0] * 1000 - 12 * H), y = b.getUTCFullYear(); return `${a.getUTCDate()}${a.getUTCMonth() === b.getUTCMonth() ? '' : ' ' + MON[a.getUTCMonth()]} to ${b.getUTCDate()} ${MON[b.getUTCMonth()]} ${y}`; };
function list() {
  const mv = o => [o.shadow - o.stop[1], o.open[1] - o.stop[1], o.open[1] - o.shadow], g = past.map(mv), d = SYM === 'MCL' ? 2 : SYM === 'MGC' ? 1 : 0, c = v => v > 0 ? 'up' : v < 0 ? 'down' : '', mid = a => { a.sort((x, y) => x - y); const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
  $('past-sum').textContent = g.length ? `${g.length} weekends and holidays since ${MON[new Date(past[past.length - 1].stop[0] * 1000).getUTCMonth()]} ${new Date(past[past.length - 1].stop[0] * 1000).getUTCFullYear()}. The shadow had the direction right ${g.filter(a => Math.sign(a[0]) === Math.sign(a[1])).length} times; half of them it was within ${UNIT(mid(g.map(a => Math.abs(a[2]))))}.${past.every(counts) ? '' : ' * The predictor was built on these weekends, so its calls there do not count in its score.'}` : '';
  const done = past.map(o => [o, pastCall(o)]).filter(a => a[1] && counts(a[0])), hit = a => a[1].dir === Math.sign(a[0].open[1] - a[0].stop[1]), part = l => { const a = done.filter(x => x[1].level === l); return `${l === 1 ? 'Too close to call' : NAMES[l]} ${a.length ? `${a.filter(hit).length} of ${a.length}` : '0'}`; }, inside = a => { const [lo, hi] = a[1].band(a[0].stop[1]); return a[0].open[1] >= lo && a[0].open[1] <= hi; };
  $('score').innerHTML = done.length ? `Openings called right: <b>${done.filter(hit).length} of ${done.length}</b><br>${[3, 2, 1].map(part).join(', ')}<br>Opened inside the likely range: ${done.filter(inside).length} of ${done.length}` : 'No opening scored yet. The first is Sunday 3 January 2027.';
  const said = o => { const k = pastCall(o); if (!k) return ''; const y = hit([o, k]); return `<em>${k.big ? 'predicted' : 'leaning'} ${word(k.dir)}, near ${num(k.at(o.stop[1]), d)}</em><span>${sure(k).toLowerCase()}</span><span><i class="${y ? 'up' : 'down'}">${y ? 'right' : 'wrong'}</i>${counts(o) ? '' : ' *'}</span>`; };
  $('past-list').innerHTML = `<button type="button" data-i="-1"${pick ? '' : ' aria-current="true"'}><b>Live</b></button>` + past.map((o, i) => `<button type="button" data-i="${i}"${pick === o ? ' aria-current="true"' : ''}><b>${span(o)}</b><span>shadow <i class="${c(g[i][0])}">${sign(g[i][0], d)}</i></span><span>opened <i class="${c(g[i][1])}">${sign(g[i][1], d)}</i></span>${said(o)}</button>`).join('');
}
function choose(o) { pick = o; touched = false; hover = null; for (const b of $('past-list').children) { const on = (o ? past.indexOf(o) : -1) === +b.dataset.i; if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); } draw(); }

// ---- the chart ---------------------------------------------------------------------------------------------------------------------
class Layer { constructor(draw) { this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => { if (this.p) draw(s.context, this.p.chart, s.mediaSize.width, s.mediaSize.height); }) }) }]; } attached(p) { this.p = p; } detached() { this.p = null; } paneViews() { return this.views; } updateAllViews() {} }
let chart = null, L = {}, S = null, touched = false, hover = null;
const zoned = () => ({ timeScale: { tickMarkFormatter: (t, type) => { const z = zp(t * 1000); return type < 3 ? `${z.wd} ${z.d} ${z.hh}:${z.mm}` : `${z.hh}:${z.mm}`; } }, localization: { timeFormatter: t => label(t * 1000) } });
function make() {
  const z = zoned();
  chart = LW.createChart($('chart'), { autoSize: true, layout: { background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: 13, fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif', attributionLogo: false }, grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
    rightPriceScale: { borderVisible: false, minimumWidth: 90, scaleMargins: { top: 0.1, bottom: 0.08 } }, timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 10, minBarSpacing: 0.05, ...z.timeScale }, localization: z.localization,
    crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: C.cross, style: 2, labelBackgroundColor: C.label }, horzLine: { color: C.cross, style: 2, labelBackgroundColor: C.label } } });
  const ln = (color, w, title, x) => chart.addLineSeries({ color, lineWidth: w, title, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false, priceFormat: { type: 'price', precision: DP, minMove: 10 ** -DP }, ...(x || {}) });
  L = { x: ln(C.xyz, 2, PERP), m: ln(C.mnq, 2, SYM), f: ln(C.mnq, 2, `${SYM} stopped`, { lineStyle: 2 }), p: ln(C.xyz, 1, `${PERP} at close`, { lineStyle: 2 }), s: ln(C.sh, 3, `Shadow ${SYM}`) };
  L.x.attachPrimitive(new Layer((g, c, w, h) => {   // the break is shaded
    if (!S) return; const ts = c.timeScale(), i = S.t.indexOf(S.stop.t), j = S.open ? S.t.indexOf(S.open.t) : S.t.length + 1e4, a = Math.max(0, ts.logicalToCoordinate(i)), b = Math.min(w, ts.logicalToCoordinate(j)); if (b > a) { g.fillStyle = C.shut; g.fillRect(a, 0, b - a, h); }
  }));
  for (const ev of ['pointerdown', 'wheel', 'touchstart']) $('chart').addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });
  chart.subscribeCrosshairMove(p => { hover = p.time === undefined ? null : p.time * 1000; legend(); });
  let bars = null, of = null;
  NsbDraw.setup({ key: 'nsb.wkeshadow.draw', extra: true, when: label });
  NsbDraw.add({ id: SYM === 'MNQ' ? 'wkeshadow' : 'wkeshadow-' + SYM, chart, series: L.x, el: $('chart'), bars: () => { if (!S) return []; if (of !== S) { of = S; bars = S.t.map((t, i) => ({ time: t, open: S.x[i] || S.stop.c, close: S.x[i] || S.stop.c })); } return bars; }, tf: () => S && S.old ? 5 : 1, fmt: v => v.toFixed(DP), days: 'cme' });
}
const pts = a => S.t.map((t, i) => a[i] === null ? { time: t / 1000 } : { time: t / 1000, value: a[i] });
function draw() {
  const r = touched ? chart.timeScale().getVisibleLogicalRange() : null, n = S ? S.t.length : 0, first = S ? S.t[0] : 0, was = S; S = pick ? (S && S.old === pick ? S : old(pick)) : build(); if (!S) { S = was; return; } if (pick && S === was) { legend(); return; }
  const i0 = S.t.indexOf(S.stop.t), i1 = S.open ? S.t.indexOf(S.open.t) : S.t.length, closed = !S.open;
  L.x.setData(pts(S.x)); L.m.setData(pts(S.m).map((p, i) => i === i0 && S.open ? { ...p, color: 'rgba(0,0,0,0)' } : p)); L.s.setData(pts(S.s)); L.f.setData(S.t.map((t, i) => i >= i0 && i < i1 ? { time: t / 1000, value: S.stop.c } : { time: t / 1000 }));
  L.p.setData(S.t.map((t, i) => S.base && i >= i0 && i < i1 ? { time: t / 1000, value: S.base } : { time: t / 1000 }));
  for (const [l, on, title] of [[L.m, !closed, SYM], [L.f, closed, `${SYM} stopped`], [L.p, closed, `${PERP} at close`], [L.s, closed, `Shadow ${SYM}`]]) l.applyOptions({ lastValueVisible: on, title: on ? title : '' });
  if (r && first === S.t[0]) { const add = r.to >= n - 1 ? S.t.length - n : 0; chart.timeScale().setVisibleLogicalRange({ from: r.from + add, to: r.to + add }); } else newest();
  legend(); NsbDraw.redraw();
}
function newest() { if (S) chart.timeScale().setVisibleLogicalRange({ from: S.old ? 0 : Math.max(0, S.t.indexOf(S.stop.t) - 240), to: S.t.length + Math.max(S.old ? 5 : 20, S.t.length * 0.02) }); }   // from 4 hours before the stop
function tick() {
  if (pick) return; const n = S ? S.t.length - 1 : -1, b = M.get(top); if (!S || S.t[n] !== top || !b) { draw(); return; }
  S.x[n] = b[3]; L.x.update({ time: top / 1000, value: b[3] }); if (!S.open && S.k) { S.s[n] = b[3] * S.k; L.s.update({ time: top / 1000, value: S.s[n] }); } legend();
}
function legend() {
  if (!S) return; const n = S.t.length - 1; let j = n; if (hover !== null) { const q = S.t.indexOf(hover); if (q >= 0) j = q; } 
  const set = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } }, cls = v => v > 0 ? 'up' : v < 0 ? 'down' : '', i1 = S.open ? S.t.indexOf(S.open.t) - 1 : n, sh = S.s[i1], x = S.x[i1];
  const P = S.old, sv = P ? P.shadow : sh, xv = P ? P.end[1] : S.x[n], d = ok(sv) ? sv - S.stop.c : null, pc = d === null ? null : d / S.stop.c * 100, pt = SYM === 'MNQ' ? v => sign(v, 0) + ' points' : v => sign(v, DP).replace(/^([+−]?)/, '$1$');
  set('k-m', `${SYM} stopped at`); set('k-x', P ? `${PERP} before the open` : `${PERP} now`);
  set('c-sh', d === null ? `<b>-</b><small>${PERP} has no price at the stop</small>` : `<b>${num(Math.round(sv / TICK) * TICK)}</b><small class="${cls(d)}">${pt(d)}, ${sign(pc, 2)}%</small>`);
  set('c-m', `<b>${num(S.stop.c)}</b><small>${label(S.stop.t)}</small>`);
  set('c-x', ok(xv) ? `<b>${num(xv)}</b><small class="${cls(S.base ? xv - S.base : 0)}">${S.base ? `${sign((xv / S.base - 1) * 100, 2)}% from ${num(S.base)} at the close` : ''}</small>` : '<b>-</b>');
  if (S.open) { const miss = ok(sv) ? S.open.o - sv : null; set('k-o', `${SYM} opened`); set('c-o', `<b>${num(S.open.o)}</b><small>${label(S.open.t)}${miss === null ? '' : `, ${UNIT(Math.abs(miss))} ${miss >= 0 ? 'above' : 'below'} the shadow`}</small>`); set('k-sh', `Shadow ${SYM} at the open`); }
  else { const w = S.due - Date.now(), h = Math.floor(w / H), m = Math.floor(w % H / MIN); set('k-o', `${SYM} opens`); set('c-o', `<b>${label(S.due)}</b><small>${w > 0 ? `in ${h} h ${m} min` : 'waiting for its first price'}</small>`); set('k-sh', `Shadow ${SYM} now`); }
  const K = P ? pastCall(P) : call(pc, pct2(X2, S.stop.t + MIN, S.open ? S.open.t : Infinity, H), S.open ? 0 : S.due - Date.now()), up = K && K.dir > 0, real = S.open ? Math.sign(S.open.o - S.stop.c) : null;
  set('k-p', S.open ? `Predicted ${SYM} open` : `${SYM} likely to open`); $('k-p').parentElement.style.setProperty('--c', K && K.big ? up ? 'var(--up)' : 'var(--down)' : '');
  if (!K) set('c-p', '<b>-</b><small>No weekend move yet</small>');
  else set('c-p', `<b class="${K.big ? cls(K.dir) : ''}">${K.big ? `${word(K.dir).toUpperCase()} <span>${sure(K)}</span>` : 'TOO CLOSE TO CALL'}</b><small>${K.big ? '' : `leaning ${word(K.dir)}, `}near ${num(K.at(S.stop.c))} (${pt(K.at(S.stop.c) - S.stop.c)})${real === null ? '' : `, opened ${word(real)}: ${real === K.dir ? 'right' : 'wrong'}`}</small><small>likely range ${K.band(S.stop.c).map(v => num(v)).join(' to ')}${K.early ? ', if the move holds' : ''}</small><small>${SYM === 'MGC' ? 'Gold perp' : PERP} ${sign(K.mv, 2)}%, ${ok(K.other) ? `${MATE.perp} ${sign(K.other, 2)}%` : `${MATE.perp}: no price`}${K.early && K.big ? '; early, so one level lower' : ''}</small>${!P && past.length && Math.abs(K.mv) > Math.max(...past.map(o => Math.abs(o.shadow / o.stop[1] - 1) * 100)) ? '<small>Bigger than any past weekend here: trust the range less</small>' : ''}${P && !counts(P) ? '<small>Built on this weekend, so it does not count in the score</small>' : ''}`);
  boxes(); const one = (name, v, col) => ok(v) ? `<span style="color:${col}">${name} ${num(v)}</span>` : '', i0 = S.t.indexOf(S.stop.t), back = a => { for (let q = j; q >= 0 && q > j - 60; q--) if (a[q] !== null) return a[q]; return null; };   // old weekends: the perp's last price, its steps are coarse
  set('tag', `<span>${label(S.t[j])}</span>${one(PERP, back(S.x), C.xyz)}${one(`Shadow ${SYM}`, j >= i0 && j <= i1 ? back(S.s) : null, C.sh)}${one(SYM, S.m[j] !== null ? S.m[j] : j > i0 && j <= i1 ? S.stop.c : null, C.mnq)}`);
  $('note').textContent = ws && Date.now() - heard > 60000 ? 'Hyperliquid stream lost, reconnecting' : P && P.step > 15 ? `${PERP} every ${P.step === 30 ? '30 minutes' : P.step === 60 ? 'hour' : P.step / 60 + ' hours'} for this one, the finest there is` : '';
}
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (!timer) timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, Math.max(0, due - Date.now())); }; };
const move = calm(tick, 330), full = calm(draw, 700);

async function start() {
  NsbLive.start('VPS live stream (CME)', () => [SYM], () => ({ want: [SYM] })); await Promise.all([futures(), perp(0), NsbLive.ready(2500)]);
  const B = last(mnq(), Date.now()); if (!B) throw new Error('no weekend in the saved prices'); await older(NsbCme.day0(B.stop.t));
  make(); draw(); $('loading').hidden = true; stream(); mate().then(legend).catch(e => console.warn(e));
  NsbLive.on((kind, s) => { if (!s || s === SYM) full(); }); pastLoad().catch(e => console.warn(e));
  $('past-list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(past[+b.dataset.i] || null); });
  setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"method":"ping"}'); if (Date.now() - heard > 60000) again(); legend(); }, 20000);
  setInterval(() => { futures(true).then(() => { full(); mate().catch(() => {}); if (S && S.open && !S.old && past.length && past[0].open[0] * 1000 < S.open.t) return newer(); }).catch(() => {}); }, 10 * MIN);
  new ResizeObserver(calm(() => { if (!touched) newest(); }, 250)).observe($('chart'));
  const zone = z => { TZ = z === 'IST' ? 'IST' : 'ET'; chart.applyOptions(zoned()); legend(); };
  window.addEventListener('nsb:tz', e => zone(e.detail)); window.addEventListener('storage', e => { if (e.key === 'nsb.rdx.tz' && e.newValue) zone(e.newValue); });
}
window.addEventListener('DOMContentLoaded', () => { if (SYM === 'MCL') { $('how-mate').textContent = 'the Brent perp'; $('how-keep').textContent = '80%'; } for (const a of document.querySelectorAll('#market a')) if (a.textContent === SYM) a.setAttribute('aria-current', 'true'); start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.WkeShadow = { call, pastCall, X2, pct2, list, get S() { return S; }, get past() { return past; }, since, choose, M, last, mnq, opens, build, tick };   // for checks
})();
