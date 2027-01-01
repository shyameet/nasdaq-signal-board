/* Indra Quant Signal Board: Hyperliquid composites for the RDX layout (owner 01/01/2027: "make a replica of RDX - but instead of MNQ - add the
   chips composite (i.e. leaders from the hyperliquid) - name it RDX Chips and another one where u have the top NQ weighted stocks composite").
   Since later that day ("have 1 split chart ... 1st split having chips and the other split having the top5") both are on one page, rdxchips.html.
   The page sets window.RDX_HL = { L: {...}, R: {...} } first, each side one of:
     { key, name, group: 'S' }          the Groups page's Leaders, as its nightly review lists them (data/convergence/groups.json)
     { key, name, coins, ref, since }   a fixed list; ref: each one's price where the composite is 1000
   The composite: every stock counts the same, 1000 x the geometric mean of price / reference price. It starts at the first minute for which every
   member has a price, so its make-up never changes along the chart. Perps trade around the clock: nights, weekends and holidays are on it. */
(() => {
'use strict';
const MIN = 60000, DAY = 24 * 60 * MIN, API = 'https://api.hyperliquid.xyz/info', KEEP = 9 * DAY, WARM = 12 * 60 * MIN;
const tk = c => c.replace(/^xyz:/, ''), sleep = ms => new Promise(r => setTimeout(r, ms)), say = t => { const e = document.getElementById('loading-text'); if (e) e.textContent = t; };
// this browser keeps each market's minutes (the store the Groups charts use, same format), so a reload asks only for what is new
let db0 = null;
const db = () => db0 || (db0 = new Promise(res => { try { const r = indexedDB.open('nsb-rdx', 1); r.onupgradeneeded = () => r.result.createObjectStore('hl'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } }));
async function saved(k) { const d = await db(); if (!d) return null; return new Promise(res => { try { const q = d.transaction('hl').objectStore('hl').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } }); }

function source(PG, side) {
const M = new Map();   // coin -> Map(minute ms -> [o, h, l, c])
let coins = PG.coins || [], ref = PG.ref || null, asof = '', since = PG.since || '', K = 0, ws = null, heard = 0, tickFn = null, fullFn = null, top = 0;

async function save() {
  const d = await db(); if (!d) return; const t0 = Date.now() - KEEP;
  for (const c of coins) { const m = M.get(c); if (!m || !m.size) continue;
    try { const s = d.transaction('hl', 'readwrite').objectStore('hl'), q = s.get(c); q.onsuccess = () => s.put({ hours: (q.result && q.result.hours) || [], mins: [...m].filter(([t]) => t >= t0).sort((a, b) => a[0] - b[0]).map(([t, b]) => [t, ...b, b[4] || 0]) }, c); } catch (e) { /* not kept: fine */ } }
}
async function ask(coin, from) {   // Hyperliquid answers with at most its last 5000 minutes; too many questions in a minute: it says no, ask again later
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'candleSnapshot', req: { coin, interval: '1m', startTime: from, endTime: Date.now() } }) });
      if (!r.ok) throw new Error(`Hyperliquid ${r.status}`); return await r.json();
    } catch (e) { if (i >= 7) throw new Error(`no prices for ${tk(coin)} from Hyperliquid`); say('Hyperliquid is busy, trying again…'); await sleep(Math.min(20000, 2000 * 2 ** i) + Math.random() * 1000); }
  }
}
const put = (coin, r) => M.get(coin).set(r.t, [+r.o, +r.h, +r.l, +r.c, +r.v]);
function hole(m, t0) {   // the first minute to ask for: the first one missing since t0, else the newest one (it may have been saved half done)
  let last = -1; for (const t of m.keys()) if (t > last) last = t; if (last < t0) return t0;
  for (let t = Math.ceil(t0 / MIN) * MIN; t < last; t += MIN) if (!m.has(t)) return t; return last;
}
async function fill() {
  const t0 = Date.now() - 4990 * MIN, todo = coins.slice();
  const one = async () => { for (let c; (c = todo.shift());) { const from = hole(M.get(c), t0); for (const r of await ask(c, from)) put(c, r); } };
  await Promise.all([one(), one(), one(), one()]);
}
async function load() {
  const j = PG.group ? await (await fetch('data/convergence/groups.json', { cache: 'no-cache' })).json() : null;
  if (j) {
    if (asof && j.asof !== asof) { location.reload(); return; }   // tonight's review has a new list
    asof = j.asof; coins = (j.names || []).filter(x => x.coin && x.group === PG.group).sort((a, b) => b.sync - a.sync).map(x => x.coin); if (!coins.length) throw new Error('the Groups review lists no leaders');
  }
  const first = coins.filter(c => !M.has(c));
  await Promise.all(first.map(async c => { const m = new Map(), s = await saved(c); for (const b of (s && s.mins) || []) m.set(b[0], b.slice(1)); M.set(c, m); }));
  if (first.length && !PG.group) await archive();
  if (first.length || !ws || ws.readyState !== 1 || coins.some(c => hole(M.get(c), Date.now() - 4990 * MIN) < Date.now() - 3 * MIN)) await fill();
  if (!K) scale();
}
async function archive() {   // the board's own daily files reach further back than Hyperliquid (it has the top five, not every leader)
  const now = Date.now(), days = []; for (let d = Math.floor((now - 8 * DAY) / DAY) * DAY; d < now - 2 * DAY; d += DAY) if (coins.some(c => hole(M.get(c), d) < d + DAY - MIN)) days.push(new Date(d).toISOString().slice(0, 10));
  await Promise.all(days.map(async k => { try { const r = await fetch(`data/1m/${k}.json`, { cache: 'no-cache' }); if (!r.ok) return; const j = await r.json(); for (const c of coins) for (const b of (j.coins && j.coins[c]) || []) if (!M.get(c).has(b[0])) M.get(c).set(b[0], b.slice(1, 6)); } catch (e) { /* the chart starts later */ } }));
}
// where every member has prices. A hole Hyperliquid can still fill is only a quiet market (its last price stands); an older one of over an hour
// is minutes this browser never saw: the chart starts after it
function start() {
  let s = -Infinity; const t0 = Date.now() - 4990 * MIN;
  for (const c of coins) { const T = [...M.get(c).keys()].sort((a, b) => a - b); let i = T.length - 1; while (i > 0 && (T[i - 1] >= t0 || T[i] - T[i - 1] <= 60 * MIN)) i--; s = Math.max(s, T.length ? T[i] : Infinity); }
  return s;
}
function scale() {
  if (!ref) {   // a list that changes every night: 1000 at the 18:00 New York open after its review (before that open: the one before)
    const C = window.NsbCme, s = start(); let t = C.open(C.next(asof)); if (t > Date.now()) t = C.open(asof); if (t <= s) t = s + MIN;
    ref = {}; for (const c of coins) { let q = t - MIN; while (q > s && !M.get(c).has(q)) q -= MIN; ref[c] = M.get(c).get(q)[3]; } since = t;
  }
  K = 1000 / Math.exp(coins.reduce((a, c) => a + Math.log(ref[c]), 0) / coins.length);
}
function rows() {
  const s = start(); top = 0; for (const c of coins) for (const t of M.get(c).keys()) if (t > top) top = t;
  if (!isFinite(s) || !top) return null; const A = coins.map(c => M.get(c)), prev = A.map(m => m.get(s)[3]), out = [], n = coins.length;
  for (let t = s; t <= top; t += MIN) {
    let o = 0, h = 0, l = 0, c = 0;
    for (let i = 0; i < n; i++) { const b = A[i].get(t); if (b) { o += Math.log(b[0]); h += Math.log(b[1]); l += Math.log(b[2]); c += Math.log(b[3]); prev[i] = b[3]; } else { const p = Math.log(prev[i]); o += p; h += p; l += p; c += p; } }   // no trade in this minute: its last price
    out.push({ t, o: K * Math.exp(o / n), h: K * Math.exp(h / n), l: K * Math.exp(l / n), c: K * Math.exp(c / n) });
  }
  return out;
}
let before = null;   // each member's close before the newest minute, for the quick path
function cur() {
  if (!top) return null; let h = 0, l = 0, c = 0; const n = coins.length;
  if (!before || before.t !== top) before = { t: top, p: coins.map(x => { const m = M.get(x); let q = top - MIN; while (!m.has(q) && q > top - DAY) q -= MIN; return m.get(q)[3]; }) };
  coins.forEach((x, i) => { const b = M.get(x).get(top); if (b) { h += Math.log(b[1]); l += Math.log(b[2]); c += Math.log(b[3]); } else { const p = Math.log(before.p[i]); h += p; l += p; c += p; } });
  return { t: top, h: K * Math.exp(h / n), l: K * Math.exp(l / n), c: K * Math.exp(c / n) };
}
function stream() {
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} }
  const w = ws = new WebSocket('wss://api.hyperliquid.xyz/ws'); heard = Date.now();
  w.onopen = () => { for (const coin of coins) w.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin, interval: '1m' } })); };
  w.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.channel !== 'candle' || !m.data || !M.has(m.data.s)) return;
    const r = m.data; heard = Date.now(); put(r.s, r);
    if (r.t === top) tickFn(); else { if (r.t < top) before = null; else top = r.t; fullFn(); }   // a new minute, or a late last price for the one before
  };
  w.onclose = () => { if (ws === w) again(); };
}
let busy = false;
async function again() { if (busy) return; busy = true; try { await sleep(3000); stream(); await fill(); before = null; fullFn(); } catch (e) { /* the watch below asks again */ } busy = false; }

