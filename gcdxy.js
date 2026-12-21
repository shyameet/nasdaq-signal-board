/* Indra Quant Signal Board: the GC:DXY page (owner 21/12/2026: "a page on the signal board where we will have a split grid ... the 1m
   mgc chart with all the indicators that i have on my tv mgc chart right now with the exact settings and color plots ... on the other
   grid a 1m dxy chart with all indicators matching those on the mgc chart"; "Call the page GC:DXY").
   Both charts share one row of minutes, so they scroll, zoom and carry one cursor together. The maths is gcdxy-calc.js.
   Gold: the saved futures minutes + the VPS stream (MGC), contract switches smoothed (rolls.js). Dollar index: the saved index minutes +
   the stream (DXY: the official minutes come about 10 minutes late, the newest are built from live currency quotes).
   The lines move with each price; the trend state, the range MACD and the trades change only when a minute closes. */
(() => {
'use strict';
const MIN = 60000, SHOW = 5, FIRST = 480;   // sessions drawn; minutes on screen at first
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v);
const K = GcDxyCalc.CFG, LW = LightweightCharts;
const C = { bg: '#0f0f0f', grid: 'rgba(242, 242, 242, 0.06)', text: '#9aa4b2', up: '#089981', dn: '#f23645', cross: 'rgba(232, 238, 246, 0.8)', label: '#283240' };
const TZS = { ET: 'America/New_York', IST: 'Asia/Kolkata' }, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let TZ = (() => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } })();
const FM = {};
function zp(ms) {
  const f = FM[TZ] || (FM[TZ] = new Intl.DateTimeFormat('en-GB', { timeZone: TZS[TZ], month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value; return { mo: +o.month - 1, d: +o.day, wd: o.weekday, hh: o.hour, mm: o.minute };
}
const label = t => { const z = zp(t); return `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm} ${TZ}`; };
const usd = v => (v >= 0 ? '+$' : '-$') + Math.abs(Math.round(v)).toLocaleString('en-US');

// ---- settings: his TradingView chart's (gcdxy-calc.js) with your own changes from the Settings window on top, kept in this browser ----
const CFG_KEY = 'nsb.gcdxy.cfg', DEF = JSON.parse(JSON.stringify(K));
const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }, stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
(function merge(base, over) {   // only settings the page still has, of the same kind; a list of timeframes as typed
  if (!over || typeof over !== 'object') return;
  for (const k of Object.keys(base)) { if (!(k in over)) continue; const b = base[k], o = over[k];
    if (Array.isArray(b) && typeof b[0] === 'number') { if (Array.isArray(o) && o.length && o.every(x => x > 0)) base[k] = o.slice(); }
    else if (b && typeof b === 'object') merge(b, o); else if (typeof b === typeof o) base[k] = o; }
})(K, stored(CFG_KEY));

// the two markets. Gold's target / stop are his $ after fees / $ on his micros (2.8 / 12.3 points with his settings). The index has no
// contract, so its boxes use the same two distances in its own scale: a usual minute moves 1.8 points on gold and 0.008 on the index ->
// 0.012 / 0.055; its results are in points and dpp only feeds the day caps. range: his Trend Trades range (MGC 15 ticks, others 6)
const MK = (() => {
  const T = K.tt, fee = T.fee * T.qty, dpp = 10 * T.qty, tp = Math.ceil((T.tgt + fee) / dpp / 0.1 - 1e-9) * 0.1, sl = Math.max(0.1, Math.floor(T.stop / dpp / 0.1 + 1e-9) * 0.1);
  return { gc: { sym: 'MGC', dig: 1, mdig: 2, tick: 0.1, range: K.range.gc, tp: +tp.toFixed(1), sl: +sl.toFixed(1), dpp, fee, money: true, vol: true },
    dx: { sym: 'DXY', dig: 3, mdig: 4, tick: 0.001, range: K.range.dx, tp: T.dxTp, sl: T.dxSl, dpp: tp * dpp / T.dxTp, fee, money: false, vol: false } };
})();

// ---- the panes and their lines. What is switched off, minimised or moved is the same on both charts and kept in this browser (owner
// 21/12/2026: "ability to minimise and toggle indicators", "all features that we have built in the previous pages of groups"). A
// switched-off line is only hidden: the trades still use it ----
const wn = x => `${x.tf}m ${x.n}-${x.s}`, tfs = a => [...new Set(a.filter(x => x.on).map(x => x.tf + 'm'))].join(' ');
const MENU = [
  { id: 'main', name: 'Price', h: 388, items: [...K.ma.map((n, j) => ['e' + j, 'EMA ' + n]), ['mid', 'Mid line'], ...K.opens.map((q, j) => ['o' + j, q.name]), ['pc0', 'Prior close'], ['s1', 'Short 1: DXY + MGC'], ['s2', 'Short 2: no Globex'], ['s3', 'Short 3: MGC only'], ['s4', 'Short 4: MGC, no Globex'], ['g1', 'Long 1: DXY + MGC'], ['g2', 'Long 2: no Globex'], ['g3', 'Long 3: MGC only'], ['g4', 'Long 4: MGC, no Globex'], ['tr', 'Trades'], ['ds', 'Day separators']] },
  { id: 'pr', name: 'Range MACD', h: 105, items: [] },
  { id: 'pm', name: 'MACD', h: 80, items: K.macd.map((x, j) => ['m' + j, x.tf + 'm', x.on]) },
  { id: 'pa', name: 'Waves ' + tfs(K.waveA), h: 105, items: K.waveA.map((x, j) => ['a' + j, wn(x), x.on]) },
  { id: 'pb', name: 'Waves ' + tfs(K.waveB), h: 105, items: K.waveB.map((x, j) => ['b' + j, wn(x), x.on]) }];
const PANES = MENU.map(p => p.id), SUBS = PANES.slice(1), PNAME = Object.fromEntries(MENU.map(p => [p.id, p.name]));
const DEF_ON = Object.fromEntries(MENU.flatMap(p => [...(p.id === 'main' ? [] : [[p.id, true]]), ...p.items.map(([k, , on]) => [k, on !== false])]));
const DEF_MIN = Object.fromEntries(PANES.map(k => [k, false]));
const bools = (key, d) => { const v = stored(key) || {}, o = { ...d }; for (const k in d) if (typeof v[k] === 'boolean') o[k] = v[k]; return o; };
const ON = bools('nsb.gcdxy.on', DEF_ON), MINI = bools('nsb.gcdxy.min', DEF_MIN);
let ORDER = (v => Array.isArray(v) && v.length === PANES.length && PANES.every(k => v.includes(k)) ? v : PANES.slice())(stored('nsb.gcdxy.order'));

// ---- data -----------------------------------------------------------------------------------------------------------------------
async function getJson(u) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { cache: 'no-cache' }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.json(); }
    catch (e) { if (i >= 2) throw e; await new Promise(z => setTimeout(z, 500 * (i + 1))); }
  }
}
const D = { gc: null, dx: null, days: { gc: [], dx: [] }, files: new Map() };
const file = u => { if (!D.files.has(u)) D.files.set(u, getJson(u).catch(e => { D.files.delete(u); throw e; })); return D.files.get(u); };
// a listed day that does not come (a lost request, a file being replaced) leaves a hole that would shift every average and the signals: it
// is tried again until it comes, and the chart says so meanwhile
const MISS = { gc: new Set(), dx: new Set() };
async function dayFile(k, u) {
  for (let i = 0; i < 3; i++) { try { const j = await file(u); if (j) { MISS[k].delete(u); return j; } } catch (e) { /* again below */ } D.files.delete(u); await new Promise(z => setTimeout(z, 700 * (i + 1))); }
  MISS[k].add(u); return null;
}
async function loadGc() {
  const [j, sw] = await Promise.all([getJson('data/futures/1m/index.json'), file('data/swing/MGC.json'), NsbRolls.load()]);
  const days = ((Array.isArray(j) ? j : j && j.dates) || []).map(String).sort();
  const fs = await Promise.all(days.slice(-10).map(k => dayFile('gc', `data/futures/1m/${k}.json`))); D.days.gc = days;
  D.gc = { rows: fs.flatMap(f => ((f || {}).MGC || []).map(([t, o, h, l, c, v]) => ({ t: t * 1000, o, h, l, c, v }))), hours: ((sw || {})['60'] || []).map(r => ({ t: r[0] * 1000, c: r[4] })) };
}
async function loadDx() {
  const [j, dd] = await Promise.all([getJson('data/index/1m/index.json'), file('data/daily/DXY.json')]);
  const days = ((j || {}).dates || []).map(String).sort();
  const fs = await Promise.all(days.slice(-30).map(k => dayFile('dx', `data/index/1m/${k}/DXY.json`))); D.days.dx = days;
  D.dx = { rows: fs.flatMap(f => (f || []).map(([t, o, h, l, c]) => ({ t, o, h, l, c }))), days: ((dd || {}).sessions || []).map(s => ({ no: Math.round(Date.parse(s[0] + 'T00:00:00Z') / 86400000), c: s[4] })) };
}
function series(k) {   // one market's minutes, oldest first, with the older bars its long timeframes need
  const d = D[k], mk = MK[k]; if (!d) return null;
  const by = new Map(); for (const b of d.rows) by.set(b.t, b);
  for (const b of NsbLive.bars(mk.sym)) if (ok(b.c)) by.set(b.t, b);
  let a = [...by.values()].sort((x, y) => x.t - y.t), pre = [];
  if (!a.length) return null;
  if (k === 'gc') {
    a = NsbRolls.adjust('MGC', a);
    const at = new Map(a.map(b => [b.t, b.c])), gaps = [];   // the hourly file is back-adjusted: moved onto the minutes' contract
    for (const r of d.hours) { const x = at.get(r.t + 59 * MIN); if (x !== undefined) gaps.push(x - r.c); }
    gaps.sort((x, y) => x - y); const off = gaps.length ? gaps[gaps.length >> 1] : 0;
    pre = d.hours.filter(r => r.t < a[0].t).map(r => ({ t: r.t, c: r.c + off }));
  }
  const n = a.length, m = { t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), v: new Float64Array(n) };
  a.forEach((b, i) => { m.t[i] = b.t; m.o[i] = b.o; m.h[i] = b.h; m.l[i] = b.l; m.c[i] = b.c; m.v[i] = b.v || 0; });
  const cur = NsbLive.cur(mk.sym);
  return { m, pre, days: d.days || null, forming: !!cur && cur.t === m.t[n - 1] };
}

