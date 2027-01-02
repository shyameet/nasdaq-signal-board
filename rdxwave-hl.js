/* Indra Quant Signal Board: Hyperliquid composites for the RDX layout (owner 01/01/2027: "make a replica of RDX - but instead of MNQ - add the
   chips composite (i.e. leaders from the hyperliquid) - name it RDX Chips and another one where u have the top NQ weighted stocks composite").
   Since later that day ("have 1 split chart ... 1st split having chips and the other split having the top5") both are on one page, rdxchips.html.
   The page sets window.RDX_HL = { L: {...}, R: {...} } first, each side one of:
     { key, name, group: 'S' }          the Groups page's Leaders, as its nightly review lists them (data/convergence/groups.json)
     { key, name, coins, ref, since }   a fixed list; ref: each one's price where the composite is 1000
   or { both: {...} }: one composite for the page, its right-hand side the parts as separate lines ("both on one split page", rdxperp.html):
     { key, name, parts: [{ name, color, group | coins }, ...] }   every part counts the same, and inside a part every market
   A coin 'fut:HO' is the board's own futures market (data/futures/1m and live.js); ext: { 'fut:HO': 'xyz:HO' } carries it on by its perp's % while
   the futures are shut (weekends, holidays), as the WKE Shadow page does. Either side can also be { fut: 'MCL' }: rdxwave.js's own futures chart.
   The composite: every stock counts the same, 1000 x the geometric mean of price / reference price. It starts at the first minute for which every
   member has a price, so its make-up never changes along the chart. Perps trade around the clock: nights, weekends and holidays are on it. */
