/* Indra Quant Signal Board: WKE Shadow (owner 02/01/2027: "make a weekend shadow chart - WKE Shadow where u show the current xyz 100, the shadow
   mnq tracing the xyz100 and the actual stopped mnq at friday close"). One chart, one price scale:
     XYZ100       Hyperliquid's Nasdaq 100 perp, which trades all weekend
     MNQ          the real futures, up to their last price before the break; that price then runs on as a flat dashed line
     Shadow MNQ   that last price moved by the same % as XYZ100 has moved since that minute
   A break is any stop of 12 hours or more (weekends, holidays beside them). Once the futures trade again the shadow ends, the real MNQ runs on,
   and the page says how far off it was; the next break takes its place. The saved minutes: data/futures/1m (MNQ), data/1m (XYZ100). */
(() => {
'use strict';
const LW = LightweightCharts, MIN = 60000, H = 60 * MIN, DAY = 24 * H, COIN = 'xyz:XYZ100', SYM = 'MNQ', API = 'https://api.hyperliquid.xyz/info', LONG = 12 * H;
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
const num = (v, d = 2) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), sign = (v, d) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), d)}`;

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
  const [j] = await Promise.all([getJson('data/futures/1m/index.json'), NsbRolls.load()]), all = ((Array.isArray(j) ? j : j && j.dates) || []).map(String).sort().reverse();
  const read = ds => Promise.all(ds.map(async d => { const f = await getJson(`data/futures/1m/${d}.json`); for (const [t, o, h, l, c] of (f && f[SYM]) || []) F.set(t * 1000, [o, h, l, c]); }));
  if (more) { await read(all.slice(0, 2)); return; }
  for (got = 0; got < 12;) { await read(all.slice(got, got + 3)); got += 3; const a = F.size ? mnq() : [], B = a.length ? last(a, Date.now()) : null; if (B && a[0].t < NsbCme.day0(B.stop.t) + 3 * H) return; }
  if (!F.size) throw new Error('no saved MNQ prices');
}
function mnq() {
  const by = new Map(F); for (const b of NsbLive.bars(SYM)) if (ok(b.c)) by.set(b.t, [b.o, b.h, b.l, b.c]);
  return NsbRolls.adjust(SYM, [...by].sort((a, b) => a[0] - b[0]).map(([t, b]) => ({ t, o: b[0], h: b[1], l: b[2], c: b[3] })));
}
async function perp(from) {   // Hyperliquid answers with at most its last 5000 minutes
  for (let i = 0; ; i++) {
    try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'candleSnapshot', req: { coin: COIN, interval: '1m', startTime: Math.max(from, Date.now() - 4990 * MIN), endTime: Date.now() } }) }); if (!r.ok) throw new Error(`Hyperliquid ${r.status}`); (await r.json()).forEach(put); return; }
    catch (e) { if (i >= 6) throw new Error('no XYZ100 prices from Hyperliquid'); $('loading-text').textContent = 'Hyperliquid is busy, trying again…'; await sleep(Math.min(15000, 1500 * 2 ** i)); }
  }
}
async function older(from) {   // before that: the board's daily files
  const first = Math.min(...M.keys()), days = []; for (let d = Math.floor(from / DAY) * DAY; d < first; d += DAY) days.push(new Date(d).toISOString().slice(0, 10));
  await Promise.all(days.map(async k => { const j = await getJson(`data/1m/${k}.json`).catch(() => null); for (const b of (j && j.coins && j.coins[COIN]) || []) if (!M.has(b[0])) M.set(b[0], b.slice(1, 5)); }));
}
function stream() {
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} }
  const w = ws = new WebSocket('wss://api.hyperliquid.xyz/ws'); heard = Date.now();
  w.onopen = () => w.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin: COIN, interval: '1m' } }));
  w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.channel === 'pong') { heard = Date.now(); return; } if (m.channel !== 'candle' || !m.data || m.data.s !== COIN) return; heard = Date.now(); const was = top; put(m.data); if (m.data.t === was) move(); else full(); };
  w.onclose = () => { if (ws === w) again(); };
}
let busy = false;
async function again() { if (busy) return; busy = true; try { await sleep(3000); stream(); await perp(Math.max(0, top - 5 * MIN)); full(); } catch (e) { /* the watch asks again */ } busy = false; }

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
  S.now = rows[rows.length - 1].c; return S;
}

// ---- the chart ---------------------------------------------------------------------------------------------------------------------
class Layer { constructor(draw) { this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => { if (this.p) draw(s.context, this.p.chart, s.mediaSize.width, s.mediaSize.height); }) }) }]; } attached(p) { this.p = p; } detached() { this.p = null; } paneViews() { return this.views; } updateAllViews() {} }
let chart = null, L = {}, S = null, touched = false, hover = null;
const zoned = () => ({ timeScale: { tickMarkFormatter: (t, type) => { const z = zp(t * 1000); return type < 3 ? `${z.wd} ${z.d} ${z.hh}:${z.mm}` : `${z.hh}:${z.mm}`; } }, localization: { timeFormatter: t => label(t * 1000) } });
function make() {
  const z = zoned();
  chart = LW.createChart($('chart'), { autoSize: true, layout: { background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: 13, fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif', attributionLogo: false }, grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
    rightPriceScale: { borderVisible: false, minimumWidth: 90, scaleMargins: { top: 0.1, bottom: 0.08 } }, timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 10, minBarSpacing: 0.05, ...z.timeScale }, localization: z.localization,
    crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: C.cross, style: 2, labelBackgroundColor: C.label }, horzLine: { color: C.cross, style: 2, labelBackgroundColor: C.label } } });
  const ln = (color, w, title, x) => chart.addLineSeries({ color, lineWidth: w, title, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false, priceFormat: { type: 'price', precision: 2, minMove: 0.01 }, ...(x || {}) });
  L = { x: ln(C.xyz, 2, 'XYZ100'), m: ln(C.mnq, 2, 'MNQ'), f: ln(C.mnq, 2, 'MNQ stopped', { lineStyle: 2 }), s: ln(C.sh, 3, 'Shadow MNQ') };
  L.x.attachPrimitive(new Layer((g, c, w, h) => {   // the break is shaded
    if (!S) return; const ts = c.timeScale(), i = S.t.indexOf(S.stop.t), j = S.open ? S.t.indexOf(S.open.t) : S.t.length + 1e4, a = Math.max(0, ts.logicalToCoordinate(i)), b = Math.min(w, ts.logicalToCoordinate(j)); if (b > a) { g.fillStyle = C.shut; g.fillRect(a, 0, b - a, h); }
  }));
  for (const ev of ['pointerdown', 'wheel', 'touchstart']) $('chart').addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });
  chart.subscribeCrosshairMove(p => { hover = p.time === undefined ? null : p.time * 1000; legend(); });
  let bars = null, of = null;
  NsbDraw.setup({ key: 'nsb.wkeshadow.draw', extra: true, when: label });
  NsbDraw.add({ id: 'wkeshadow', chart, series: L.x, el: $('chart'), bars: () => { if (!S) return []; if (of !== S) { of = S; bars = S.t.map((t, i) => ({ time: t, open: S.x[i] || S.stop.c, close: S.x[i] || S.stop.c })); } return bars; }, tf: () => 1, fmt: v => v.toFixed(2), days: 'cme' });
}
const pts = a => S.t.map((t, i) => a[i] === null ? { time: t / 1000 } : { time: t / 1000, value: a[i] });
function draw() {
  const r = touched ? chart.timeScale().getVisibleLogicalRange() : null, n = S ? S.t.length : 0, first = S ? S.t[0] : 0, was = S; S = build(); if (!S) { S = was; return; }
  const i0 = S.t.indexOf(S.stop.t), i1 = S.open ? S.t.indexOf(S.open.t) : S.t.length, closed = !S.open;
  L.x.setData(pts(S.x)); L.m.setData(pts(S.m).map((p, i) => i === i0 && S.open ? { ...p, color: 'rgba(0,0,0,0)' } : p)); L.s.setData(pts(S.s)); L.f.setData(S.t.map((t, i) => i >= i0 && i < i1 ? { time: t / 1000, value: S.stop.c } : { time: t / 1000 }));
  for (const [l, on, title] of [[L.m, !closed, 'MNQ'], [L.f, closed, 'MNQ stopped'], [L.s, closed, 'Shadow MNQ']]) l.applyOptions({ lastValueVisible: on, title: on ? title : '' });
  if (r && first === S.t[0]) { const add = r.to >= n - 1 ? S.t.length - n : 0; chart.timeScale().setVisibleLogicalRange({ from: r.from + add, to: r.to + add }); } else newest();
  legend(); NsbDraw.redraw();
}
function newest() { if (S) chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, S.t.indexOf(S.stop.t) - 240), to: S.t.length + Math.max(20, S.t.length * 0.02) }); }   // from 4 hours before the stop
function tick() {
  const n = S ? S.t.length - 1 : -1, b = M.get(top); if (!S || S.t[n] !== top || !b) { draw(); return; }
  S.x[n] = b[3]; L.x.update({ time: top / 1000, value: b[3] }); if (!S.open && S.k) { S.s[n] = b[3] * S.k; L.s.update({ time: top / 1000, value: S.s[n] }); } legend();
}
function legend() {
  if (!S) return; const n = S.t.length - 1; let j = n; if (hover !== null) { const q = Math.round((hover - S.t[0]) / MIN); if (q >= 0 && q <= n) j = q; }
  const set = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } }, cls = v => v > 0 ? 'up' : v < 0 ? 'down' : '', i1 = S.open ? S.t.indexOf(S.open.t) - 1 : n, sh = S.s[i1], x = S.x[i1];
  const d = ok(sh) ? sh - S.stop.c : null, pc = d === null ? null : d / S.stop.c * 100;
  set('c-sh', d === null ? '<b>-</b><small>XYZ100 has no price at the stop</small>' : `<b>${num(Math.round(sh * 4) / 4)}</b><small class="${cls(d)}">${sign(d, 0)} points, ${sign(pc, 2)}%</small>`);
  set('c-m', `<b>${num(S.stop.c)}</b><small>${label(S.stop.t)}</small>`);
  set('c-x', ok(S.x[n]) ? `<b>${num(S.x[n])}</b><small class="${cls(S.base ? S.x[n] - S.base : 0)}">${S.base ? `${sign((S.x[n] / S.base - 1) * 100, 2)}% since MNQ stopped` : ''}</small>` : '<b>-</b>');
  if (S.open) { const miss = ok(sh) ? S.open.o - sh : null; set('k-o', 'MNQ opened'); set('c-o', `<b>${num(S.open.o)}</b><small>${label(S.open.t)}${miss === null ? '' : `, ${num(Math.abs(miss), 0)} points ${miss >= 0 ? 'above' : 'below'} the shadow`}</small>`); set('k-sh', 'Shadow MNQ at the open'); }
  else { const w = S.due - Date.now(), h = Math.floor(w / H), m = Math.floor(w % H / MIN); set('k-o', 'MNQ opens'); set('c-o', `<b>${label(S.due)}</b><small>${w > 0 ? `in ${h} h ${m} min` : 'waiting for its first price'}</small>`); set('k-sh', 'Shadow MNQ now'); }
  const one = (name, v, col) => ok(v) ? `<span style="color:${col}">${name} ${num(v)}</span>` : '', i0 = S.t.indexOf(S.stop.t);
  set('tag', `<span>${label(S.t[j])}</span>${one('XYZ100', S.x[j], C.xyz)}${one('Shadow MNQ', S.s[j], C.sh)}${one('MNQ', S.m[j] !== null ? S.m[j] : j > i0 && j <= i1 ? S.stop.c : null, C.mnq)}`);
  $('note').textContent = ws && Date.now() - heard > 60000 ? 'Hyperliquid stream lost, reconnecting' : '';
}
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (!timer) timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, Math.max(0, due - Date.now())); }; };
const move = calm(tick, 330), full = calm(draw, 700);

async function start() {
  NsbLive.start('VPS live stream (CME)', () => [SYM], () => ({ want: [SYM] })); await Promise.all([futures(), perp(0), NsbLive.ready(2500)]);
  const B = last(mnq(), Date.now()); if (!B) throw new Error('no weekend in the saved prices'); await older(NsbCme.day0(B.stop.t));
  make(); draw(); $('loading').hidden = true; stream();
  NsbLive.on((kind, s) => { if (!s || s === SYM) full(); });
  setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"method":"ping"}'); if (Date.now() - heard > 60000) again(); legend(); }, 20000);
  setInterval(() => { futures(true).then(full).catch(() => {}); }, 10 * MIN);
  new ResizeObserver(calm(() => { if (!touched) newest(); }, 250)).observe($('chart'));
  const zone = z => { TZ = z === 'IST' ? 'IST' : 'ET'; chart.applyOptions(zoned()); legend(); };
  window.addEventListener('nsb:tz', e => zone(e.detail)); window.addEventListener('storage', e => { if (e.key === 'nsb.rdx.tz' && e.newValue) zone(e.newValue); });
}
window.addEventListener('DOMContentLoaded', () => { start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.WkeShadow = { get S() { return S; }, M, last, mnq, opens, build, tick };   // for checks
})();