// ---- charts -----------------------------------------------------------------------------------------------------------------------
const GRID = { t: [], at: new Map(), v: 0, days: [] };   // the minutes both charts share (either market traded), oldest first
const zoned = () => ({ timeScale: { tickMarkFormatter: (t, type) => { const z = zp(t * 1000); return type < 3 ? `${z.d} ${MON[z.mo]}` : `${z.hh}:${z.mm}`; } }, localization: { timeFormatter: t => label(t * 1000) } });
const opts = main => { const z = zoned(); return {
  autoSize: true,
  layout: { background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: main ? 12 : 11, fontFamily: '"IBM Plex Mono", ui-monospace, Consolas, monospace', attributionLogo: false },
  grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
  rightPriceScale: { borderVisible: false, minimumWidth: 74 },
  timeScale: { visible: main, borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 14, minBarSpacing: 0.05, ...z.timeScale }, localization: z.localization,
  crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: C.cross, style: 2, labelBackgroundColor: C.label }, horzLine: { color: C.cross, style: 2, labelBackgroundColor: C.label } },
}; };
const LAYERS = [];
class Layer {   // a canvas layer on a pane
  constructor(z, draw) {
    LAYERS.push(this);
    this.views = [{ zOrder: () => z, renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => { if (this.p) draw(s.context, this.p.chart, this.p.series, s.mediaSize.width, s.mediaSize.height); }) }) }];
  }
  attached(p) { this.p = p; }
  detached() { this.p = null; }
  paneViews() { return this.views; }
  updateAllViews() {}
}
const repaint = () => { for (const l of LAYERS) if (l.p) l.p.requestUpdate(); };
const xAt = (chart, i) => chart.timeScale().logicalToCoordinate(i);

// range / Renko / tick candles for the price pane, built from the 1-minute ones as on the Group charts and RDX pages (its buildBars):
// m = { t, o, h, l, c, v }, minutes i0 .. N-1; each bar { o, h, l, c, i: its minute, tm: a rising time in seconds }
function buildBars(m, i0, N, mode, size) {
  const out = []; if (!(size > 0) || i0 >= N) return out;
  const path = i => m.c[i] >= m.o[i] ? [m.o[i], m.l[i], m.h[i], m.c[i]] : [m.o[i], m.h[i], m.l[i], m.c[i]];
  if (mode === 'Tick') {   // a bar every `size` contracts: each minute's spread evenly along its path
    let b = null, c0 = 0;
    const add = (p, i) => { if (!b) b = { o: p, h: p, l: p, c: p, i }; b.h = Math.max(b.h, p); b.l = Math.min(b.l, p); b.c = p; b.i = i; };
    for (let i = i0; i < N; i++) { const q = path(i), n = m.v[i] > 0 ? m.v[i] : 0; add(q[0], i);
      for (let k = 1; k < 4; k++) { const a = q[k - 1], z = q[k]; let w = n / 3, done = 0, guard = 0;
        while (c0 + w >= size && guard++ < 2000) { const need = size - c0; done += need; const p = a + (z - a) * Math.min(1, done / (n / 3 || 1)); add(p, i); out.push(b); b = null; add(p, i); w -= need; c0 = 0; }
        add(z, i); c0 += w; } }
    if (b) out.push(b);
  } else if (mode === 'Range') {
    let b = { o: m.o[i0], h: m.o[i0], l: m.o[i0], c: m.o[i0], i: i0 };
    const go = (p, i) => { let guard = 0;
      while (guard++ < 500) {
        if (p > b.h) { if (p - b.l >= size - 1e-9) { const x = b.l + size; b.h = x; b.c = x; b.i = i; out.push(b); b = { o: x, h: x, l: x, c: x, i }; if (p > x + 1e-9) continue; break; } b.h = p; }
        if (p < b.l) { if (b.h - p >= size - 1e-9) { const x = b.h - size; b.l = x; b.c = x; b.i = i; out.push(b); b = { o: x, h: x, l: x, c: x, i }; if (p < x - 1e-9) continue; break; } b.l = p; }
        b.c = p; b.i = i; break; } };
    for (let i = i0; i < N; i++) for (const p of path(i)) go(p, i);
    out.push(b);
  } else {   // classic Renko: a reversal needs a brick's size beyond the other end
    let top = m.c[i0], bot = m.c[i0];
    for (let i = i0; i < N; i++) for (const p of path(i)) { let guard = 0;
      while (p >= top + size - 1e-9 && guard++ < 500) { out.push({ o: top, h: top + size, l: top, c: top + size, i }); bot = top; top += size; }
      guard = 0; while (p <= bot - size + 1e-9 && guard++ < 500) { out.push({ o: bot, h: bot, l: bot - size, c: bot - size, i }); top = bot; bot -= size; } }
    const lp = m.c[N - 1], lb = out.length ? out[out.length - 1].c : m.c[i0]; out.push({ o: lb, h: Math.max(lb, lp), l: Math.min(lb, lp), c: lp, i: N - 1 });
  }
  if (out.length > 40000) out.splice(0, out.length - 40000);   // a size far too small: the newest bars
  let last = -Infinity; for (const b of out) { b.tm = Math.max(m.t[b.i] / 1000, last + 1); last = b.tm; }
  return out;
}

