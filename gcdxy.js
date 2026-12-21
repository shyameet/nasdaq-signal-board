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

// the two markets. range: his Trend Trades range (MGC 15 ticks; any other symbol the manual 6). Gold's target / stop are his $200 after
// fees / $985 on 8 micros = 2.8 / 12.3 points. The index has no contract, so its boxes use the same two distances in its own scale: a
// usual minute moves 1.8 points on gold and 0.008 on the index -> 0.012 / 0.055; its results are in points and dpp only feeds the day caps.
const MK = {
  gc: { sym: 'MGC', dig: 1, mdig: 2, tick: 0.1, range: 15, tp: 2.8, sl: 12.3, dpp: 80, fee: 17.6, money: true },
  dx: { sym: 'DXY', dig: 3, mdig: 4, tick: 0.001, range: 6, tp: 0.012, sl: 0.055, dpp: 223.6 / 0.012, fee: 17.6, money: false },
};
// what can be switched off, and which panes are minimised (owner 21/12/2026: "ability to minimise and toggle indicators"): the same on
// both charts, so they stay alike; kept in this browser. A switched-off line is only hidden: the trades still use it.
const wk = (p, x) => p + x.tf + (x.n === 8 ? 'w' : 'b'), wn = x => `${x.tf}m ${x.n}-47`;
const MENU = [['Price', null, [['e0', 'EMA 8'], ['e1', 'EMA 21'], ['e2', 'EMA 47'], ['mid', 'Mid line'], ['o0', 'Globex open'], ['o1', 'Tokyo open'], ['o2', 'Shanghai open'], ['tr', 'Trades'], ['ds', 'Day separators']]],
  ['Range MACD', 'pr', []], ['MACD', 'pm', K.macd.map(x => ['m' + x.tf, x.tf + 'm'])],
  ['Waves 7m 9m 5m', 'pa', K.waveA.map(x => [wk('a', x), wn(x)])], ['Waves 3m', 'pb', K.waveB.map(x => [wk('b', x), wn(x)])]];
const keep = (key, d) => { let v = {}; try { v = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) {} for (const k in d) if (typeof v[k] === 'boolean') d[k] = v[k]; return d; };
const ON = keep('nsb.gcdxy.show', Object.fromEntries(MENU.flatMap(([, p, a]) => [...(p ? [[p, true]] : []), ...a.map(([k]) => [k, true])])));
const MINI = keep('nsb.gcdxy.mini', { pr: false, pm: false, pa: false, pb: false });
const PANES = ['main', 'pr', 'pm', 'pa', 'pb'];   // price, range MACD, MACD, waves 7m 9m 5m, waves 3m: his TradingView order

// ---- data -----------------------------------------------------------------------------------------------------------------------
async function getJson(u) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { cache: 'no-cache' }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.json(); }
    catch (e) { if (i >= 2) throw e; await new Promise(z => setTimeout(z, 500 * (i + 1))); }
  }
}
const D = { gc: null, dx: null, days: { gc: [], dx: [] }, files: new Map() };
const file = u => { if (!D.files.has(u)) D.files.set(u, getJson(u).catch(e => { D.files.delete(u); throw e; })); return D.files.get(u); };
async function loadGc() {
  const [j, sw] = await Promise.all([getJson('data/futures/1m/index.json'), file('data/swing/MGC.json'), NsbRolls.load()]);
  const days = ((Array.isArray(j) ? j : j && j.dates) || []).map(String).sort();
  const fs = await Promise.all(days.slice(-10).map(k => file(`data/futures/1m/${k}.json`))); D.days.gc = days;
  D.gc = { rows: fs.flatMap(f => ((f || {}).MGC || []).map(([t, o, h, l, c]) => ({ t: t * 1000, o, h, l, c }))), hours: ((sw || {})['60'] || []).map(r => ({ t: r[0] * 1000, c: r[4] })) };
}
async function loadDx() {
  const [j, dd] = await Promise.all([getJson('data/index/1m/index.json'), file('data/daily/DXY.json')]);
  const days = ((j || {}).dates || []).map(String).sort();
  const fs = await Promise.all(days.slice(-30).map(k => file(`data/index/1m/${k}/DXY.json`))); D.days.dx = days;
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
  const n = a.length, m = { t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n) };
  a.forEach((b, i) => { m.t[i] = b.t; m.o[i] = b.o; m.h[i] = b.h; m.l[i] = b.l; m.c[i] = b.c; });
  const cur = NsbLive.cur(mk.sym);
  return { m, pre, days: d.days || null, forming: !!cur && cur.t === m.t[n - 1] };
}

