/* Indra Quant Signal Board: the RDX page (owner 01/01/2027: "clean up the entire RDX chart and its current indicators ... replicate the
   same format and layout and indicators" of his open TradingView MNQ chart): MNQ 2-minute on the left, 1-minute on the right, four
   indicator panes each, in his heights, colours and widths. The maths and his settings: rdxwave-calc.js. The old page's engine, rdx.js,
   stays for the Live Plan page. Each chart scrolls by itself, one cursor runs over both, as on his TradingView. Every line moves with each
   price; the LD / SD marks come only when a minute closes. RDX Chips - T5 (rdxchips.html) is this
   page with the right-hand chart twice, each side on its own prices: rdxwave-hl.js. RDX Perp (rdxperp.html): XYZ100, Top 5 and Chips
   blended into one on the left, as three lines on the right ("3 Line"). */
(() => {
'use strict';
const X = RdxWaveCalc, LW = LightweightCharts, MIN = 60000, SYM = 'MNQ', SHOW = 5, LOAD = 12;   // sessions drawn; saved days read
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v);
const C = { bg: '#0f0f0f', grid: 'rgba(242, 242, 242, 0.06)', text: '#b8b8b8', up: '#089981', dn: '#f23645', cross: '#ffee58', label: '#3a3f49', eth: 'rgb(17, 22, 34)', zero: '#787b86', zero4: '#b8b8b8', signal: '#ff9800' };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, stored = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const TZS = { ET: 'America/New_York', IST: 'Asia/Kolkata' }, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let TZ = (() => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } })();
const FM = {};
function zp(ms, z = TZ) {
  const f = FM[z] || (FM[z] = new Intl.DateTimeFormat('en-GB', { timeZone: TZS[z], month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value; return { mo: +o.month - 1, d: +o.day, wd: o.weekday, hh: o.hour, mm: o.minute };
}
const label = ms => { const z = zp(ms); return `${z.wd} ${z.d} ${MON[z.mo]} ${z.hh}:${z.mm} ${TZ}`; };
const rth = ms => { const z = zp(ms, 'ET'), q = +z.hh * 60 + +z.mm; return q >= 570 && q < 975 && z.wd !== 'Sat' && z.wd !== 'Sun'; };   // 09:30 to 16:15 New York; the rest is shaded, as on his chart

// ---- data: the saved futures minutes + the VPS stream ------------------------------------------------------------------------------
async function getJson(u) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { cache: 'no-cache' }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.json(); }
    catch (e) { if (i >= 2) throw e; await new Promise(z => setTimeout(z, 500 * (i + 1))); }
  }
}
// a futures market of the board by its name (MNQ; MCL and HO since 02/01/2027: "u can make a crude and ho chart")
const FUT = { MNQ: [2, 0.25], MCL: [2, 0.01], HO: [4, 0.0001] }, WANT = new Set();
function fut(SYM) {
const D = { days: [], files: new Map(), miss: 0 };   // a day that does not come is asked for again until it does (a hole would shift every average)
async function load() {
  const [j] = await Promise.all([getJson('data/futures/1m/index.json'), NsbRolls.load()]);
  const days = ((Array.isArray(j) ? j : j && j.dates) || []).map(String).sort(), want = days.slice(-LOAD), last = want[want.length - 1];
  let miss = 0;
  await Promise.all(want.map(async d => { if (D.files.has(d) && d !== last) return; try { const f = await getJson(`data/futures/1m/${d}.json`); if (f) D.files.set(d, f[SYM] || []); else miss++; } catch (e) { miss++; } }));
  D.days = want; D.miss = miss; if (!want.some(d => D.files.has(d))) throw new Error('no saved prices');
}
function series() {
  const by = new Map(); for (const d of D.days) for (const [t, o, h, l, c] of D.files.get(d) || []) by.set(t * 1000, { t: t * 1000, o, h, l, c });
  for (const b of NsbLive.bars(SYM)) if (ok(b.c)) by.set(b.t, { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c });
  const a = [...by.values()].sort((x, y) => x.t - y.t); if (!a.length) return null;
  const k = X.clean(NsbRolls.adjust(SYM, a), Date.now()), cur = NsbLive.cur(SYM), n = k.rows.length;
  return { rows: k.rows, bad: k.bad, closed: n - (cur && cur.t === k.rows[n - 1].t ? 1 : 0) };
}
WANT.add(SYM); return {   // where the minutes come from: this market's futures, or a composite (rdxwave-hl.js)
  id: SYM, dig: FUT[SYM][0], move: FUT[SYM][1], cal: NsbCme, load, series, draw: () => SYM, cur: () => NsbLive.cur(SYM),
  note: () => D.miss ? 'A saved day has not loaded, trying again: the lines may be off' : '',
  async live(tick, full) {
    NsbLive.on((kind, s) => { if (kind === 'tick') { if (s === SYM) tick(); } else if (!s || s === SYM) full(); });
    setInterval(() => { if (D.miss) load().then(full).catch(() => {}); }, 15000);
  },
  first() { NsbLive.start('VPS live stream (CME)', () => [...WANT], () => ({ want: [...WANT] })); return NsbLive.ready(2500); },
};
}
// a feed: one price source with its minutes S and its numbers R. PAGE: each side's feed and which of his two charts (rdxwave-calc.js CFG) it shows
const feed = src => ({ src, R: null, S: null });
const side = s => feed(typeof s === 'string' ? fut(s) : s);
const PAGE = window.RdxWaveSources && window.RdxWaveSources.lines ? (F => ({ L: { F, cfg: 'R' }, R: { F, cfg: 'M' } }))(feed(window.RdxWaveSources.L)) : window.RdxWaveSources ? { L: { F: side(window.RdxWaveSources.L), cfg: 'R' }, R: { F: side(window.RdxWaveSources.R), cfg: 'R' } } : (F => ({ L: { F, cfg: 'L' }, R: { F, cfg: 'R' } }))(side(SYM));
const FEEDS = [...new Set([PAGE.L.F, PAGE.R.F])];