(() => {
'use strict';
const MIN = 60000, DAY = 24 * 60 * MIN, API = 'https://api.hyperliquid.xyz/info', KEEP = 9 * DAY, WARM = 12 * 60 * MIN;
const tk = c => c.replace(/^(xyz|fut):/, ''), sleep = ms => new Promise(r => setTimeout(r, ms)), say = t => { const e = document.getElementById('loading-text'); if (e) e.textContent = t; };
// this browser keeps each market's minutes (the store the Groups charts use, same format), so a reload asks only for what is new
let db0 = null;
const db = () => db0 || (db0 = new Promise(res => { try { const r = indexedDB.open('nsb-rdx', 1); r.onupgradeneeded = () => r.result.createObjectStore('hl'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } }));
async function saved(k) { const d = await db(); if (!d) return null; return new Promise(res => { try { const q = d.transaction('hl').objectStore('hl').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } }); }

function source(PG, side) {
const isF = c => c.startsWith('fut:'), ext = PG.ext || {};
const M = new Map();   // coin -> Map(minute ms -> [o, h, l, c])
const parts = PG.parts || [PG], grouped = parts.some(p => p.group), W = new Map();   // W: coin -> its share of the composite
let coins = [], PL = null, ref = PG.ref || null, asof = '', since = PG.since || '', K = 0, ws = null, heard = 0, tickFn = null, fullFn = null, top = 0;

async function save() {
  const d = await db(); if (!d) return; const t0 = Date.now() - KEEP;
  for (const c of coins) { const m = M.get(c); if (isF(c) || !m || !m.size) continue;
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
  const t0 = Date.now() - 4990 * MIN, todo = [...coins.filter(c => !isF(c)), ...Object.values(ext)];
  const one = async () => { for (let c; (c = todo.shift());) { const from = hole(M.get(c), t0); for (const r of await ask(c, from)) put(c, r); } };
  await Promise.all([one(), one(), one(), one()]);
}
// the futures of the list: the saved days and the live minutes, contract changes smoothed; then the perp's moves while they are shut
const raw = new Map();
async function futs(all) {
  const F = coins.filter(isF); if (!F.length) return;
  if (all) { const [j] = await Promise.all([fetch('data/futures/1m/index.json', { cache: 'no-cache' }).then(r => r.json()), NsbRolls.load()]), d = ((Array.isArray(j) ? j : j.dates) || []).map(String).sort().slice(-7);
    await Promise.all(d.map(async k => { const r = await fetch(`data/futures/1m/${k}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(`no futures prices for ${k}`); const f = await r.json(); for (const c of F) { if (!raw.has(c)) raw.set(c, new Map()); for (const [t, o, h, l, q] of f[c.slice(4)] || []) raw.get(c).set(t * 1000, [o, h, l, q]); } })); }
  for (const c of F) {
    const s = c.slice(4), m = raw.get(c); if (!m) continue; for (const b of NsbLive.bars(s)) if (b.c > 0) m.set(b.t, [b.o, b.h, b.l, b.c]);
    const a = NsbRolls.adjust(s, [...m].sort((x, y) => x[0] - y[0]).map(([t, b]) => ({ t, o: b[0], h: b[1], l: b[2], c: b[3] }))), out = new Map(), p = ext[c] && M.get(ext[c]), P = p ? [...p.keys()].sort((x, y) => x - y) : []; let i = 0;
    a.forEach((b, n) => { out.set(b.t, [b.o, b.h, b.l, b.c, 0]); const z = n + 1 < a.length ? a[n + 1].t : Date.now(); if (z - b.t <= 3 * 60 * MIN) return;   // shut: the perp's % from the last futures price
      while (i < P.length && P[i] <= b.t) i++; if (!i) return; const k = b.c / p.get(P[i - 1])[3]; for (; i < P.length && P[i] < z; i++) out.set(P[i], p.get(P[i]).slice(0, 4).map(v => v * k)); });
    M.set(c, out);
  }
}
async function load() {
  const j = grouped ? await (await fetch('data/convergence/groups.json', { cache: 'no-cache' })).json() : null;
  if (j) {
    if (asof && j.asof !== asof) { location.reload(); return; }   // tonight's review has a new list
    asof = j.asof; for (const p of parts) if (p.group) { p.list = (j.names || []).filter(x => x.coin && x.group === p.group).sort((a, b) => b.sync - a.sync).map(x => x.coin); if (!p.list.length) throw new Error('the Groups review lists no leaders'); }
  }
  W.clear(); for (const p of parts) { if (!p.group) p.list = p.coins; for (const c of p.list) W.set(c, (W.get(c) || 0) + 1 / parts.length / p.list.length); } coins = [...W.keys()];
  const first = [...coins.filter(c => !isF(c)), ...Object.values(ext)].filter(c => !M.has(c));
  await Promise.all(first.map(async c => { const m = new Map(), s = await saved(c); for (const b of (s && s.mins) || []) m.set(b[0], b.slice(1)); M.set(c, m); }));
  if (first.length && parts.some(p => !p.group)) await archive();
  if (first.length || !ws || ws.readyState !== 1 || coins.some(c => !isF(c) && hole(M.get(c), Date.now() - 4990 * MIN) < Date.now() - 3 * MIN)) await fill();
  await futs(true); if (!K) scale();
}
async function archive() {   // the board's own daily files reach further back than Hyperliquid (it has the top five, not every leader)
  // (with leaders on the page nothing before Hyperliquid's own reach is used: only those days, so fewer questions go to Hyperliquid)
  const now = Date.now(), days = [], has = parts.flatMap(p => p.group ? [] : p.list), d0 = grouped ? now - 4990 * MIN : now - 8 * DAY, d1 = grouped ? Math.floor(now / DAY) * DAY : now - 2 * DAY;
  for (let d = Math.floor(d0 / DAY) * DAY; d < d1; d += DAY) if (has.some(c => hole(M.get(c), d) < d + DAY - MIN)) days.push(new Date(d).toISOString().slice(0, 10));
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
  K = 1000 / Math.exp(coins.reduce((a, c) => a + W.get(c) * Math.log(ref[c]), 0));
}
function rows() {
  const s = start(); top = 0; for (const c of coins) for (const t of M.get(c).keys()) if (t > top) top = t;
  if (!isFinite(s) || !top) return null; const A = coins.map(c => M.get(c)), w = coins.map(c => W.get(c)), prev = A.map(m => m.get(s)[3]), out = [], n = coins.length;
  const at = PG.parts ? parts.map(p => p.list.map(c => coins.indexOf(c))) : null; PL = at && at.map(() => []);
  for (let t = s; t <= top; t += MIN) {
    let o = 0, h = 0, l = 0, c = 0;
    for (let i = 0; i < n; i++) { const b = A[i].get(t); if (b) { o += w[i] * Math.log(b[0]); h += w[i] * Math.log(b[1]); l += w[i] * Math.log(b[2]); c += w[i] * Math.log(b[3]); prev[i] = b[3]; } else { const p = w[i] * Math.log(prev[i]); o += p; h += p; l += p; c += p; } }   // no trade in this minute: its last price
    out.push({ t, o: K * Math.exp(o), h: K * Math.exp(h), l: K * Math.exp(l), c: K * Math.exp(c) });
    if (at) at.forEach((q, p) => PL[p].push(q.reduce((z, i) => z + Math.log(prev[i]), 0) / q.length));
  }
  return out;
}
let before = null;   // each member's close before the newest minute, for the quick path
function cur() {
  if (!top) return null; let h = 0, l = 0, c = 0;
  if (!before || before.t !== top) before = { t: top, p: coins.map(x => { const m = M.get(x); let q = top - MIN; while (!m.has(q) && q > top - 5 * DAY) q -= MIN; return m.get(q)[3]; }) };
  coins.forEach((x, i) => { const b = M.get(x).get(top), w = W.get(x); if (b) { h += w * Math.log(b[1]); l += w * Math.log(b[2]); c += w * Math.log(b[3]); } else { const p = w * Math.log(before.p[i]); h += p; l += p; c += p; } });
  return { t: top, h: K * Math.exp(h), l: K * Math.exp(l), c: K * Math.exp(c) };
}
// the parts one by one: the log of each part's level, a value a minute (as rows()), and the newest one
const linesNow = () => parts.map(p => p.list.reduce((z, c) => { const b = M.get(c).get(top); return z + Math.log(b ? b[3] : before.p[coins.indexOf(c)]); }, 0) / p.list.length);
function stream() {
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} }
  const w = ws = new WebSocket('wss://api.hyperliquid.xyz/ws'); heard = Date.now();
  w.onopen = () => { for (const coin of [...coins.filter(c => !isF(c)), ...Object.values(ext)]) w.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin, interval: '1m' } })); };
  w.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.channel !== 'candle' || !m.data || !M.has(m.data.s)) return;
    const r = m.data; heard = Date.now(); put(r.s, r); if (!coins.includes(r.s)) { before = null; futs().then(fullFn); return; }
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
  parts: PG.parts ? parts.map(p => ({ name: p.name, color: p.color })) : null, lines: () => PL, linesNow,
  draw: () => grouped ? `${PG.key}:${asof}` : PG.key,   // drawings on a nightly list stay with that list
  series() { const a = rows(); if (!a) return null; const s = a[0].t, n = a.length; return { rows: a, bad: 0, closed: n - (a[n - 1].t + MIN > Date.now() ? 1 : 0), from: s + WARM }; },   // the averages need the first half day
  cur,
  note: () => ws && Date.now() - heard > 60000 ? 'Hyperliquid stream lost, reconnecting' : '',
  async live(tick, full) {
    tickFn = tick; fullFn = full; stream(); const F = coins.filter(isF).map(c => c.slice(4)); if (F.length) { NsbLive.on((kind, s) => { if (s && !F.includes(s)) return; const c = s && NsbLive.cur(s), m = s && M.get('fut:' + s); if (kind === 'tick' && c && m && c.t === top) { m.set(c.t, [c.o, c.h, c.l, c.c, 0]); tickFn(); } else if (!kind || kind !== 'tick' || (c && c.t > top)) futs().then(() => { before = null; fullFn(); }); }); NsbLive.start('VPS live stream (CME)', () => F, () => ({ want: F })); } setInterval(save, 5 * MIN); window.addEventListener('pagehide', save); setTimeout(save, 5000);
    setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"method":"ping"}'); if (Date.now() - heard > 60000) again(); }, 20000);
    const e = document.getElementById(side + '-members'), list = PG.parts ? parts.map(p => p.list.length > 1 ? `${p.name} (${p.list.map(tk).join(' ')})` : p.name).join(' + ') : coins.map(tk).join(' · '); e.textContent = list;
    if (coins.length === 1) e.title = `${PG.name}: one perpetual on Hyperliquid, its own price.`; else if (PG.about) e.title = PG.about; else e.title = `${PG.name}: ${PG.parts ? `${parts.length} parts, each counts the same` : `${coins.length} Hyperliquid stock perps, each counts the same`}: ${list}. 1000 = ${typeof since === 'number' ? new Date(since).toLocaleString('en-GB', { timeZone: 'America/New_York', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' New York' : since}.${asof ? ` Leaders from the Groups review of ${asof}, renewed every night.` : ''}`;
  },
  get state() { return { coins, ref, K, asof, since, M }; },   // for checks
};
}
const H = window.RDX_HL, one = H.both && source(H.both, 'L');
window.RdxWaveSources = one ? { L: one, R: one, lines: true } : { L: H.L.fut || source(H.L, 'L'), R: H.R.fut || source(H.R, 'R') };   // a name: that futures market, from rdxwave.js
})();