// ---- charts -----------------------------------------------------------------------------------------------------------------------
const GRID = { t: [], at: new Map(), v: 0, days: [] };   // the minutes both charts share (either market traded), oldest first
const zoned = () => ({ timeScale: { tickMarkFormatter: (t, type) => { const z = zp(t * 1000); return type < 3 ? `${z.d} ${MON[z.mo]}` : `${z.hh}:${z.mm}`; } }, localization: { timeFormatter: t => label(t * 1000) } });
const opts = (main, axis) => { const z = zoned(); return {
  autoSize: true,
  layout: { background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: main ? 12 : 11, fontFamily: '"IBM Plex Mono", ui-monospace, Consolas, monospace', attributionLogo: false },
  grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
  rightPriceScale: { borderVisible: false, minimumWidth: 74 },
  timeScale: { visible: axis, borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 14, minBarSpacing: 0.05, ...z.timeScale }, localization: z.localization,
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
const xOf = (chart, i) => chart.timeScale().logicalToCoordinate(i);
// day separators (owner 21/12/2026: "put day separators please"): a dashed line down every pane where a new trading day starts
// (18:00 New York), the day's name at the foot of the price pane
function daySeps(g, c, w, h, named) {
  if (!ON.ds) return;
  g.strokeStyle = 'rgba(154, 164, 178, 0.55)'; g.fillStyle = '#9aa4b2'; g.lineWidth = 1; g.setLineDash([4, 4]); g.font = '600 11px "IBM Plex Sans", "Segoe UI", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  for (const [i, name] of GRID.days) { const x = Math.round((xOf(c, i) + xOf(c, Math.max(0, i - 1))) / 2) + 0.5; if (!(x >= 0 && x <= w)) continue; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); if (named) g.fillText(name, x + 5, h - 10); }
  g.setLineDash([]);
}
const V = {};
let hover = null, syncing = false, touched = false;

class View {
  constructor(k) {
    this.k = k; this.mk = MK[k]; this.R = null; this.S = null; this.pos = new Map(); this.w = 74; this.ch = {};
    const mk = this.mk;
    for (const id of PANES) this.ch[id] = LW.createChart($(`${k}-${id}`), opts(id === 'main', id === 'main' || id === 'pb'));
    const M = this.ch.main, pf = d => ({ type: 'price', precision: d, minMove: Math.pow(10, -d) });
    const ln = (chart, w, d, x) => chart.addLineSeries({ color: '#888', lineWidth: w, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: pf(d), ...(x || {}) });
    this.candles = M.addCandlestickSeries({ upColor: C.up, downColor: C.dn, borderUpColor: C.up, borderDownColor: C.dn, wickUpColor: C.up, wickDownColor: C.dn, priceFormat: pf(mk.dig) });
    this.candles.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0.08 } });
    this.ma = [ln(M, 4, mk.dig), ln(M, 4, mk.dig), ln(M, 4, mk.dig, { lineStyle: 2 })]; this.mid = ln(M, 4, mk.dig);   // his styles: the 47 dashed
    const sub = (id, defs, d, zero, zw, w) => { const c = this.ch[id], z = ln(c, zw, d, { color: zero }); return { z, l: defs.map(() => ln(c, w, d)) }; };
    const hz = 'rgb(184, 184, 184)', wz = 'rgba(120, 123, 134, 0.6)';
    this.sub = { pr: sub('pr', [0], 2, hz, 2, 3), pm: sub('pm', K.macd, mk.mdig, hz, 2, 4), pa: sub('pa', K.waveA, 1, wz, 3, 4), pb: sub('pb', K.waveB, 1, wz, 3, 4) };
    for (const { id, s } of this.all()) s.attachPrimitive(new Layer('bottom', (g, c, q, w, h) => daySeps(g, c, w, h, id === 'main')));
    this.candles.attachPrimitive(new Layer('bottom', (g, c, s) => this.under(g, c, s)));
    this.candles.attachPrimitive(new Layer('top', (g, c, s, w) => this.over(g, c, s, w)));
    this.sub.pr.z.attachPrimitive(new Layer('top', (g, c, s, w, h) => this.triangles(g, c, h)));
    this.drawing = NsbDraw.add({ id: 'gcdxy:' + mk.sym, chart: M, series: this.candles, el: $(`${k}-main`), bars: () => this.drawBars(), tf: () => 1, fmt: v => v.toFixed(mk.dig), days: 'cme' });
    for (const id of PANES.slice(1)) this.drawing.pane(this.ch[id], this.sub[id].z);
  }
  apply() {   // the switches and the minimised panes, as chosen
    const s = this.sub, set = (l, k) => l.applyOptions({ visible: ON[k] });
    this.ma.forEach((l, j) => set(l, 'e' + j)); set(this.mid, 'mid');
    s.pm.l.forEach((l, j) => set(l, 'm' + K.macd[j].tf)); s.pa.l.forEach((l, j) => set(l, wk('a', K.waveA[j]))); s.pb.l.forEach((l, j) => set(l, wk('b', K.waveB[j])));
    for (const id of PANES.slice(1)) { const e = $(`${this.k}-${id}`); e.classList.toggle('off', !ON[id]); e.classList.toggle('mini', MINI[id]); }
    this.legend();
  }
  all() { return PANES.map(id => ({ v: this, id, c: this.ch[id], s: id === 'main' ? this.candles : this.sub[id].z })); }
  drawBars() {   // the drawing tools' candles: every shared minute, a missing one at the last price
    const S = this.S; if (!S || !GRID.t.length) return [];
    if (!this._b || this._b.g !== GRID.v) { let q = 0; this._b = { g: GRID.v, a: GRID.t.map(t => { const i = this.pos.get(t); if (i !== undefined) q = i; return { time: t, open: S.m.o[q], close: S.m.c[q] }; }) }; }
    return this._b.a;
  }
  build() {   // a minute closed (or a file came): the indicators from the start
    const S = series(this.k); if (!S) return false;
    this.S = S; this.N = S.m.t.length; this.R = GcDxyCalc.compute(S.m, S.pre, S.days, this.mk, this.N - (S.forming ? 1 : 0), NsbCme);
    this.pos = new Map(); for (let i = 0; i < this.N; i++) this.pos.set(S.m.t[i], i);
    return true;
  }
  lines() {   // [series, values, colour of minute i]
    const R = this.R, s = this.sub, sg = q => i => q.v[i] > 0 ? q.up : q.dn;
    return [...R.ma.map((q, j) => [this.ma[j], q.v, q.col]), [this.mid, R.mid.v, R.mid.col], [s.pr.l[0], R.range.v, sg(R.range)],
      ...R.macd.map((q, j) => [s.pm.l[j], q.v, sg(q)]), ...R.waveA.map((q, j) => [s.pa.l[j], q.v, sg(q)]), ...R.waveB.map((q, j) => [s.pb.l[j], q.v, sg(q)])];
  }
  draw() {
    const m = this.S.m, T = GRID.t, idx = T.map(t => this.pos.get(t));
    const at = f => T.map((t, g) => idx[g] === undefined ? { time: t / 1000 } : f(t / 1000, idx[g]));
    this.candles.setData(at((time, i) => ({ time, open: m.o[i], high: m.h[i], low: m.l[i], close: m.c[i] })));
    for (const [s, v, col] of this.lines()) s.setData(at((time, i) => v[i] === v[i] ? { time, value: v[i], color: col(i) } : { time }));
    const zero = T.map(t => ({ time: t / 1000, value: 0 })); for (const id of PANES.slice(1)) this.sub[id].z.setData(zero);
    this.legend();
  }
  tick() {   // the forming minute's newest price
    const cur = NsbLive.cur(this.mk.sym), L = this.N - 1, m = this.S && this.S.m; if (!cur || !m || m.t[L] !== cur.t) return;
    this.R.tick(cur.c); m.h[L] = Math.max(m.h[L], cur.h); m.l[L] = Math.min(m.l[L], cur.l);
    if (cur.t === GRID.t[GRID.t.length - 1]) {   // (else the other market is a minute ahead: drawn at the next close)
      const time = cur.t / 1000; this.candles.update({ time, open: m.o[L], high: m.h[L], low: m.l[L], close: m.c[L] });
      for (const [s, v, col] of this.lines()) if (v[L] === v[L]) s.update({ time, value: v[L], color: col(L) });
    }
    this.legend();
  }
  span(t) { const m = this.S.m, a = GRID.at.get(m.t[t.i0]), b = GRID.at.get(m.t[t.i1 === null ? this.N - 1 : t.i1]); return a === undefined || b === undefined ? null : [a, b]; }
  under(g, c, s) {   // the session opens (Globex solid, Tokyo and Shanghai dashed) and the trade boxes, under the candles
    const R = this.R, r = R && c.timeScale().getVisibleLogicalRange(); if (!r) return;
    const T = GRID.t, lo = Math.max(0, Math.floor(r.from) - 1), hi = Math.min(T.length - 1, Math.ceil(r.to) + 1);
    K.opens.forEach((q, k) => {
      if (!ON['o' + k]) return; const v = R.opens[k]; let run = null; g.strokeStyle = q.color; g.lineWidth = 2; g.setLineDash(q.dash ? [8, 6] : []);
      const put = () => { if (!run) return; const y = s.priceToCoordinate(run.p); if (y !== null) { g.beginPath(); g.moveTo(xOf(c, run.a), y); g.lineTo(xOf(c, run.b), y); g.stroke(); } run = null; };
      for (let j = lo; j <= hi; j++) {
        const i = this.pos.get(T[j]); if (i === undefined) continue;
        if (run && (v[i] !== run.p || R.day[i] !== run.d)) put();
        if (v[i] === v[i]) { if (run) run.b = j; else run = { a: j, b: j, p: v[i], d: R.day[i] }; }
      }
      put();
    });
    g.setLineDash([]);
    for (const t of ON.tr ? R.trades : []) {
      const q = this.span(t); if (!q) continue; const x0 = xOf(c, q[0]), x1 = Math.max(xOf(c, q[1]), x0 + 1), e = s.priceToCoordinate(t.en);
      for (const [p, f] of [[t.tp, 'rgba(38, 166, 154, 0.3)'], [t.sl, 'rgba(239, 83, 80, 0.3)']]) { const y = s.priceToCoordinate(p); if (y === null || e === null) continue; g.fillStyle = f; g.fillRect(x0, Math.min(e, y), x1 - x0, Math.abs(e - y)); }
    }
  }
  over(g, c, s, w) {   // the trades' entry and exit labels, and the opens' names at the right end
    const R = this.R, m = this.S && this.S.m, mk = this.mk; if (!R) return; const f = v => v.toFixed(mk.dig);
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '11px "IBM Plex Sans", "Segoe UI", sans-serif';
    const box = (x, y, lines, bg, below) => {
      if (x === null || y === null) return; const bw = Math.max(...lines.map(q => g.measureText(q).width)) + 14, bh = lines.length * 13 + 8, y0 = below ? y + 9 : y - 9 - bh, tip = below ? [y + 2, y0] : [y - 2, y0 + bh];
      g.fillStyle = bg; g.beginPath(); g.roundRect(x - bw / 2, y0, bw, bh, 3); g.fill(); g.beginPath(); g.moveTo(x, tip[0]); g.lineTo(x - 5, tip[1]); g.lineTo(x + 5, tip[1]); g.fill();
      g.fillStyle = '#262626'; lines.forEach((q, j) => g.fillText(q, x, y0 + 10.5 + j * 13));
    };
    const res = d => mk.money ? usd(d * mk.dpp - mk.fee) : (d >= 0 ? '+' : '-') + Math.abs(d).toFixed(mk.dig);
    for (const t of ON.tr ? R.trades : []) {
      const q = this.span(t); if (!q) continue; const L = t.side > 0, x0 = xOf(c, q[0]), x1 = xOf(c, q[1]); if (x1 < -120 || x0 > w + 120) continue;
      box(x0, s.priceToCoordinate(L ? m.l[t.i0] : m.h[t.i0]), [`GLOBEX v4 ${L ? 'LONG' : 'SHORT'}${mk.money ? ' ' + K.tt.qty : ''} @ ${f(t.en)}`, `TP ${f(t.tp)}  ${res(mk.tp)}`, `SL ${f(t.sl)}  ${res(-mk.sl)}`], L ? '#26c6da' : '#ff7043', L);
      if (t.i1 !== null) box(x1, s.priceToCoordinate(L ? m.h[t.i1] : m.l[t.i1]), [`EXIT ${t.why}`, res(t.pts)], (mk.money ? t.net : t.pts) > 0 ? '#3fbf7f' : '#e8604c', !L);
    }
    const x = xOf(c, GRID.t.length - 1), ys = []; if (x === null || x > w) return; g.textAlign = 'left'; g.font = '600 11px "IBM Plex Sans", "Segoe UI", sans-serif';
    K.opens.forEach((q, k) => {
      const v = R.opens[k][this.N - 1]; if (v !== v || !ON['o' + k]) return; let y = s.priceToCoordinate(v); if (y === null) return;
      while (ys.some(z => Math.abs(z - y) < 13)) y -= 13; ys.push(y);
      const tx = `${q.name} ${f(v)}`; g.fillStyle = q.color; g.fillText(tx, Math.min(x + 8, w - g.measureText(tx).width - 4), y - 8);
    });
  }
  triangles(g, c, h) {   // the range MACD's entries: a cyan triangle at the pane's foot for a long, an orange one at its top for a short
    if (!this.R || !ON.tr) return;
    for (const t of this.R.trades) { const q = this.span(t); if (!q) continue; const x = xOf(c, q[0]), L = t.side > 0, y = L ? h - 5 : 5; g.fillStyle = L ? '#26c6da' : '#ff7043'; g.beginPath(); g.moveTo(x, y + (L ? -8 : 8)); g.lineTo(x - 5, y); g.lineTo(x + 5, y); g.fill(); }
  }
  legend() {   // each pane's name and its lines' values, at the cursor or the newest minute
    const R = this.R; if (!R) return; const m = this.S.m, mk = this.mk; let i = this.N - 1;
    if (hover !== null) { let j = hover; while (j >= 0 && !this.pos.has(GRID.t[j])) j--; if (j >= 0) i = this.pos.get(GRID.t[j]); }
    const v = (x, d, col) => `<b style="color:${col}">${x === x ? x.toFixed(d) : '–'}</b>`, q = (a, d) => v(a.v[i], d, a.v[i] > 0 ? a.up : a.dn), p = x => x.toFixed(mk.dig);
    const set = (id, h) => { const e = $(`${this.k}-${id}`); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
    // a pane's label (owner 21/12/2026: "and pane labels"; the board's Labels / Pane labels buttons hide the values / the whole label): its
    // name, the - / + that minimises it, and its lines: a click on a line's name switches it on or off
    const nm = (id, name, more, vals) => `${id === 'main' ? '' : `<button type="button" class="mb" data-min="${id}" title="${MINI[id] ? 'Open this pane' : 'Minimise this pane'}" aria-label="${MINI[id] ? 'Open' : 'Minimise'} ${name}">${MINI[id] ? '+' : '−'}</button>`}<span class="nm">${name}</span><span class="mo">${more}</span><span class="t-v">${vals}</span>`;
    const tg = (k, name, val) => `<button type="button" class="tg${ON[k] ? '' : ' no'}" data-k="${k}" title="${ON[k] ? 'Hide' : 'Show'} ${name}">${name}</button>${ON[k] ? ' ' + val : ''}`;
    const wv = (p, defs, a) => defs.map((x, j) => tg(wk(p, x), wn(x), q(a[j], 1))).join(' ');
    set('main-t', nm('main', 'Price', '', `O ${p(m.o[i])} H ${p(m.h[i])} L ${p(m.l[i])} C ${p(m.c[i])} · ${K.ma.map((n, j) => tg('e' + j, 'EMA ' + n, v(R.ma[j].v[i], mk.dig, R.ma[j].col(i)))).join(' ')} ${tg('mid', 'Mid', v(R.mid.v[i], mk.dig, R.mid.col(i)))} ${tg('tr', 'Trades', '')}`));
    set('pr-t', nm('pr', 'Range MACD', `${mk.range} ticks`, q(R.range, 2)));
    set('pm-t', nm('pm', 'MACD', '12 / 26', K.macd.map((x, j) => tg('m' + x.tf, x.tf + 'm', q(R.macd[j], mk.mdig))).join(' ')));
    set('pa-t', nm('pa', 'Waves 7m 9m 5m', '', wv('a', K.waveA, R.waveA))); set('pb-t', nm('pb', 'Waves 3m', '', wv('b', K.waveB, R.waveB)));
    const L = this.N - 1, g = R.opens[0][L], d = m.c[L] - g, sg = d >= 0 ? '+' : '−', old = Date.now() - m.t[L] > 15 * MIN;
    set('px', `<b>${p(m.c[L])}</b>` + (ok(d) ? ` <span class="${d >= 0 ? 'up' : 'down'}" title="Since the Globex open">${sg}${Math.abs(d).toFixed(mk.dig)} (${sg}${Math.abs(d / g * 100).toFixed(2)}%)</span>` : ''));
    set('note', old ? `Last minute ${label(m.t[L])}` : '');
  }
}