// ---- charts ------------------------------------------------------------------------------------------------------------------------
const zoned = () => ({ timeScale: { tickMarkFormatter: (t, type) => { const z = zp(t * 1000); return type < 3 ? `${z.d} ${MON[z.mo]}` : `${z.hh}:${z.mm}`; } }, localization: { timeFormatter: t => label(t * 1000) } });
const opts = (axis, space) => { const z = zoned(); return {
  autoSize: true,
  layout: { background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: 13, fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif', attributionLogo: false },
  grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
  rightPriceScale: { borderVisible: false, minimumWidth: 80, scaleMargins: { top: 0.1, bottom: 0.08 } },
  timeScale: { visible: axis, borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 10, barSpacing: space, minBarSpacing: 0.05, ...z.timeScale }, localization: z.localization,
  crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: C.cross, style: 2, labelBackgroundColor: C.label }, horzLine: { color: C.cross, style: 2, labelBackgroundColor: C.label } },
}; };
class Layer {   // a canvas layer on a pane
  constructor(z, draw) { this.views = [{ zOrder: () => z, renderer: () => ({ draw: t => t.useMediaCoordinateSpace(s => { if (this.p) draw(s.context, this.p.chart, this.p.series, s.mediaSize.width, s.mediaSize.height); }) }) }]; }
  attached(p) { this.p = p; } detached() { this.p = null; } paneViews() { return this.views; } updateAllViews() {}
}
const pfs = { 2: { type: 'price', precision: 2, minMove: 0.01 }, 4: { type: 'price', precision: 5, minMove: 0.00001 } };   // the lower panes; heating oil's MACD is in hundredths of a cent
let hover = null;   // the cursor's time (ms)
const V = {};

const histPoint = (t, H, j) => { const value = H && H.v[j], prior = H && H.v[j - 1]; if (!Number.isFinite(value)) return { time: t / 1000 }; const rising = !Number.isFinite(prior) || value >= prior; return { time: t / 1000, value, color: value >= 0 ? (rising ? '#26a69a' : '#1b7169') : (rising ? '#91413f' : '#ef5350') }; };
// The panes' arrangement (owner 02/01/2027: "all the three new charts need the ability to collapse or move the indicators up down"): every indicator
// pane has up, down and collapse buttons, every line between two panes can be dragged; kept in this browser for each page and side.
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `
  .pane { border-top: 1px solid rgb(126, 87, 194) !important; } .pane:first-child { border-top: 0 !important; }
  .pane.shut { flex: 0 0 25px !important; } .pane.shut > .tv-lightweight-charts { display: none !important; } .pane.shut > .tag { display: flex !important; }
  .pane > .tag { max-width: calc(100% - var(--ax, 80px) - 92px); overflow: hidden; }
  .pc { position: absolute; top: 3px; right: calc(var(--ax, 80px) + 4px); z-index: 7; display: flex; gap: 2px; opacity: .55; } .pane:hover > .pc, .pc:focus-within { opacity: 1; }
  .pc button, .pback { display: grid; place-items: center; width: 22px; height: 18px; padding: 0; border: 0; border-radius: 4px; background: rgba(40, 46, 58, .9); color: #d5dbe5; cursor: pointer; }
  .pc button:hover, .pback:hover { background: #3a4456; color: #fff; } .pc button:disabled { opacity: .3; cursor: default; } .pc svg, .pback svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
  .pback { flex: none; } .pback[hidden] { display: none; }
  .sbtn { flex: none; height: 20px; padding: 0 7px; border: 1px solid #3a4456; border-radius: 4px; background: transparent; color: #8d99ab; font-size: 11px; font-weight: 600; cursor: pointer; } .sbtn.on { background: #243044; color: #e8eef6; } .sbtn:hover { border-color: #5b8cff; } select.sbtn { color-scheme: dark; padding: 0 2px 0 5px; } select.sbtn option { background: #141a24; color: #e8eef6; }
  .ph { position: absolute; left: 0; right: 0; top: 0; height: 6px; z-index: 6; cursor: row-resize; touch-action: none; } .ph:hover, .ph.on { background: rgba(126, 87, 194, .55); } .pane:first-child > .ph, .ph[hidden] { display: none; }
  @media (pointer: coarse) { .pc { opacity: .85; gap: 4px; } .pc button, .pback { width: 30px; height: 22px; } .pane.shut { flex-basis: 29px !important; } .ph { height: 10px; } }` }));