const V = {};
let hover = null, touched = false, lead = null;   // lead: the pane you are on; only its scrolling moves the others
const MODES = ['1m', 'Range', 'Renko', 'Tick'];

class View {
  constructor(k) {
    this.k = k; this.mk = MK[k]; this.R = null; this.S = null; this.pos = new Map(); this.w = 74; this.ch = {}; this.bars = null;
    const mk = this.mk, md = stored('nsb.gcdxy.bars.' + k); this.mode = MODES.includes(md) && (md !== 'Tick' || mk.vol) ? md : '1m';
    for (const id of PANES) this.ch[id] = LW.createChart($(`${k}-${id}`), opts(id === 'main'));
    const M = this.ch.main, pf = d => ({ type: 'price', precision: d, minMove: Math.pow(10, -d) });
    const ln = (chart, w, d, x) => chart.addLineSeries({ color: '#888', lineWidth: Math.max(1, Math.min(4, Math.round(w))), priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: pf(d), ...(x || {}) });
    this.candles = M.addCandlestickSeries({ upColor: C.up, downColor: C.dn, borderUpColor: C.up, borderDownColor: C.dn, wickUpColor: C.up, wickDownColor: C.dn, priceFormat: pf(mk.dig) });
    this.candles.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0.08 } });
    // every line: { key: its switch, id: its pane, s: the series, f: R -> [values, colour of minute i] }
    const hz = 'rgb(184, 184, 184)', wz = 'rgba(120, 123, 134, 0.6)', sg = q => [q.v, i => q.v[i] > 0 ? q.up : q.dn];
    this.zero = {}; for (const id of SUBS) this.zero[id] = ln(this.ch[id], id === 'pa' || id === 'pb' ? 3 : 2, id === 'pm' ? mk.mdig : 1, { color: id === 'pa' || id === 'pb' ? wz : hz });
    const L = this.L = [], add = (key, id, w, d, f, x) => L.push({ key, id, f, s: ln(this.ch[id], w, d, x) });
    K.ma.forEach((n, j) => add('e' + j, 'main', K.maW, mk.dig, R => [R.ma[j].v, R.ma[j].col], j === 2 ? { lineStyle: 2 } : null));   // his styles: the third one dashed
    add('mid', 'main', K.maW, mk.dig, R => [R.mid.v, R.mid.col]);
    add('pr', 'pr', K.range.w, 2, R => sg(R.range));
    K.macd.forEach((x, j) => add('m' + j, 'pm', K.macdW, mk.mdig, R => sg(R.macd[j])));
    K.waveA.forEach((x, j) => add('a' + j, 'pa', K.waveW, 1, R => sg(R.waveA[j]))); K.waveB.forEach((x, j) => add('b' + j, 'pb', K.waveW, 1, R => sg(R.waveB[j])));
    for (const { id, s } of this.all()) s.attachPrimitive(new Layer('bottom', (g, c, q, w, h) => this.daySeps(g, c, w, h, id)));
    this.candles.attachPrimitive(new Layer('bottom', (g, c, s) => this.under(g, c, s)));
    this.candles.attachPrimitive(new Layer('top', (g, c, s, w) => this.over(g, c, s, w)));
    this.zero.pr.attachPrimitive(new Layer('top', (g, c, s, w, h) => this.triangles(g, c, h)));
    this.drawing = NsbDraw.add({ id: 'gcdxy:' + mk.sym, chart: M, series: this.candles, el: $(`${k}-main`), bars: () => this.drawBars(), tf: () => 1, fmt: v => v.toFixed(mk.dig), days: 'cme' });
    for (const id of SUBS) this.drawing.pane(this.ch[id], this.zero[id]);
    $(`${k}-bt`).innerHTML = MODES.map(x => `<button type="button" data-b="${x}"${x === 'Tick' && !mk.vol ? ' disabled title="An index has no trade count"' : x === 'Tick' ? ' title="A bar every N contracts"' : ''}>${x}</button>`).join('');
    $(`${k}-bt`).addEventListener('click', e => { const b = e.target.dataset.b; if (b && !e.target.disabled && b !== this.mode) { const r = this.view(); this.mode = b; store('nsb.gcdxy.bars.' + k, b); this.modes(); this.draw(); show(r); } });
    $(`${k}-bsv`).addEventListener('change', e => { const v = +e.target.value; if (!(v > 0)) { this.modes(); return; } const r = this.view(); K.bars[k][this.mode] = v; saveCfg(); this.draw(); show(r); });
    this.modes();
  }
  modes() {   // the candle switch and its size box
    for (const b of $(`${this.k}-bt`).children) b.setAttribute('aria-pressed', String(b.dataset.b === this.mode));
    const t = this.mode === '1m'; $(`${this.k}-bs`).hidden = t; if (!t) { $(`${this.k}-bsv`).value = K.bars[this.k][this.mode]; $(`${this.k}-bsu`).textContent = this.mode === 'Tick' ? 'contracts' : 'ticks'; }
  }
  all() { return PANES.map(id => ({ v: this, id, c: this.ch[id], s: id === 'main' ? this.candles : this.zero[id] })); }
  apply() {   // the switches, the order and the minimised panes, as chosen
    let main = false; for (const l of this.L) { l.s.applyOptions({ visible: ON[l.key] }); if (ON[l.key] && l.due && this.idx) { if (l.id === 'main' && this.bars) main = true; else this.put(l); } }
    if (main) { const r = this.view(); this.drawMain(); show(r); }
    const low = [...ORDER].reverse().find(id => !MINI[id] && (id === 'main' || ON[id]));   // the time axis: under the price and under the lowest open pane
    ORDER.forEach((id, i) => { const e = $(`${this.k}-${id}`); e.style.order = i; e.classList.toggle('first', !i); e.classList.toggle('off', id !== 'main' && !ON[id]); e.classList.toggle('mini', MINI[id]);
      this.ch[id].applyOptions({ timeScale: { visible: id === 'main' || id === low } }); });
    this.legend();
  }
  // ---- the price pane's own bars (range, Renko, tick) against the shared minutes: gp[b] = where bar b sits among the minutes ----
  makeBars() {
    this.bars = null; this.gp = null; if (this.mode === '1m') return;
    const m = this.S.m; let i0 = 0; while (i0 < this.N && m.t[i0] < GRID.t[0]) i0++;
    const size = K.bars[this.k][this.mode] * (this.mode === 'Tick' ? 1 : this.mk.tick), B = buildBars(m, i0, this.N, this.mode, size); if (!B.length) return;
    this.bars = B; this.gp = new Float64Array(B.length);
    for (let a = 0; a < B.length;) { let b = a; while (b + 1 < B.length && B[b + 1].i === B[a].i) b++; const g = GRID.at.get(m.t[B[a].i]), n = b - a + 1; for (let j = a; j <= b; j++) this.gp[j] = g + (j - a + 0.5) / n - 0.5; a = b + 1; }
  }
  mx(g) {   // a shared minute's place on the price pane
    const P = this.gp; if (!P) return g; const n = P.length; if (g <= P[0]) return g - P[0]; if (g >= P[n - 1]) return n - 1 + g - P[n - 1];
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const q = (lo + hi) >> 1; if (P[q] <= g) lo = q; else hi = q; } return lo + (g - P[lo]) / (P[hi] - P[lo]);
  }
  gx(x) { const P = this.gp; if (!P) return x; const n = P.length; if (x <= 0) return P[0] + x; if (x >= n - 1) return P[n - 1] + x - (n - 1); const j = Math.floor(x); return P[j] + (x - j) * (P[j + 1] - P[j]); }
  view() { const r = this.ch.main.timeScale().getVisibleLogicalRange(); return r && { from: this.gx(r.from), to: this.gx(r.to) }; }   // the shared minutes on screen
  px(c, g) { return xAt(c, Math.round(this.mx(g))); }   // its x on the price pane
  drawBars() {   // the drawing tools' candles
    const S = this.S; if (!S || !GRID.t.length) return []; if (this.bars) return this._d || (this._d = this.bars.map(b => ({ time: b.tm * 1000, open: b.o, close: b.c })));
    if (!this._b || this._b.g !== GRID.v) { let q = 0; this._b = { g: GRID.v, a: GRID.t.map(t => { const i = this.pos.get(t); if (i !== undefined) q = i; return { time: t, open: S.m.o[q], close: S.m.c[q] }; }) }; }
    return this._b.a;
  }
  build() {   // a minute closed (or a file came): the indicators from the start
    const S = series(this.k); if (!S) return false;
    this.S = S; this.N = S.m.t.length; this.R = GcDxyCalc.compute(S.m, S.pre, S.days, this.mk, this.N - (S.forming ? 1 : 0), NsbCme);
    this.pos = new Map(); for (let i = 0; i < this.N; i++) this.pos.set(S.m.t[i], i);
    return true;
  }
  drawMain() {
    const m = this.S.m, L = this.L.filter(l => l.id === 'main'); this._d = null; this.makeBars();
    if (this.bars) {
      this.candles.setData(this.bars.map(b => ({ time: b.tm, open: b.o, high: b.h, low: b.l, close: b.c })));
      for (const l of L) { l.due = !ON[l.key]; if (l.due) continue; const [v, col] = l.f(this.R); l.s.setData(this.bars.map(b => v[b.i] === v[b.i] ? { time: b.tm, value: v[b.i], color: col(b.i) } : { time: b.tm })); }
    } else {
      this.candles.setData(this.at((time, i) => ({ time, open: m.o[i], high: m.h[i], low: m.l[i], close: m.c[i] })));
      for (const l of L) this.put(l);
    }
  }
  at(f) { const T = GRID.t, I = this.idx; return T.map((t, g) => I[g] === undefined ? { time: t / 1000 } : f(t / 1000, I[g])); }
  put(l) { l.due = !ON[l.key]; if (l.due) return;   // (a switched-off line is filled when it is switched on)
    const [v, col] = l.f(this.R); l.s.setData(this.at((time, i) => v[i] === v[i] ? { time, value: v[i], color: col(i) } : { time })); }
  draw() {
    this.idx = GRID.t.map(t => this.pos.get(t)); this.drawMain();
    for (const l of this.L) if (l.id !== 'main') this.put(l);
    const zero = GRID.t.map(t => ({ time: t / 1000, value: 0 })); for (const id of SUBS) this.zero[id].setData(zero);
    this.legend();
  }
  tick() {   // the forming minute's newest price
    const cur = NsbLive.cur(this.mk.sym), L = this.N - 1, m = this.S && this.S.m; if (!cur || !m || m.t[L] !== cur.t) return;
    this.R.tick(cur.c); m.h[L] = Math.max(m.h[L], cur.h); m.l[L] = Math.min(m.l[L], cur.l); if (cur.v) m.v[L] = cur.v;
    if (this.bars) { const now = Date.now(); if (now - (this._bt || 0) > 900) { this._bt = now; const r = this.view(); this.drawMain(); this.ch.main.timeScale().setVisibleLogicalRange({ from: this.mx(r.from), to: this.mx(r.to) }); } }
    else if (cur.t === GRID.t[GRID.t.length - 1]) this.candles.update({ time: cur.t / 1000, open: m.o[L], high: m.h[L], low: m.l[L], close: m.c[L] });
    this.last(l => l.id !== 'main' || !this.bars);
    this.legend();
  }
  last(which) {   // the newest minute's point of some lines (the other market a minute ahead: drawn at the next close)
    const L = this.N - 1, t = this.S.m.t[L]; if (t !== GRID.t[GRID.t.length - 1]) return;
    for (const l of this.L) if (which(l) && ON[l.key]) { const [v, col] = l.f(this.R); if (v[L] === v[L]) l.s.update({ time: t / 1000, value: v[L], color: col(L) }); }
  }
  // day separators (owner 21/12/2026: "put day separators please"): a dashed line down every pane where a new trading day starts (18:00
  // New York), the day's name at the foot of the price pane
  daySeps(g, c, w, h, id) {
    if (!ON.ds) return; const X = i => id === 'main' ? this.px(c, i) : xAt(c, i);
    g.strokeStyle = 'rgba(154, 164, 178, 0.55)'; g.fillStyle = '#9aa4b2'; g.lineWidth = 1; g.setLineDash([4, 4]); g.font = '600 11px "IBM Plex Sans", "Segoe UI", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const [i, name] of GRID.days) { const x = Math.round((X(i) + X(Math.max(0, i - 1))) / 2) + 0.5; if (!(x >= 0 && x <= w)) continue; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); if (id === 'main') g.fillText(name, x + 5, h - 10); }
    g.setLineDash([]);
  }
  marks() {   // the trades to draw: { t, name, bg: the label's colour }. The GC:DXY signals (gold only), variant 1 violet, variant 2 (no Globex) blue, variant 3
    // (gold alone, no dollar index) yellow, variant 4 (gold alone, no Globex) white, one tag when some enter the same minute; his v4 trades as on TradingView
    const out = new Map(); for (const [v, bg] of [[1, '#ea80fc'], [2, '#82b1ff'], [3, '#ffe57f'], [4, '#e6e6e6']]) for (const t of this.sig ? this.sig[v] : []) if (ON[(t.side < 0 ? 's' : 'g') + v]) { const q = out.get(t.i0); if (q) q.nums.push(v); else out.set(t.i0, { t, nums: [v], bg }); }
    for (const q of out.values()) q.name = (q.nums[0] >= 3 ? 'MGC ' : 'GC:DXY ') + q.nums.join('+');
    return [...(ON.tr ? this.R.trades.filter(t => !out.has(t.i0)).map(t => ({ t, name: 'GLOBEX v4', bg: t.side > 0 ? '#26c6da' : '#ff7043' })) : []), ...out.values()];
  }
  checks() {   // the row above each chart: each part of the GC:DXY setups, bullish, bearish or neither, at the cursor or the last closed minute;
    // above gold also the four short and four long variants: how many of their conditions hold, a click switches one on or off
    const g = V.gc, x = V.dx, el = $(`${this.k}-chk`); if (!g.R || !x.R) return; const T = hover === null ? g.S.m.t[g.R.nc - 1] : GRID.t[hover];
    const last = v => { const t = v.S.m.t; let lo = 0, hi = v.R.nc - 1, r = -1; while (lo <= hi) { const q = (lo + hi) >> 1; if (t[q] <= T) { r = q; lo = q + 1; } else hi = q - 1; } return r >= 0 && T - t[r] <= 5 * MIN ? r : -1; };
    const gi = last(g), xi = last(x), i = this.k === 'gc' ? gi : xi, at = (v, j, p) => j < 0 ? 0 : v.R.chk[p][j];
    const chip = (p, name) => { const y = at(this, i, p); return `<span class="ck${y > 0 ? ' y' : y < 0 ? ' n' : ''}" title="${name}: ${y > 0 ? 'fully bullish' : y < 0 ? 'fully bearish' : 'mixed'}">${name} ${y > 0 ? '▲' : y < 0 ? '▼' : '–'}</span>`; };
    const pill = (side, v) => {
      const P = v % 2 ? ['globex', 'stack', 'waves', 'macd'] : ['stack', 'waves', 'macd'], word = side < 0 ? 'short' : 'long', key = (side < 0 ? 's' : 'g') + v, on = ON[key];
      const k = P.filter(p => at(g, gi, p) === side).length + (v < 3 ? P.filter(p => at(x, xi, p) === -side).length : 0), all = P.length * (v < 3 ? 2 : 1), open = g.sig && g.sig[v].find(t => t.side === side && t.i0 <= gi && (t.i1 === null || t.i1 > gi));
      const what = `Variant ${v} ${word}: ${v < 3 ? `dollar index fully ${side < 0 ? 'bullish' : 'bearish'}, gold fully ${side < 0 ? 'bearish' : 'bullish'}` : `gold alone, fully ${side < 0 ? 'bearish' : 'bullish'}`}, ${v % 2 ? 'with' : 'without'} the Globex open. ${k} of ${all} conditions hold${k === all ? `, enters when gold's range MACD crosses ${side < 0 ? 'below' : 'above'} 0` : ''}${open ? `. Open from ${open.en.toFixed(1)}` : ''}`;
      return `<button type="button" class="st v${v}${on ? '' : ' no'}${on && k === all ? ' go' + v : ''}" data-k="${key}" aria-pressed="${on}" aria-label="${what}" title="${what}. Click to switch ${on ? 'off' : 'on'}.">${v} <small>${!on ? 'off' : open ? 'open' : k === all ? 'ON' : k + '/' + all}</small></button>`;
    };
    const row = side => [1, 2, 3, 4].map(v => pill(side, v)).join('');
    const h = `<span class="cks">${chip('globex', 'Globex')}${chip('stack', 'EMAs')}${chip('waves', 'Waves')}${chip('macd', 'MACD')}</span>` + (this.k === 'gc' ? `<span class="sts"><b>SHORT</b>${row(-1)}<b>LONG</b>${row(1)}</span>` : i < 0 ? '<span class="sts">no DXY prices at this minute</span>' : '');
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  span(t) { const m = this.S.m, a = GRID.at.get(m.t[t.i0]), b = GRID.at.get(m.t[t.i1 === null ? this.N - 1 : t.i1]); return a === undefined || b === undefined ? null : [a, b]; }
  levels() { return [...K.opens.map((q, k) => ({ name: q.name, color: q.color, dash: q.dash ? [8, 6] : [], w: 2, v: this.R.opens[k], on: ON['o' + k] })), { name: 'Prior close', color: K.prior.color, dash: [6, 4], w: 1, v: this.R.prior, on: ON.pc0 }]; }
  under(g, c, s) {   // the session levels (Globex solid, Tokyo, Shanghai and the prior close dashed) and the trade boxes, under the candles
    const R = this.R, r = R && this.view(); if (!r) return;
    const T = GRID.t, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(T.length - 1, Math.ceil(r.to) + 1);
    for (const q of this.levels()) {
      if (!q.on) continue; const v = q.v; let run = null; g.strokeStyle = q.color; g.lineWidth = q.w; g.setLineDash(q.dash);
      const put = () => { if (!run) return; const y = s.priceToCoordinate(run.p); if (y !== null) { g.beginPath(); g.moveTo(this.px(c, run.a), y); g.lineTo(this.px(c, run.b), y); g.stroke(); } run = null; };
      for (let j = lo; j <= hi; j++) {
        const i = this.pos.get(T[j]); if (i === undefined) continue;
        if (run && (v[i] !== run.p || R.day[i] !== run.d)) put();
        if (v[i] === v[i]) { if (run) run.b = j; else run = { a: j, b: j, p: v[i], d: R.day[i] }; }
      }
      put();
    }
    g.setLineDash([]);
    for (const { t } of this.marks()) {
      const q = this.span(t); if (!q) continue; const x0 = this.px(c, q[0]), x1 = Math.max(this.px(c, q[1]), x0 + 1), e = s.priceToCoordinate(t.en);
      for (const [p, f] of [[t.tp, 'rgba(38, 166, 154, 0.3)'], [t.sl, 'rgba(239, 83, 80, 0.3)']]) { const y = s.priceToCoordinate(p); if (y === null || e === null) continue; g.fillStyle = f; g.fillRect(x0, Math.min(e, y), x1 - x0, Math.abs(e - y)); }
    }
  }
  over(g, c, s, w) {   // the trades' entry and exit labels, and the levels' names at the right end (the Labels button hides them)
    const R = this.R, m = this.S && this.S.m, mk = this.mk; if (!R || document.body.classList.contains('no-labels')) return; const f = v => v.toFixed(mk.dig);
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '11px "IBM Plex Sans", "Segoe UI", sans-serif';
    const box = (x, y, lines, bg, below) => {
      if (x === null || y === null) return; const bw = Math.max(...lines.map(q => g.measureText(q).width)) + 14, bh = lines.length * 13 + 8, y0 = below ? y + 9 : y - 9 - bh, tip = below ? [y + 2, y0] : [y - 2, y0 + bh];
      g.fillStyle = bg; g.beginPath(); g.roundRect(x - bw / 2, y0, bw, bh, 3); g.fill(); g.beginPath(); g.moveTo(x, tip[0]); g.lineTo(x - 5, tip[1]); g.lineTo(x + 5, tip[1]); g.fill();
      g.fillStyle = '#262626'; lines.forEach((q, j) => g.fillText(q, x, y0 + 10.5 + j * 13));
    };
    const res = d => mk.money ? usd(d * mk.dpp - mk.fee) : (d >= 0 ? '+' : '-') + Math.abs(d).toFixed(mk.dig);
    for (const { t, name, bg } of this.marks()) {
      const q = this.span(t); if (!q) continue; const L = t.side > 0, x0 = this.px(c, q[0]), x1 = this.px(c, q[1]); if (x1 < -120 || x0 > w + 120) continue;
      box(x0, s.priceToCoordinate(L ? m.l[t.i0] : m.h[t.i0]), [`${name} ${L ? 'LONG' : 'SHORT'}${mk.money ? ' ' + K.tt.qty : ''} @ ${f(t.en)}`, `TP ${f(t.tp)}  ${res(mk.tp)}`, `SL ${f(t.sl)}  ${res(-mk.sl)}`], bg, L);
      if (t.i1 !== null) box(x1, s.priceToCoordinate(L ? m.h[t.i1] : m.l[t.i1]), [`EXIT ${t.why}`, res(t.pts)], (mk.money ? t.net : t.pts) > 0 ? '#3fbf7f' : '#e8604c', !L);
    }
    const x = this.px(c, GRID.t.length - 1), ys = []; if (x === null || x > w) return; g.textAlign = 'left'; g.font = '600 11px "IBM Plex Sans", "Segoe UI", sans-serif';
    for (const q of this.levels()) {
      const v = q.v[this.N - 1]; if (v !== v || !q.on) continue; let y = s.priceToCoordinate(v); if (y === null) continue;
      while (ys.some(z => Math.abs(z - y) < 13)) y -= 13; ys.push(y);
      const tx = `${q.name} ${f(v)}`; g.fillStyle = q.color; g.fillText(tx, Math.min(x + 8, w - g.measureText(tx).width - 4), y - 8);
    }
  }
  triangles(g, c, h) {   // the range MACD's entries: a cyan triangle at the pane's foot for a long, an orange one at its top for a short
    if (!this.R) return;
    for (const { t, bg } of this.marks()) { const q = this.span(t); if (!q) continue; const x = xAt(c, q[0]), L = t.side > 0, y = L ? h - 5 : 5; g.fillStyle = bg; g.beginPath(); g.moveTo(x, y + (L ? -8 : 8)); g.lineTo(x - 5, y); g.lineTo(x + 5, y); g.fill(); }
  }
  // each pane's label (owner 21/12/2026: "and pane labels"; the board's Labels / Pane labels buttons hide the values / the whole label; the names stay with Labels off, so they still switch the lines):
  // minimise, move up, move down, the name, then its lines with their values at the cursor or the newest minute. A click on a line's name
  // switches it; the lines his chart does not have are listed only once switched on
  legend() {
    const R = this.R; if (!R) return; const m = this.S.m, mk = this.mk; let i = this.N - 1;
    if (hover !== null) { let j = hover; while (j >= 0 && !this.pos.has(GRID.t[j])) j--; if (j >= 0) i = this.pos.get(GRID.t[j]); }
    const p = x => x.toFixed(mk.dig), set = (id, h) => { const e = $(`${this.k}-${id}`); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
    const dg = { main: mk.dig, pr: 2, pm: mk.mdig, pa: 1, pb: 1 };
    const val = l => { const [v, col] = l.f(R), x = v[i]; return `<b style="color:${col(i)}">${x === x ? x.toFixed(dg[l.id]) : '–'}</b>`; };
    const btn = (a, id, t, tip) => `<button type="button" class="mb" data-${a}="${id}" title="${tip}" aria-label="${tip}: ${PNAME[id]}">${t}</button>`;
    for (const P of MENU) {
      const id = P.id, by = Object.fromEntries(this.L.filter(l => l.id === id).map(l => [l.key, l]));
      const items = P.items.filter(([k, , on]) => (ON[k] || on !== false) && (by[k] || k === 'tr')).map(([k, name]) => `<button type="button" class="tg${ON[k] ? '' : ' no'}" data-k="${k}" aria-pressed="${ON[k]}" title="${ON[k] ? 'Hide' : 'Show'} ${name}">${name}${ON[k] && by[k] ? `<span class="t-v">${val(by[k])}</span>` : ''}</button>`).join('');
      const more = id === 'main' ? `O ${p(m.o[i])} H ${p(m.h[i])} L ${p(m.l[i])} C ${p(m.c[i])}` : id === 'pr' ? `${mk.range} ticks ${val(by.pr)}` : '';
      set(id + '-t', `<span class="pb">${btn('min', id, MINI[id] ? '+' : '−', MINI[id] ? 'Open this pane' : 'Minimise this pane')}${btn('up', id, '▲', 'Move this pane up')}${btn('dn', id, '▼', 'Move this pane down')}</span><span class="nm">${P.name}</span><span class="tgs">${items}</span>${more ? `<span class="t-v vals">${more}</span>` : ''}`);
    }
    const L = this.N - 1, g = R.opens[0][L], d = m.c[L] - g, sg = d >= 0 ? '+' : '−', old = Date.now() - m.t[L] > 15 * MIN;
    set('px', `<b>${p(m.c[L])}</b>` + (ok(d) ? ` <span class="${d >= 0 ? 'up' : 'down'}" title="Since the Globex open">${sg}${Math.abs(d).toFixed(mk.dig)} (${sg}${Math.abs(d / g * 100).toFixed(2)}%)</span>` : ''));
    this.checks();
    set('note', MISS[this.k].size ? 'A saved day has not loaded: lines and signals may be off, trying again' : old ? `Last minute ${label(m.t[L])}` : '');
  }
}

const each = f => { for (const v of Object.values(V)) if (v.R) f(v); };
function show(r) { if (r) each(v => { for (const a of v.all()) a.c.timeScale().setVisibleLogicalRange(a.id === 'main' ? { from: v.mx(r.from), to: v.mx(r.to) } : r); }); }   // the same minutes on every pane
function rebuild() {
  const vs0 = Object.values(V); for (const v of vs0) v.build(); const vs = vs0.filter(v => v.R); if (!vs.length) return;
  let k = NsbCme.key(Math.max(...vs.map(v => v.S.m.t[v.N - 1])));
  for (let n = 1; n < SHOW;) { k = NsbCme.prev(k); const w = new Date(k + 'T00:00:00Z').getUTCDay(); if (w > 0 && w < 6) n++; }
  const from = NsbCme.open(k), set = new Set(); for (const v of vs) for (const t of v.S.m.t) if (t >= from) set.add(t);
  const old = GRID.t, keep = old.length && touched ? (lead && lead.v.idx ? lead.v : vs[0]).view() : null;
  GRID.t = [...set].sort((a, b) => a - b); GRID.at = new Map(GRID.t.map((t, i) => [t, i])); GRID.v++;
  GRID.days = []; let dn = null; GRID.t.forEach((t, i) => { let n = NsbCme.dayNo(t); while ([0, 6].includes(new Date(n * 86400000).getUTCDay())) n++; /* a minute quoted before Sunday's open: Monday's */ if (n !== dn) { const d = new Date(n * 86400000); GRID.days.push([i, `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`]); dn = n; } });
  V.gc.sig = V.gc.R && V.dx.R ? Object.fromEntries([1, 2, 3, 4].map(v => [v, [{ short: true }, { long: true }].flatMap(o => GcDxyCalc.signal(V.gc.R, V.gc.S.m, V.dx.R, V.dx.S.m, { ...o, v }).trades)])) : null;
  for (const v of vs) v.draw();
  const N = GRID.t.length; let r = { from: N - FIRST, to: N + 14 };
  if (keep) {   // you scrolled or zoomed: the same minutes again, or still the newest ones when they were on screen
    const w = keep.to - keep.from, a = Math.min(old.length - 1, Math.max(0, Math.floor(keep.from)));
    if (keep.to >= old.length - 1) r = { from: N + keep.to - old.length - w, to: N + keep.to - old.length };
    else { const at = GRID.at.get(old[a]), f = at === undefined ? 0 : at + keep.from - a; r = { from: f, to: f + w }; }
  }
  show(r); level(); NsbDraw.redraw();
}
function newest() { if (!touched && GRID.t.length) { const N = GRID.t.length; show({ from: N - FIRST, to: N + 14 }); level(); } }   // until you scroll or zoom (again when the charts get their size)
let lvl = 0;   // one price-scale width down each chart, so its panes line up (a timer: a background tab gets no frames)
function level() {
  clearTimeout(lvl); lvl = setTimeout(() => { for (const v of Object.values(V)) { const w = Math.max(74, ...v.all().map(a => a.c.priceScale('right').width())); if (w !== v.w) { v.w = w; for (const a of v.all()) a.c.applyOptions({ rightPriceScale: { minimumWidth: w } }); } } }, 80);
}
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (!timer) timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, Math.max(0, due - Date.now())); }; };