function rebuild() {
  for (const v of Object.values(V)) v.build();
  const vs = Object.values(V).filter(v => v.R); if (!vs.length) return;
  let k = NsbCme.key(Math.max(...vs.map(v => v.S.m.t[v.N - 1])));
  for (let n = 1; n < SHOW;) { k = NsbCme.prev(k); const w = new Date(k + 'T00:00:00Z').getUTCDay(); if (w > 0 && w < 6) n++; }
  const from = NsbCme.open(k), set = new Set(); for (const v of vs) for (const t of v.S.m.t) if (t >= from) set.add(t);
  const old = GRID.t, keep = old.length && touched ? V.gc.ch.main.timeScale().getVisibleLogicalRange() : null;
  GRID.t = [...set].sort((a, b) => a - b); GRID.at = new Map(GRID.t.map((t, i) => [t, i])); GRID.v++;
  GRID.days = []; let dn = null; GRID.t.forEach((t, i) => { let n = NsbCme.dayNo(t); while ([0, 6].includes(new Date(n * 86400000).getUTCDay())) n++; /* a minute quoted before Sunday's open: Monday's */ if (n !== dn) { const d = new Date(n * 86400000); GRID.days.push([i, `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`]); dn = n; } });
  syncing = true; for (const v of vs) v.draw();
  const N = GRID.t.length; let r = { from: N - FIRST, to: N + 14 };
  if (keep) {   // you scrolled or zoomed: the same minutes again, or still the newest ones when they were on screen
    const w = keep.to - keep.from, a = Math.max(0, Math.floor(keep.from));
    if (keep.to >= old.length - 1) r = { from: N + keep.to - old.length - w, to: N + keep.to - old.length };
    else { const at = GRID.at.get(old[a]); const f = at === undefined ? 0 : at + keep.from - a; r = { from: f, to: f + w }; }
  }
  for (const v of vs) for (const a of v.all()) a.c.timeScale().setVisibleLogicalRange(r);
  syncing = false; level(); NsbDraw.redraw();
}
function newest() {   // until you scroll or zoom: the newest minutes (again when the charts get their size)
  if (touched || !GRID.t.length) return; const N = GRID.t.length, r = { from: N - FIRST, to: N + 14 };
  syncing = true; for (const v of Object.values(V)) for (const a of v.all()) a.c.timeScale().setVisibleLogicalRange(r); syncing = false; level();
}
let lvl = 0;   // one price-scale width down each chart, so its panes line up (a timer: a background tab gets no frames)
function level() {
  clearTimeout(lvl); lvl = setTimeout(() => { for (const v of Object.values(V)) { const w = Math.max(74, ...v.all().map(a => a.c.priceScale('right').width())); if (w !== v.w) { v.w = w; for (const a of v.all()) a.c.applyOptions({ rightPriceScale: { minimumWidth: w } }); } } }, 80);
}
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (!timer) timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, Math.max(0, due - Date.now())); }; };