const ICON = { up: 'M2.5 7.5 6 4l3.5 3.5', down: 'M2.5 4.5 6 8l3.5-3.5', shut: 'M2.5 6h7', open: 'M2.5 6h7M6 2.5v7', back: 'M3 5a3.6 3.6 0 1 1-.4 2.6M3 2v3h3' }, icon = k => `<svg viewBox="0 0 12 12"><path d="${ICON[k]}"/></svg>`;
const PANES = `nsb.rdxwave.panes.${location.pathname.split('/').pop().replace(/\.html$/, '') || 'rdx'}`;
class View {
  constructor(k) {
    this.k = k; this.F = PAGE[k].F; this.q = PAGE[k].cfg; this.cfg = this.q === 'M' && $('R-1')?.hasAttribute('data-momentum') ? { ...X.CFG.M, panes: [{ h: 4, kind: 'pct' }, { h: 1, kind: 'msig' }] } : X.CFG[this.q]; this.dig = this.F.src.dig; this.n0 = 0; this.w = 80; this.touched = false; this.lead = null; this.P = [];
    if (this.q === 'M' && $('R-2') && !$('R-1')?.hasAttribute('data-momentum')) this.cfg.panes.push({ h: 1, kind: 'mmacd' , tf: 9});
    if (this.q === 'M' && ($('R-3') || ($('R-2') && $('R-1')?.hasAttribute('data-momentum')))) this.cfg.panes.push({ h: 2, kind: 'cont' }); const last = this.cfg.panes.length - 1;
    this.cfg.panes.forEach((p, i) => {
      const el = $(`${k}-${i}`), ch = LW.createChart(el, opts(i === last, this.cfg.space)), P = { i, p, el, ch, lines: [] }; el.style.flexGrow = p.h; this.P.push(P);
      const pf = pfs[this.dig > 2 ? 4 : 2], ln = (color, w, x) => ch.addLineSeries({ color, lineWidth: w, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: pf, ...(x || {}) });
      if (p.kind === 'pct') {   // a composite's parts, a line each
        const fm = { type: 'custom', minMove: 0.01, formatter: v => `${v > 0 ? '+' : ''}${v.toFixed(2)}%` };
        P.base = ln('rgba(0,0,0,0)', 1, { priceFormat: fm }); P.base.createPriceLine({ price: 0, color: C.zero4, lineWidth: 1, lineStyle: 0, axisLabelVisible: false });
        this.F.src.parts.forEach((x, q) => P.lines.push({ s: ln(x.color, 2, { priceFormat: fm, lastValueVisible: true, title: x.name }), val: () => ({ H: this.F.pct, at: this.F.pct.at }), f: (H, h) => [H.v[q][h], H.first[h] ? 'rgba(0,0,0,0)' : x.color] }));
      } else if (p.kind === 'cont') { const fm = { type: 'custom', minMove: 0.01, formatter: v => v.toFixed(2) + '%' }; P.base = ln('rgba(0,0,0,0)', 1, { priceFormat: fm }); P.base.createPriceLine({ price: 0, color: C.zero4, lineWidth: 1, lineStyle: 0, axisLabelVisible: false }); this.F.src.parts.forEach((x, q) => P.lines.push({ s: ln(x.color, 2, { priceFormat: fm, lastValueVisible: true, title: x.name }), val: () => ({ H: this.F.cont, at: this.F.cont ? this.F.cont.at : new Int32Array(this.C.t.length).fill(-1) }), f: (H, h) => [H.v[q][h], x.color] })); } else if (p.kind === 'mom') { P.base = ch.addHistogramSeries({ color: C.up, base: 0, priceFormat: pf, priceLineVisible: false, lastValueVisible: true }); P.base.createPriceLine({ price: 0, color: C.zero, lineWidth: 1, lineStyle: 0, axisLabelVisible: false }); } else if (!i) {
        P.base = ch.addCandlestickSeries({ upColor: C.up, downColor: C.dn, borderUpColor: C.up, borderDownColor: C.dn, wickUpColor: C.up, wickDownColor: C.dn, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'price', precision: this.dig, minMove: this.F.src.move } });
      } else {
        // an unseen line on every candle: it keeps the panes' candles in step, holds the 0 line and keeps 0 on the scale, as TradingView does
        P.base = ln('rgba(0,0,0,0)', 1, { priceFormat: pf }); P.base.createPriceLine({ price: 0, color: p.kind === 'four' ? C.zero4 : C.zero, lineWidth: p.kind === 'four' ? 2 : 1, lineStyle: 0, axisLabelVisible: false });
        if (p.kind === 'msig') [5, 9, 15].forEach((tf, q) => { const color = ['#5bc0eb', '#ff9800', '#ad8cff'][q]; P.lines.push({ s: ln(color, 2, { lastValueVisible: true, title: tf + 'm' }), val: () => this.F.mm[tf], f: (H, h) => [H.s[h], color] }); }); else if (p.kind === 'mmacd') { P.lines.push({ s: ln('#5bc0eb', 2, { lastValueVisible: true }), val: () => this.F.mm[p.tf], f: (H, h) => [H.m[h], '#5bc0eb'] }); P.lines.push({ s: ln('#ff9800', 2, { lastValueVisible: true }), val: () => this.F.mm[p.tf], f: (H, h) => [H.s[h], '#ff9800'] }); } else if (p.kind === 'sig') p.lines.forEach((l, q) => P.lines.push({ s: ln(l.c[0], l.w, l.step ? { lineType: 1 } : null), val: () => this.N.panes[i][q], f: (H, h) => [H.s[h], H.s[h] > 0 ? l.c[0] : H.s[h] < 0 ? l.c[1] : '#787b86'] }));
        else {
          P.lines.push({ s: ln('#787b86', 4), val: () => this.N.panes[i], f: (H, h) => [H.m[h], X.FOUR(H.m[h], H.s[h])] });
          if (p.signal) P.lines.push({ s: ln(C.signal, 2), val: () => this.N.panes[i], f: (H, h) => [H.s[h], C.signal] });
          if (p.cloud) P.base.attachPrimitive(new Layer('bottom', (g, c, s, w) => this.cloud(g, c, s, w, i)));
          if (p.deep) P.base.attachPrimitive(new Layer('top', (g, c, s, w, h) => this.deep(g, c, h)));
        }
      }
      P.base.attachPrimitive(new Layer('bottom', (g, c, s, w, h) => this.shade(g, c, w, h)));
      if (!i && !p.kind) P.base.attachPrimitive(new Layer('bottom', (g, c, s, w, h) => this.levels(g, c, s, w, h)));
      if (!i && !p.kind && window.RdxStarts && STARTS.has(this.F.src.id)) P.base.attachPrimitive(this.sl = new Layer('top', (g, c, s, w, h) => this.starts(g, c, s, w, h)));
    });
    this.pct = this.cfg.panes[0].kind === 'pct'; this.arrange();
    this.drawing = NsbDraw.add({ own: this.pct, id: `rdx:${this.F.src.draw()}:${this.pct ? 'parts' : this.cfg.tf + 'm'}`, chart: this.P[0].ch, series: this.P[0].base, el: this.P[0].el, bars: () => this.bars(), tf: () => this.cfg.tf, fmt: v => v.toFixed(this.dig) + (this.pct ? '%' : ''), days: 'cme' });
    for (const P of this.P.slice(1)) this.drawing.pane(P.ch, P.base);
  }
  arrange() {   // the buttons, the drag lines and the saved arrangement
    this.stack = this.P[0].el.parentNode; const seen = {};
    for (const P of this.P) { const p = P.p, id = P.i ? `${p.kind}${p.tf || ''}${p.lines ? p.lines.map(l => l.tf).join('-') : ''}` : 'price'; P.id = seen[id] ? `${id}.${++seen[id]}` : (seen[id] = 1, id); P.h = p.h; P.shut = false; }
    const old = (stored(PANES) || {})[this.k]; this.order = [...this.P];
    if (old && Array.isArray(old.order)) {   // (a pane added to the page since then comes after the one it follows by default)
      const a = old.order.map(id => this.P.find(P => P.id === id)).filter(Boolean); this.P.forEach((P, i) => { if (!a.includes(P)) a.splice(i ? a.indexOf(this.P[i - 1]) + 1 : 0, 0, P); }); this.order = a;
      for (const P of this.P) { const h = old.h && old.h[P.id]; if (ok(h) && h > 0 && old.order.length === this.P.length) P.h = h; P.shut = !!P.i && (old.shut || []).includes(P.id); }
    }
    for (const P of this.P) {
      P.grip = Object.assign(document.createElement('div'), { className: 'ph', title: 'Drag to resize, double-click for the usual heights' }); P.el.appendChild(P.grip); this.drag(P);
      if (!P.i) continue; const bar = Object.assign(document.createElement('div'), { className: 'pc' }); P.btn = {};
      for (const [k, name, fn] of [['up', 'Move up', () => this.move(P, -1)], ['down', 'Move down', () => this.move(P, 1)], ['shut', 'Collapse', () => { P.shut = !P.shut; this.place(true); }]]) { const b = P.btn[k] = Object.assign(document.createElement('button'), { type: 'button', title: name, innerHTML: icon(k) }); b.setAttribute('aria-label', name); b.addEventListener('click', fn); bar.appendChild(b); }
      P.el.appendChild(bar);
    }
    const b = this.back = Object.assign(document.createElement('button'), { type: 'button', className: 'pback', title: 'Put the panes back as they were', innerHTML: icon('back') }); b.setAttribute('aria-label', b.title);
    b.addEventListener('click', () => { this.order = [...this.P]; for (const P of this.P) { P.h = P.p.h; P.shut = false; } this.place(true); }); $(this.k).querySelector('.chead h2').after(b);
    this.place(false);
  }
  move(P, d) { const a = this.order, i = a.indexOf(P), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; this.place(true); (P.btn[d < 0 ? 'up' : 'down'].disabled ? P.btn[d < 0 ? 'down' : 'up'] : P.btn[d < 0 ? 'up' : 'down']).focus({ preventScroll: true }); }
  place(save) {   // the panes in their order; the times stand under the lowest open one
    const a = this.order, open = a.filter(P => !P.shut), foot = open[open.length - 1], r = this.count ? this.P[0].ch.timeScale().getVisibleLogicalRange() : null;
    a.forEach((P, i) => { if (this.stack.children[i] !== P.el) this.stack.insertBefore(P.el, this.stack.children[i] || null); });
    a.forEach((P, i) => {
      P.el.style.flexGrow = P.h; P.el.classList.toggle('shut', P.shut); P.ch.applyOptions({ timeScale: { visible: P === foot } }); P.grip.hidden = !(a.slice(0, i).some(q => !q.shut) && a.slice(i).some(q => !q.shut));
      if (P.btn) { P.btn.up.disabled = i === 0; P.btn.down.disabled = i === a.length - 1; const t = P.shut ? 'Open' : 'Collapse'; if (P.btn.shut.title !== t) { P.btn.shut.title = t; P.btn.shut.setAttribute('aria-label', t); P.btn.shut.innerHTML = icon(P.shut ? 'open' : 'shut'); } }
    });
    const same = this.P.every((P, i) => a[i] === P && !P.shut && P.h === P.p.h); this.back.hidden = same;
    if (save) { const all = stored(PANES) || {}; if (same) delete all[this.k]; else all[this.k] = { order: a.map(P => P.id), shut: a.filter(P => P.shut).map(P => P.id), h: Object.fromEntries(a.map(P => [P.id, P.h])) }; store(PANES, all); }
    if (r) requestAnimationFrame(() => { this.show(r); level(); NsbDraw.redraw(); });
  }
  drag(P) {   // the line above a pane: the open pane over it and the one under it share the space anew
    const g = P.grip; g.addEventListener('dblclick', () => { for (const q of this.P) q.h = q.p.h; this.place(true); });
    g.addEventListener('pointerdown', e => {
      const a = this.order, i = a.indexOf(P), up = a.slice(0, i).filter(q => !q.shut).pop(), dn = a.slice(i).find(q => !q.shut); if (!up || !dn) return; e.preventDefault(); g.setPointerCapture(e.pointerId); g.classList.add('on');
      const open = a.filter(q => !q.shut), px = open.map(q => q.el.getBoundingClientRect().height), k = px.reduce((x, y) => x + y, 0) / open.reduce((x, q) => x + q.h, 0), y0 = e.clientY; let moved = false;
      const H = new Map(a.map(q => [q, q.shut ? q.h * k : px[open.indexOf(q)]])), u = H.get(up), d = H.get(dn), low = Math.min(40, u, d);
      const mv = q => { const z = Math.max(low - u, Math.min(d - low, q.clientY - y0)); if (!moved && !z) return; if (!moved) { moved = true; for (const [w, h] of H) { w.h = h; w.el.style.flexGrow = h; } } up.h = u + z; dn.h = d - z; up.el.style.flexGrow = up.h; dn.el.style.flexGrow = dn.h; };
      const end = () => { g.removeEventListener('pointermove', mv); g.classList.remove('on'); if (moved) this.place(true); };
      g.addEventListener('pointermove', mv); for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, end, { once: true });
    });
  }
  get N() { return this.F.R[this.q]; }
  get C() { return this.N.C; }
  get n() { return this.F.R ? this.C.t.length - this.n0 : 0; }   // candles on the chart
  bars() { if (!this.F.R) return []; const B = this.C; if (this._b && this._b.B === B && this._b.c === B.c[B.c.length - 1]) return this._b.a; const a = []; for (let j = this.n0; j < B.t.length; j++) a.push(this.pct ? { time: B.t[j], open: this.F.pct.v[0][j] || 0, close: this.F.pct.v[0][j] || 0 } : { time: B.t[j], open: B.o[j], close: B.c[j] }); this._b = { B, c: B.c[B.c.length - 1], a }; return a; }
  draw(from) {
    const r = this.P[0].ch.timeScale().getVisibleLogicalRange(), old = this.count || 0, B = this.C;
    this.n0 = B.t.findIndex(t => t >= from); const J = Array.from({ length: this.n }, (_, x) => this.n0 + x); this.count = J.length;
    const first = B.t[this.n0], moved = this.first !== undefined && this.first !== first ? J.findIndex(j => B.t[j] === this.first) : 0; this.first = first;
    if (!this.pct) this.P[0].base.setData(J.map(j => ({ time: B.t[j] / 1000, open: B.o[j], high: B.h[j], low: B.l[j], close: B.c[j] })));
    this.last();
    this.P.slice(this.pct ? 0 : 1).forEach(P => {
      P.base.setData(J.map(j => P.p.kind === 'mom' ? histPoint(B.t[j], this.F.mom, j) : { time: B.t[j] / 1000, value: 0 }));
      for (const l of P.lines) this.put(l);
    });
    if (this.touched && r && old) { const on = r.to >= old - 1, add = on ? this.count - old : moved > 0 ? moved : 0; this.show({ from: r.from + add, to: r.to + add }); }   // you scrolled: the same candles, or still the newest ones
    else this.newest();
  }
  // TradingView colours the stretch up to a point with that point's colour, this chart library the stretch after it: each point gets the next one's
  put(l) {
    const { H, at } = l.val(), B = this.C, a = []; let next = null;
    for (let j = B.t.length - 1; j >= this.n0; j--) { const time = B.t[j] / 1000; if (at[j] < 0) { a.push({ time }); continue; } const [value, color] = l.f(H, at[j]); a.push({ time, value, color: next || color }); if (!next) l.col = color; next = color; }
    l.s.setData(a.reverse());
  }
  last() {   // the last price, dotted across with its label, in the newest candle's colour
    if (this.pct) return; const B = this.C, j = B.t.length - 1, o = { price: B.c[j], color: B.c[j] >= B.o[j] ? C.up : C.dn };
    if (this.pl) this.pl.applyOptions(o); else this.pl = this.P[0].base.createPriceLine({ ...o, lineWidth: 1, lineStyle: 1, axisLabelVisible: true });
  }
  tick() {
    const B = this.C, j = B.t.length - 1, time = B.t[j] / 1000;
    for (const P of this.P) if (P.p.kind === 'mom') P.base.update(histPoint(B.t[j], this.F.mom, j));
    if (!this.pct) this.P[0].base.update({ time, open: B.o[j], high: B.h[j], low: B.l[j], close: B.c[j] });
    for (const P of this.P) for (const l of P.lines) { const { H, at } = l.val(); if ((P.p.kind === 'mmacd' || P.p.kind === 'msig') && at[j] < 0) l.s.update({ time }); if (at[j] >= 0) { const [value, color] = l.f(H, at[j]); if (color !== l.col) this.put(l); else l.s.update({ time, value, color }); } }
    this.last();
  }
  show(r) { for (const P of this.P) P.ch.timeScale().setVisibleLogicalRange(r); }
  newest() { const w = $(this.k).clientWidth - this.w; if (w > 0 && this.count) this.show({ from: this.count + 10 - w / this.cfg.space, to: this.count + 10 }); }
  shade(g, c, w, h) {   // outside 09:30 to 16:15 New York
    if (!this.F.R) return; const ts = c.timeScale(), B = this.C, r = ts.getVisibleLogicalRange(); if (!r) return; const half = ts.options().barSpacing / 2;
    const Q = this._s && this._s.B === B && this._s.n0 === this.n0 ? this._s.a : (this._s = { B, n0: this.n0, a: B.t.slice(this.n0).map(t => !rth(t)) }).a;
    g.fillStyle = C.eth; for (let i = Math.max(0, Math.floor(r.from)), e = Math.min(Q.length - 1, Math.ceil(r.to)); i <= e; i++) { if (!Q[i]) continue; let b = i; while (b < e && Q[b + 1]) b++; const x0 = ts.logicalToCoordinate(i) - half, x1 = ts.logicalToCoordinate(b) + half; g.fillRect(Math.max(0, x0), 0, Math.min(w, x1) - Math.max(0, x0), h); i = b; }
  }
  levels(g, c, s, w, h) {   // the session lines, without their names (owner 02/01/2027: "remove these labels from the charts too"); colours: SES in rdxwave-calc.js
    if (!this.F.R) return; const ts = c.timeScale(), T = this.C.t, n0 = this.n0, last = this.F.S.rows[this.F.S.rows.length - 1].t;
    const x = t => { let lo = n0, hi = T.length - 1; if (t > last) return Infinity; if (t <= T[lo]) return -1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m] <= t) lo = m; else hi = m - 1; } return ts.logicalToCoordinate(lo - n0); };
    for (const { q: [, col, dash, wd], t0, t1, v } of this.F.ses) {
      const a = t0 > last ? w : Math.max(0, x(t0)), b = Math.min(w, t1 === Infinity ? w : x(t1)); if (!(b - a > 1)) continue; const y = s.priceToCoordinate(v); if (y === null || y < 0 || y > h) continue;
      g.strokeStyle = col; g.lineWidth = wd; g.setLineDash(dash ? [7, 5] : []); const yy = Math.round(y) + 0.5; g.beginPath(); g.moveTo(a, yy); g.lineTo(b, yy); g.stroke();
    }
    g.setLineDash([]);
  }
  cloud(g, c, s, w, i) {   // his script's two fills: red from the MACD up to the signal, green from the MACD down to it
    if (!this.F.R) return; const { H, at } = this.N.panes[i], ts = c.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return; const y = v => s.priceToCoordinate(v);
    let a = Math.max(0, Math.floor(r.from)) + this.n0, e = Math.min(this.n - 1, Math.ceil(r.to)) + this.n0, p = null;
    while (a > this.n0 && at[a] < 0) a--; while (e < at.length - 1 && at[e] < 0) e++;
    for (let j = a; j <= e; j++) {
      if (at[j] < 0) continue; const m = H.m[at[j]], q = H.s[at[j]], n = { x: ts.logicalToCoordinate(j - this.n0), m: y(m), hi: y(Math.max(m, q)), lo: y(Math.min(m, q)) };
      if (p) for (const [k, col] of [['hi', 'rgba(242, 54, 69, 0.2)'], ['lo', 'rgba(76, 175, 80, 0.2)']]) { if (p[k] === p.m && n[k] === n.m) continue; g.fillStyle = col; g.beginPath(); g.moveTo(p.x, p.m); g.lineTo(n.x, n.m); g.lineTo(n.x, n[k]); g.lineTo(p.x, p[k]); g.fill(); }
      p = n;
    }
  }
  deep(g, c, h) {   // the strategy's marks: LD a lime triangle at the foot, SD a red one at the top
    if (!this.F.R) return; const ts = c.timeScale(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '12px "IBM Plex Sans", "Segoe UI", sans-serif';
    for (const { j, side } of this.F.R.marks) { if (j < this.n0) continue; const x = ts.logicalToCoordinate(j - this.n0); if (x === null || x < -10) continue; const L = side > 0, y = L ? h - 18 : 18, z = L ? -1 : 1;
      g.fillStyle = L ? '#00e676' : '#f23645'; g.beginPath(); g.moveTo(x, y + 5 * z); g.lineTo(x - 5, y - 4 * z); g.lineTo(x + 5, y - 4 * z); g.fill(); g.fillStyle = '#ffffff'; g.fillText(L ? 'LD' : 'SD', x, y + 13 * z); }
  }
  // where a chip move is beginning (rdxwave-starts.js): a triangle the way of the move, E or NE; hollow once this chart's own move was undone before it doubled
  starts(g, c, s, w, h) {
    if (!this.F.R || !SHOWN.on) return; const ts = c.timeScale(), B = this.C; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 11px "IBM Plex Sans", "Segoe UI", sans-serif'; g.lineJoin = 'round';
    for (const m of this.F.starts || []) {
      const q = this.at(m.t); if (q === null) continue; const x = ts.logicalToCoordinate(q); if (x === null || x < -12 || x > w + 12) continue;
      const up = m.side > 0, y0 = s.priceToCoordinate(up ? B.l[q + this.n0] : B.h[q + this.n0]); if (y0 === null) continue; const z = up ? 1 : -1, y = Math.max(up ? 6 : 28, Math.min(up ? h - 28 : h - 6, y0 + 7 * z)), col = m.ev ? '#f06aa5' : '#00c9a2';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5.5, y + 9 * z); g.lineTo(x + 5.5, y + 9 * z); g.closePath(); g.lineWidth = 4; g.strokeStyle = C.bg; g.stroke(); g.fillStyle = m.went < 0 ? C.bg : col; g.fill(); g.lineWidth = 1.6; g.strokeStyle = col; g.stroke();
      const t = m.ev ? 'E' : 'NE'; g.lineWidth = 3; g.strokeStyle = C.bg; g.strokeText(t, x, y + 18 * z); g.fillStyle = col; g.fillText(t, x, y + 18 * z);
    }
  }
  legend() {   // O H L C as on his chart; each pane's lines with their values (the Labels / Pane labels buttons)
    if (!this.F.R) return; const B = this.C; let j = B.t.length - 1; if (hover !== null) { let q = this.at(hover); if (q !== null) j = q + this.n0; }
    const set = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } }, f = v => v.toLocaleString('en-US', { minimumFractionDigits: this.dig, maximumFractionDigits: this.dig }), col = B.c[j] >= B.o[j] ? C.up : C.dn;
    if (this.pct) { const H = this.F.pct; set(`${this.k}-ohlc`, this.F.src.parts.map((x, q) => `<span style="color:${x.color}">${x.name} ${H.at[j] < 0 ? '-' : `${H.v[q][j] > 0 ? '+' : ''}${H.v[q][j].toFixed(2)}%`}</span>`).join(' &nbsp; ')); } else
    { const m = hover !== null && this.sl && SHOWN.on ? (this.F.starts || []).filter(m => m.t >= B.t[j] && m.t < B.t[j] + this.cfg.tf * MIN).pop() : null;   // the cursor on a mark: which event it belongs to
    set(`${this.k}-ohlc`, ['o', 'h', 'l', 'c'].map(q => `${q.toUpperCase()}<span style="color:${col}">${f(B[q][j])}</span>`).join(' ') + (m ? ` &nbsp; <span style="color:${m.ev ? '#f06aa5' : '#00c9a2'}">${m.ev ? `E: ${m.ev}` : 'NE'}, ${m.side > 0 ? 'up' : 'down'}${m.went > 0 ? ', doubled' : m.went < 0 ? ', undone' : ''}</span>` : '')); }
    for (const P of this.P.slice(1)) {
      const one = (l, name) => { const { H, at } = l.val(); let q = j; while (q > 0 && at[q] < 0) q--; if (at[q] < 0) return name; const [v, c] = l.f(H, at[q]); return `${name}<b class="t-v" style="color:${c}">${v.toFixed(this.dig > 2 ? 5 : 2)}</b>`; };
      set(`${this.k}-${P.i}-t`, P.p.kind === 'cont' ? '<span class="nm">Continuous % from ' + (this.F.cont ? label(this.F.cont.t) : 'loading') + ' | current-members proxy</span>' + this.F.src.parts.map((x, q) => '<span>' + one(P.lines[q], x.name + ' ') + '</span>').join('') : P.p.kind === 'msig' ? '<span class="nm">Momentum MACD signals</span>' + P.lines.map((l, q) => '<span>' + one(l, [5, 9, 15][q] + 'm') + '</span>').join('') : P.p.kind === 'mmacd' ? '<span class="nm">9m MACD of 5m momentum</span><span>' + one(P.lines[0], 'MACD ') + '</span><span>' + one(P.lines[1], 'Signal ') + '</span>' : P.p.kind === 'sig' ? `<span class="nm">MACD signal</span>${P.lines.map((l, q) => `<span>${one(l, P.p.lines[q].tf + 'm')}</span>`).join('')}` : `<span class="nm">MACD ${P.p.tf}m</span>${P.lines.map(l => `<span>${one(l, '')}</span>`).join('')}`);
    }
  }
  at(ms) { const T = this.C.t; let lo = this.n0, hi = T.length - 1; if (!(ms >= T[lo])) return null; while (lo < hi) { const q = (lo + hi + 1) >> 1; if (T[q] <= ms) lo = q; else hi = q - 1; } return ms - T[lo] < this.cfg.tf * MIN ? lo - this.n0 : null; }
}