return {
  id: PG.key, dig: 2, move: 0.01,
  cal: { ...window.NsbCme, dayEnd: t => window.NsbCme.dayEnd(t) + 60 * MIN },   // the day still turns at 18:00 New York, but these markets have no 17:00 break
  load,
  draw: () => PG.group ? `${PG.key}:${asof}` : PG.key,   // drawings on a nightly list stay with that list
  series() { const a = rows(); if (!a) return null; const s = a[0].t, n = a.length; return { rows: a, bad: 0, closed: n - (a[n - 1].t + MIN > Date.now() ? 1 : 0), from: s + WARM }; },   // the averages need the first half day
  cur,
  note: () => ws && Date.now() - heard > 60000 ? 'Hyperliquid stream lost, reconnecting' : '',
  async live(tick, full) {
    tickFn = tick; fullFn = full; stream(); setInterval(save, 5 * MIN); window.addEventListener('pagehide', save); setTimeout(save, 5000);
    setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"method":"ping"}'); if (Date.now() - heard > 60000) again(); }, 20000);
    const e = document.getElementById(side + '-members'), list = coins.map(tk).join(' · '); e.textContent = list;
    e.title = `${PG.name}: ${coins.length} Hyperliquid stock perps, each counts the same: ${list}. 1000 = ${typeof since === 'number' ? new Date(since).toLocaleString('en-GB', { timeZone: 'America/New_York', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' New York' : since}.${asof ? ` Leaders from the Groups review of ${asof}, renewed every night.` : ''}`;
  },
  get state() { return { coins, ref, K, asof, since, M }; },   // for checks
};
}
window.RdxWaveSources = { L: source(window.RDX_HL.L, 'L'), R: source(window.RDX_HL.R, 'R') };
})();