function applyAll() {
  try { localStorage.setItem('nsb.gcdxy.show', JSON.stringify(ON)); localStorage.setItem('nsb.gcdxy.mini', JSON.stringify(MINI)); } catch (e) {}
  for (const v of Object.values(V)) v.apply(); for (const l of LAYERS) if (l.p) l.p.requestUpdate(); paintMenu(); level();
}
function paintMenu() {
  for (const b of $('indMenu').querySelectorAll('[data-k]')) b.checked = ON[b.dataset.k];
  for (const b of $('indMenu').querySelectorAll('[data-min]')) { b.textContent = MINI[b.dataset.min] ? 'Open' : 'Minimise'; b.disabled = !ON[b.dataset.min]; }
  const n = Object.values(ON).filter(x => !x).length; $('indBtn').textContent = n ? `Indicators · ${n} off` : 'Indicators';
}
function menu() {
  const el = $('indMenu'), btn = $('indBtn');
  el.innerHTML = MENU.map(([name, p, a]) => `<div class="ig"><div class="ih">${p ? `<label><input type="checkbox" data-k="${p}">${name}</label><button type="button" data-min="${p}"></button>` : `<b>${name}</b>`}</div><div class="il">${a.map(([k, t]) => `<label><input type="checkbox" data-k="${k}">${t}</label>`).join('')}</div></div>`).join('') + '<button type="button" id="indAll">Show everything</button>';
  const open = on => { el.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) { const r = btn.getBoundingClientRect(); el.style.top = `${r.bottom + 6}px`; el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8))}px`; } };
  btn.addEventListener('click', () => open(el.hidden));
  document.addEventListener('pointerdown', e => { if (!el.hidden && !el.contains(e.target) && e.target !== btn) open(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) { open(false); btn.focus(); } });
  el.addEventListener('change', e => { const k = e.target.dataset.k; if (k) { ON[k] = e.target.checked; applyAll(); } });
  el.addEventListener('click', e => { const p = e.target.dataset.min; if (p) MINI[p] = !MINI[p]; else if (e.target.id === 'indAll') { for (const k in ON) ON[k] = true; for (const k in MINI) MINI[k] = false; } else return; applyAll(); });
  // the labels are redrawn with every price, so their buttons act on the press (a click could land on a replaced one)
  const hit = e => { const b = e.target.closest && e.target.closest('.tag [data-k], .tag [data-min]'); if (!b) return false; e.stopPropagation(); e.preventDefault(); if (b.dataset.min) MINI[b.dataset.min] = !MINI[b.dataset.min]; else ON[b.dataset.k] = !ON[b.dataset.k]; applyAll(); return true; };
  $('board').addEventListener('pointerdown', hit, true);
  $('board').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') hit(e); }, true);
}

async function start() {
  NsbDraw.setup({ key: 'nsb.gcdxy.draw', extra: true, when: label });
  V.gc = new View('gc'); V.dx = new View('dx');
  const all = [...V.gc.all(), ...V.dx.all()]; menu(); applyAll();
  for (const a of all) {
    for (const ev of ['pointerdown', 'wheel']) $(`${a.v.k}-${a.id}`).addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });
    a.c.timeScale().subscribeVisibleLogicalRangeChange(r => { if (!r || syncing) return; syncing = true; for (const b of all) if (b !== a) b.c.timeScale().setVisibleLogicalRange(r); syncing = false; level(); });
    a.c.subscribeCrosshairMove(p => {   // one cursor on every pane of both charts
      if (!p.sourceEvent) return; const j = p.time === undefined ? undefined : GRID.at.get(p.time * 1000); hover = j === undefined ? null : j;
      for (const b of all) if (b !== a) {
        const i = hover === null ? undefined : b.id === 'main' ? b.v.pos.get(GRID.t[hover]) : 0;
        if (i === undefined) b.c.clearCrosshairPosition(); else b.c.setCrosshairPosition(b.id === 'main' ? b.v.S.m.c[i] : 0, p.time, b.s);
      }
      V.gc.legend(); V.dx.legend();
    });
  }
  const board = $('board'), split = $('split'), setW = p => { p = Math.max(15, Math.min(85, p)); board.style.setProperty('--w1', `${p}fr`); board.style.setProperty('--w2', `${100 - p}fr`); try { localStorage.setItem('nsb.gcdxy.split', String(p)); } catch (e) {} };
  { let p = 50; try { p = +localStorage.getItem('nsb.gcdxy.split') || 50; } catch (e) {} setW(p); }
  split.addEventListener('pointerdown', e => {
    e.preventDefault(); split.setPointerCapture(e.pointerId); const r = board.getBoundingClientRect(), mv = q => setW((q.clientX - r.left) / r.width * 100), up = () => split.removeEventListener('pointermove', mv);
    split.addEventListener('pointermove', mv); split.addEventListener('pointerup', up, { once: true }); split.addEventListener('pointercancel', up, { once: true });
  });
  split.addEventListener('dblclick', () => setW(50));
  const zone = z => { TZ = z === 'IST' ? 'IST' : 'ET'; for (const a of all) a.c.applyOptions(zoned()); V.gc.legend(); V.dx.legend(); };
  window.addEventListener('nsb:tz', e => zone(e.detail)); window.addEventListener('storage', e => { if (e.key === 'nsb.rdx.tz' && e.newValue) zone(e.newValue); });

  NsbLive.start('VPS live stream (gold, dollar index)', () => ['MGC', 'DXY'], () => ({ want: ['MGC', 'DXY'] }));
  const fail = (k, e) => { $(`${k}-note`).textContent = 'Could not load: ' + e.message; console.error(e); };
  await Promise.all([loadGc().catch(e => fail('gc', e)), loadDx().catch(e => fail('dx', e)), NsbLive.ready(2500)]);
  rebuild(); $('loading').hidden = true;
  new ResizeObserver(calm(newest, 250)).observe($('board')); for (const ms of [300, 1200]) setTimeout(newest, ms);
  const full = calm(rebuild, 700), move = {};
  for (const v of Object.values(V)) move[v.mk.sym] = calm(() => { const c = NsbLive.cur(v.mk.sym); if (!c) return; if (!v.S || v.S.m.t[v.N - 1] !== c.t) full(); else v.tick(); }, 330);   // about 3 a second
  NsbLive.on((kind, s) => { if (kind === 'tick') { if (move[s]) move[s](); } else if (!s || move[s]) full(); });
  setInterval(async () => {   // newly saved days
    const was = JSON.stringify(D.days); await Promise.all([loadGc().catch(() => {}), loadDx().catch(() => {})]); if (JSON.stringify(D.days) !== was) full();
  }, 10 * MIN);
}
window.addEventListener('DOMContentLoaded', () => { start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.GcDxy = { V, GRID, D, rebuild };
})();