const XN = (window.RdxStarts && RdxStarts.name) || 'ChipsX', STARTS = new Set([SYM, 'chips', 'MCL', 'HO', 'CL']), LEVELS = { setup3: XN, lines3: `${XN} without the indicators`, setup: 'E/NE setup', lines: 'E/NE lines', ...(window.RdxStarts && RdxStarts.strict ? { strict: 'E/NE strict' } : {}), all: 'E/NE all', off: 'E/NE off' }, SHOWN = { level: LEVELS[stored('nsb.rdxwave.startlevel3')] ? stored('nsb.rdxwave.startlevel3') : 'setup3', get on() { return this.level !== 'off'; } };   // the charts with the E / NE marks; the button's state
function startsOn(F) {   // the marks with how each went on this feed's own closed minutes
  const S = F.S; if (!window.RdxStarts || !S || !STARTS.has(F.src.id)) return; const a = S.rows.slice(0, S.closed); F.starts = a.length ? (RdxStarts[SHOWN.level] || []).filter(m => m.t0 >= a[0].t && m.t <= a[a.length - 1].t).map(m => ({ ...m, went: RdxStarts.went(a, m) })) : [];
  for (const v of on(F)) { if (v.sl && v.sl.p) v.sl.p.requestUpdate(); v.legend(); }
}
const both = f => { for (const v of Object.values(V)) f(v); };
const on = F => Object.values(V).filter(v => v.F === F);   // the charts on a feed
const mmacd = (F, tf) => { const a = F.S.rows.map((r, j) => ({ t: r.t, o: F.mom.v[j], h: F.mom.v[j], l: F.mom.v[j], c: F.mom.v[j] })), H = X.candles(a, tf, NsbCme), last = [], B = { t: [], end: [], c: [] }; H.of.forEach((k, j) => { last[k] = j; }); for (let k = 0; k < H.t.length; k++) { const j = last[k]; if (Number.isFinite(H.c[k]) && (a[j].t + MIN >= H.end[k] || j === a.length - 1)) { B.t.push(H.t[k]); B.end.push(H.end[k]); B.c.push(H.c[k]); } } X.macd(B); const at = X.points(F.R.M.C, B); if (!Number.isFinite(F.mom.v[a.length - 1])) at[at.length - 1] = -1; return { H: B, at }; };
function rebuild(F) {
  const s = F.src.series(); if (!s) return; F.S = s; F.R = X.compute(s.rows, s.closed, F.src.cal); F.ses = X.sessions(s.rows, NsbCme); if (F.src.parts) { const L = F.src.lines(); F.pct = X.pct(s.rows, L, NsbCme); F.mom = $('R-1')?.hasAttribute('data-momentum') && X.momentum ? X.momentum(s.rows, L) : null; }
    if (F.src.parts) { const L = F.src.lines(), n = s.rows.length; if (!F.ctBase && n) { const a = s.rows.findIndex((_, i) => L.every(x => Number.isFinite(x[i]))); if (a >= 0) F.ctBase = { t: s.rows[a].t, v: L.map(x => x[a]) }; } if (F.ctBase) { const v = L.map((x, p) => x.map(y => (Math.exp(y - F.ctBase.v[p]) - 1) * 100)); F.cont = { v, at: Int32Array.from(s.rows, (r, i) => r.t >= F.ctBase.t && v.every(x => Number.isFinite(x[i])) ? i : -1), t: F.ctBase.t, base: F.ctBase.v }; } }
      F.mm = F.mom ? {5: mmacd(F, 5), 9: mmacd(F, 9), 15: mmacd(F, 15)} : null;
  const t1 = s.rows[s.rows.length - 1].t; let k = NsbCme.key(t1); for (let n = 1; n < SHOW;) { k = NsbCme.prev(k); const w = new Date(k + 'T00:00:00Z').getUTCDay(); if (w > 0 && w < 6) n++; }
  const from = Math.max(NsbCme.open(k), s.from || 0); for (const v of on(F)) { v.draw(from); v.legend(); } level(); NsbDraw.redraw();
  startsOn(F);
  const note = F.src.note() || (Date.now() - t1 > 15 * MIN ? `Last minute ${label(t1)}` + (s.bad ? ' · a wrong last print left out' : '') : '');
  for (const v of on(F)) $(`${v.k}-note`).textContent = note;
}
function tick(F) {
  const c = F.src.cur(), S = F.S; if (!c) return; if (!S || S.rows[S.rows.length - 1].t !== c.t) { F.full(); return; }
  const b = S.rows[S.rows.length - 1]; b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; F.R.tick(c.c, b.h, b.l); if (F.pct && F.pct.base) F.src.linesNow().forEach((x, q) => { F.pct.v[q][S.rows.length - 1] = (Math.exp(x - F.pct.base[q]) - 1) * 100; }); if (F.cont) { const j = S.rows.length - 1, L = F.src.linesNow(); L.forEach((x, q) => { F.cont.v[q][j] = (Math.exp(x - F.cont.base[q]) - 1) * 100; }); F.cont.at[j] = F.cont.v.every(x => Number.isFinite(x[j])) ? j : -1; } if (F.mom) F.mom.v[S.rows.length - 1] = X.momentumNow(F.mom, F.src.linesNow()); if (F.mom) F.mm = {5: mmacd(F, 5), 9: mmacd(F, 9), 15: mmacd(F, 15)}; for (const v of on(F)) { v.tick(); v.legend(); }
}
let lvl = 0;   // one price-scale width down each chart, so its panes line up
function level() { clearTimeout(lvl); lvl = setTimeout(() => both(v => { const w = Math.max(80, ...v.P.map(P => P.ch.priceScale('right').width())); $(v.k).style.setProperty('--ax', `${w}px`); if (w !== v.w) { v.w = w; for (const P of v.P) P.ch.applyOptions({ rightPriceScale: { minimumWidth: w } }); if (!v.touched) v.newest(); } }), 120); }
const calm = (fn, ms) => { let due = 0, timer = 0; return () => { if (!timer) timer = setTimeout(() => { timer = 0; due = Date.now() + ms; fn(); }, Math.max(0, due - Date.now())); }; };
for (const F of FEEDS) { F.full = calm(() => rebuild(F), 700); F.move = calm(() => tick(F), 330); }   // prices about 3 a second