// ---- the Indicators menu, the labels' buttons, the Settings window ------------------------------------------------------------------
function applyAll() {
  store('nsb.gcdxy.on', ON); store('nsb.gcdxy.min', MINI); store('nsb.gcdxy.order', ORDER);
  for (const v of Object.values(V)) v.apply(); repaint(); paintMenu(); level();
}
function paintMenu() {
  for (const b of $('indMenu').querySelectorAll('[data-k]')) b.checked = ON[b.dataset.k];
  for (const b of $('indMenu').querySelectorAll('[data-min]')) { b.textContent = MINI[b.dataset.min] ? 'Open' : 'Minimise'; b.disabled = b.dataset.min !== 'main' && !ON[b.dataset.min]; }
  const n = Object.keys(ON).filter(k => DEF_ON[k] && !ON[k]).length; $('indBtn').textContent = n ? `Indicators · ${n} off` : 'Indicators';
}
function act(d) {   // a press on a switch, minimise or move button
  if (d.k) ON[d.k] = !ON[d.k];
  else if (d.min) MINI[d.min] = !MINI[d.min];
  else { const id = d.up || d.dn, open = ORDER.filter(x => x === 'main' || ON[x]), i = open.indexOf(id), o = open[i + (d.up ? -1 : 1)]; if (!o) return; const a = ORDER.indexOf(id), b = ORDER.indexOf(o); [ORDER[a], ORDER[b]] = [o, id]; }
  applyAll();
}
function menu() {
  const el = $('indMenu'), btn = $('indBtn');
  el.innerHTML = MENU.map(P => `<div class="ig"><div class="ih">${P.id === 'main' ? `<b>${P.name}</b>` : `<label><input type="checkbox" data-k="${P.id}">${P.name}</label>`}<button type="button" data-min="${P.id}"></button></div><div class="il">${P.items.map(([k, t]) => `<label><input type="checkbox" data-k="${k}">${t}</label>`).join('')}</div></div>`).join('') + '<button type="button" id="indAll">Reset to the standard view</button>';
  const open = on => { el.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) { const r = btn.getBoundingClientRect(); el.style.top = `${r.bottom + 6}px`; el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8))}px`; } };
  btn.addEventListener('click', () => open(el.hidden));
  document.addEventListener('pointerdown', e => { if (!el.hidden && !el.contains(e.target) && e.target !== btn) open(false); }, true);
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!el.hidden) { open(false); btn.focus(); } $('setPop').hidden = true; });
  el.addEventListener('change', e => { if (e.target.dataset.k) act({ k: e.target.dataset.k }); });
  el.addEventListener('click', e => { if (e.target.dataset.min) act({ min: e.target.dataset.min }); else if (e.target.id === 'indAll') { Object.assign(ON, DEF_ON); Object.assign(MINI, DEF_MIN); ORDER = PANES.slice(); applyAll(); } });
  // the labels are redrawn with every price, so their buttons act on the press (a click could land on a replaced one)
  const hit = e => { const b = e.target.closest && e.target.closest('.tag button, .chk button'); if (!b) return; e.stopPropagation(); e.preventDefault(); act(b.dataset); };
  $('board').addEventListener('pointerdown', hit, true);
  $('board').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') hit(e); }, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.lb-btn')) setTimeout(repaint, 0); });   // Labels on / off: the chart's own labels too
}
const saveCfg = () => store(CFG_KEY, K);
// every setting of the page (as the Group charts' Settings): your own values stay in this browser; "Your chart" puts his TradingView's back
function settings() {
  const pop = $('setPop'), get = (o, p) => p.split('.').reduce((a, k) => a[k], o), put = (o, p, v) => { const q = p.split('.'), z = q.pop(); q.reduce((a, k) => a[k], o)[z] = v; };
  const f = (p, t) => [p, t], cols = p => [f(p + '.up', 'above 0'), f(p + '.dn', 'below 0')], line = (p, n) => Array.from({ length: n }, (_, j) => [f(`${p}.${j}.tf`, `Line ${j + 1}: minutes`), ...(p === 'macd' ? [] : [f(`${p}.${j}.n`, 'fast EMA'), f(`${p}.${j}.s`, 'slow EMA')]), ...cols(`${p}.${j}`)]);
  const S = [
    ['Price', [[f('maTf', 'EMA timeframe (minutes)'), f('ma.0', 'EMA 1'), f('ma.1', 'EMA 2'), f('ma.2', 'EMA 3 (dashed)'), f('maBase', 'coloured against EMA'), f('maW', 'width (1-4)')],
      [f('maCol.up', 'EMA up'), f('maCol.rev', 'turning'), f('maCol.dn', 'down'), f('maCol.flat', 'flat')],
      [f('avgLen', 'Mid line: EMA length'), f('avgMid', 'its timeframes'), f('avgMax', 'coloured by: long timeframes'), f('avgEnt', 'short timeframes')],
      [f('stack.bull', 'Mid line: bull'), f('stack.shallow', 'shallow pullback'), f('stack.deep', 'deep'), f('stack.bear', 'bear')],
      [f('opens.0.color', 'Globex open'), f('opens.1.color', 'Tokyo open'), f('opens.2.color', 'Shanghai open'), f('prior.color', 'Prior close')]]],
    ['Range MACD and the trades', [[f('range.gc', 'MGC range (ticks)'), f('range.dx', 'DXY range (ticks)'), f('range.f', 'fast'), f('range.s', 'slow'), f('range.w', 'width (1-4)'), ...cols('range')],
      [f('tt.qty', 'MGC micros'), f('tt.tgt', 'target ($ after fees)'), f('tt.stop', 'stop ($)'), f('tt.fee', 'fee a micro ($)'), f('tt.dxTp', 'DXY target (points)'), f('tt.dxSl', 'DXY stop (points)')],
      [f('tt.maxDay', 'trades a day at most'), f('tt.capUp', 'day profit cap ($)'), f('tt.capDn', 'day loss cap ($)')]]],
    ['MACD', [[f('macdF', 'fast'), f('macdS', 'slow'), f('macdW', 'width (1-4)')], ...line('macd', K.macd.length)]],
    ['Waves, first pane', [[f('waveW', 'width, both wave panes (1-4)')], ...line('waveA', K.waveA.length)]], ['Waves, second pane', line('waveB', K.waveB.length)],
  ];
  let draft = null;
  const input = ([p, name]) => { const v = get(draft, p), a = `data-p="${p}"`, t = Array.isArray(v) ? `<input type="text" ${a} value="${v.join(', ')}" size="14">` : typeof v === 'string' ? `<input type="color" ${a} value="${v}">` : `<input type="number" ${a} value="${v}" min="0" step="any">`; return `<label class="sf"><span>${name}</span>${t}</label>`; };
  const fill = d => { draft = JSON.parse(JSON.stringify(d)); $('setBody').innerHTML = S.map(([name, rows], i) => `<details${i ? '' : ' open'}><summary>${name}</summary>${rows.map(r => `<div class="sr">${r.map(input).join('')}</div>`).join('')}</details>`).join(''); $('setMsg').textContent = ''; };
  $('setBtn').addEventListener('click', () => { fill(K); pop.hidden = false; });
  $('setCancel').addEventListener('click', () => { pop.hidden = true; });
  $('setReset').addEventListener('click', () => { try { localStorage.removeItem(CFG_KEY); } catch (e) {} location.reload(); });
  $('setGo').addEventListener('click', () => {
    for (const el of $('setBody').querySelectorAll('[data-p]')) { const old = get(draft, el.dataset.p), whole = /(^|\.)(tf|n|s|f|maTf|maBase|avgLen|macdF|macdS|maxDay|qty|w|maW|macdW|waveW)$|^ma\./.test(el.dataset.p); let v = el.value;
      if (Array.isArray(old)) { v = v.split(/[ ,]+/).filter(Boolean).map(Number); if (!v.length || !v.every(x => Number.isInteger(x) && x > 0 && x <= 1440)) v = null; }
      else if (typeof old === 'number') { v = +v; if (!(v > 0) || whole && !Number.isInteger(v)) v = null; }
      if (v === null) { el.closest('details').open = true; el.focus(); $('setMsg').textContent = `Check "${el.previousElementSibling.textContent}": it needs a ${Array.isArray(old) ? 'list of whole minutes' : whole ? 'whole number above 0' : 'number above 0'}.`; return; }
      put(draft, el.dataset.p, v); }
    store(CFG_KEY, draft); location.reload();
  });
}

async function start() {
  NsbDraw.setup({ key: 'nsb.gcdxy.draw', extra: true, when: label });
  for (const P of MENU) for (const k of ['gc', 'dx']) $(`${k}-${P.id}`).style.flexGrow = P.h;
  V.gc = new View('gc'); V.dx = new View('dx');
  const all = [...V.gc.all(), ...V.dx.all()]; menu(); settings(); applyAll();
  for (const a of all) {
    const el = $(`${a.v.k}-${a.id}`), G = r => a.id === 'main' ? { from: a.v.gx(r.from), to: a.v.gx(r.to) } : r;
    for (const ev of ['pointerdown', 'wheel', 'touchstart']) el.addEventListener(ev, () => { touched = true; lead = a; }, { capture: true, passive: true });
    el.addEventListener('pointerenter', () => { if (!lead || !lead.busy) lead = a; }); el.addEventListener('pointerdown', () => { a.busy = true; }, true); window.addEventListener('pointerup', () => { a.busy = false; }, true);
    a.c.timeScale().subscribeVisibleLogicalRangeChange(r => {   // only the pane you scroll or zoom moves the others
      if (!r || lead !== a) return; const g = G(r);
      each(v => { for (const b of v.all()) if (b.c !== a.c) b.c.timeScale().setVisibleLogicalRange(b.id === 'main' ? { from: v.mx(g.from), to: v.mx(g.to) } : g); }); level();
    });
    a.c.subscribeCrosshairMove(p => {   // one cursor on every pane of both charts
      if (!p.sourceEvent) return; const v0 = a.v; let j;
      if (p.time !== undefined) { if (a.id === 'main' && v0.bars) { const b = v0.bars[p.logical]; j = b && GRID.at.get(v0.S.m.t[b.i]); } else j = GRID.at.get(p.time * 1000); }
      hover = j === undefined ? null : j;
      for (const b of all) if (b !== a) {
        const v = b.v, i = hover === null ? undefined : v.pos.get(GRID.t[hover]);
        if (hover === null || b.id === 'main' && i === undefined) { b.c.clearCrosshairPosition(); continue; }
        const q = b.id === 'main' && v.bars ? v.bars[Math.max(0, Math.min(v.bars.length - 1, Math.round(v.mx(hover))))] : null;
        b.c.setCrosshairPosition(b.id === 'main' ? v.S.m.c[i] : 0, q ? q.tm : GRID.t[hover] / 1000, b.s);
      }
      each(v => v.legend());
    });
  }
  const board = $('board'), split = $('split'), setW = p => { p = Math.max(15, Math.min(85, p)); board.style.setProperty('--w1', `${p}fr`); board.style.setProperty('--w2', `${100 - p}fr`); store('nsb.gcdxy.split', p); };
  setW(+stored('nsb.gcdxy.split') || 50);
  split.addEventListener('pointerdown', e => {
    e.preventDefault(); split.setPointerCapture(e.pointerId); const r = board.getBoundingClientRect(), mv = q => setW((q.clientX - r.left) / r.width * 100), up = () => split.removeEventListener('pointermove', mv);
    split.addEventListener('pointermove', mv); split.addEventListener('pointerup', up, { once: true }); split.addEventListener('pointercancel', up, { once: true });
  });
  split.addEventListener('dblclick', () => setW(50));
  const zone = z => { TZ = z === 'IST' ? 'IST' : 'ET'; for (const a of all) a.c.applyOptions(zoned()); each(v => v.legend()); };
  window.addEventListener('nsb:tz', e => zone(e.detail)); window.addEventListener('storage', e => { if (e.key === 'nsb.rdx.tz' && e.newValue) zone(e.newValue); });

  NsbLive.start('VPS live stream (gold, dollar index)', () => ['MGC', 'DXY'], () => ({ want: ['MGC', 'DXY'] }));
  const fail = (k, e) => { $(`${k}-note`).textContent = 'Could not load: ' + e.message; console.error(e); };
  await Promise.all([loadGc().catch(e => fail('gc', e)), loadDx().catch(e => fail('dx', e)), NsbLive.ready(2500)]);
  rebuild(); $('loading').hidden = true;
  new ResizeObserver(calm(newest, 250)).observe($('board')); for (const ms of [300, 1200]) setTimeout(newest, ms);
  const full = calm(rebuild, 700), move = {};
  for (const v of Object.values(V)) move[v.mk.sym] = calm(() => { const c = NsbLive.cur(v.mk.sym); if (!c) return; if (!v.S || v.S.m.t[v.N - 1] !== c.t) full(); else v.tick(); }, 330);   // about 3 a second
  NsbLive.on((kind, s) => { if (kind === 'tick') { if (move[s]) move[s](); } else if (!s || move[s]) full(); });
  setInterval(async () => { for (const [k, load] of [['gc', loadGc], ['dx', loadDx]]) if (MISS[k].size || !D[k]) { await load().catch(() => {}); if (!MISS[k].size) full(); } }, 15000);
  setInterval(async () => {   // newly saved days
    const was = JSON.stringify(D.days); await Promise.all([loadGc().catch(() => {}), loadDx().catch(() => {})]); if (JSON.stringify(D.days) !== was) full();
  }, 10 * MIN);
}
window.addEventListener('DOMContentLoaded', () => { start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.GcDxy = { loadGc, V, GRID, D, K, ON, MINI, rebuild, show, act };
})();