async function start() {
  await Promise.all(FEEDS.flatMap(F => [F.src.load(), F.src.first ? F.src.first() : null]));
  NsbDraw.setup({ key: 'nsb.rdxwave.draw', extra: true, when: label });
  V.L = new View('L'); V.R = new View('R');
  both(v => {
    for (const P of v.P) {
      for (const ev of ['pointerdown', 'wheel', 'touchstart']) P.el.addEventListener(ev, e => { if (e.target.closest('.pc, .ph')) return; v.touched = true; v.lead = P; }, { capture: true, passive: true });
      P.ch.timeScale().subscribeVisibleLogicalRangeChange(r => { if (!r || v.lead !== P) return; for (const q of v.P) if (q !== P) q.ch.timeScale().setVisibleLogicalRange(r); level(); });
      P.ch.subscribeCrosshairMove(p => {   // one cursor over both charts
        if (!p.sourceEvent) return; hover = p.time === undefined ? null : p.time * 1000;
        both(z => { if (!z.F.R) return; const i = hover === null ? null : z.at(hover); for (const q of z.P) { if (q === P) continue; if (i === null) q.ch.clearCrosshairPosition(); else q.ch.setCrosshairPosition(q.i || z.pct ? 0 : z.C.c[z.n0 + i], z.C.t[z.n0 + i] / 1000, q.base); } z.legend(); });
      });
    }
  });
  const board = $('board'), split = $('split'), setW = p => { p = Math.max(15, Math.min(85, p)); board.style.setProperty('--w1', `${p}fr`); board.style.setProperty('--w2', `${100 - p}fr`); store('nsb.rdxwave.split', p); };
  setW(+stored('nsb.rdxwave.split') || 50);
  split.addEventListener('pointerdown', e => { e.preventDefault(); split.setPointerCapture(e.pointerId); const r = board.getBoundingClientRect(), mv = q => setW((q.clientX - r.left) / r.width * 100), up = () => split.removeEventListener('pointermove', mv);
    split.addEventListener('pointermove', mv); split.addEventListener('pointerup', up, { once: true }); split.addEventListener('pointercancel', up, { once: true }); });
  split.addEventListener('dblclick', () => setW(50));
  const zone = z => { TZ = z === 'IST' ? 'IST' : 'ET'; both(v => { for (const P of v.P) P.ch.applyOptions(zoned()); v.legend(); }); };
  window.addEventListener('nsb:tz', e => zone(e.detail)); window.addEventListener('storage', e => { if (e.key === 'nsb.rdx.tz' && e.newValue) zone(e.newValue); });

  FEEDS.forEach(rebuild); $('loading').hidden = true;
  if (window.RdxStarts) {
    both(v => { if (!v.sl) return; const b = document.createElement('select'), show = () => { b.value = SHOWN.level; b.classList.toggle('on', SHOWN.on); }; b.className = 'sbtn'; b.setAttribute('aria-label', `${XN} and E / NE marks`); for (const l in LEVELS) b.add(new Option(LEVELS[l], l));
      b.title = RdxStarts.about || `Where a chip move is beginning: NVDA AMD AVGO MU INTC TSM together moved 3 times as far as usual in 3 minutes, marked when the minute closes. E: within 30 minutes after an open or a scheduled US release (dates known to ${RdxStarts.NEWS.until}). NE: any other time. Hollow: undone before it doubled.\n\nChipsX: a setup mark (below) with the day and the continuous line of XYZ100, of the Top 5 and of the chips on the same side of 0 (continuous: from 3.5 days before), only the first a turn of the 4, 5, 7 and 9 minute signal lines, none from 15:35 New York; about one a day. Its trades are on the ChipsX page.\n\nSetup: the first mark after the six cross every open line of the day, with every indicator on that side of 0; about 3 a day.\nLines: the same without the indicators; about 6 a day.\nStrict: 6 times as far, all six the same way; about 7 a day.\nAll: about 41 a day.\n\nNot a trade signal.`;
      v.sb = show; b.addEventListener('change', () => { SHOWN.level = b.value; store('nsb.rdxwave.startlevel3', SHOWN.level); both(z => { if (z.sl) z.sb(); }); FEEDS.forEach(startsOn); b.blur(); }); show(); $(v.k).querySelector('.chead h2').after(b); });
    RdxStarts.on = () => FEEDS.forEach(startsOn); RdxStarts.start().catch(e => console.error(e));
  }
  new ResizeObserver(calm(() => both(v => { if (!v.touched) v.newest(); }), 250)).observe(board);
  for (const F of FEEDS) { await F.src.live(F.move, F.full); setInterval(() => { F.src.load().then(F.full).catch(() => {}); }, 10 * MIN); }
}
window.addEventListener('DOMContentLoaded', () => { start().catch(e => { $('loading-text').textContent = 'Could not load: ' + e.message; console.error(e); }); });
window.RdxWave = { V, FEEDS, get R() { return FEEDS[0].R; }, get S() { return FEEDS[0].S; }, rebuild, tick };   // for checks
})();
