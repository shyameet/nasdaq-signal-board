// Drawing tools on every chart page (owner 24/10/2026: "few tools like vertical line and horizontal line and measuring
// tool, that's it", in a sidebar that opens and closes for more space; 29/10: and a cross, both lines through one point
// with its time and price). A line or cross drawn on one chart shows on every price
// chart of the page (a measure stays on its own chart, owner 25/10), like TradingView's synced layouts: a time copies as it is; a price keeps the same % distance from
// that chart's own price at the drawing's time, because the charts beside each other are different instruments at
// different prices. Saved in this browser, per page. Also: while the chart is dragged, the crosshair keeps following
// the mouse (the chart library freezes it during a drag).
//
// A page calls NsbDraw.setup({ key, when }) once, NsbDraw.add(spec) for each price chart and NsbDraw.use(key) to switch
// to another set of drawings (India and Commodities keep one per setup). spec = { id (the instrument), chart, series
// (the candles), el (the chart's element), bars() (its candles, times in ms), tf() (candle minutes), fmt(price),
// active() (false: shows the drawings but can't draw, like the small tiles), days (where its days begin, as the page's
// day lines: 'cme', ms after 00:00 UTC, or t -> the day's number; none: the viewer's midnight: a cross's horizontal line
// stays on its own day, owner 5/11/2026) }.
// (05/12/2026, every page since the owner's "on every chart" - setup({ extra: false }) leaves them out): a trend line, a rectangle and a text note, each kept on the chart it was drawn on;
// a note's text is typed in a small box where it is placed, double-click a note to change it; every other page is unchanged)
(function () {
  const TWO = ['measure', 'trend', 'rect', 'arrow', 'range', 'rr'];   // the two-point drawings: own chart, a corner each end
  // (05/12/2026, owner: "add arrow and freehand / brush lines as options on the tools and a risk reward and price range tool")
  //   arrow   a trend line with a head at its end
  //   range   a price range: the band between two prices with the change and %
  //   rr      risk / reward: drag from the entry to the stop; the target starts at 2R and has its own handle; long when the stop is
  //           under the entry, short when over; the boxes, the R multiple and each leg in points and %
  //   brush   a freehand line (drag); moved as a whole
  const OWN = [...TWO, 'note', 'brush'];
  const UP_FILL = 'rgba(43, 182, 138, 0.16)', DN_FILL = 'rgba(240, 85, 95, 0.16)', UP_INK = '#2bb68a', DN_INK = '#f0555f';
  const rrTarget = d => ok(d.tp) ? d.tp : d.a.p + 2 * (d.a.p - d.b.p);
  const NOTE_BG = 'rgba(14, 19, 26, 0.92)';
  const INK = '#a78bfa', INK_TAG = '#7457d6', DOWN = '#f0555f', BG = '#0a0d12';
  const MEAS = 'rgba(232, 238, 246, 0.9)', MEAS_FILL = 'rgba(232, 238, 246, 0.09)', MEAS_TAG = '#5c6879';  // the measure: whitish (owner 25/10)
  const ok = v => typeof v === 'number' && isFinite(v);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const copy = v => JSON.parse(JSON.stringify(v));
  const charts = [];
  const S = { key: null, when: ms => new Date(ms).toLocaleString(), tool: null, items: [], sel: null, hover: null,
              temp: null, tempChart: null, gesture: null, press: false, pan: null, undo: [], extra: false };

  // ---- time <-> candle position, and the price of a chart at a time ----
  function indexAt(bars, tf, t) {  // fractional candle position of time t (extrapolated past either end)
    const n = bars.length, step = tf * 60000;
    if (t <= bars[0].time) return (t - bars[0].time) / step;
    if (t >= bars[n - 1].time) return n - 1 + (t - bars[n - 1].time) / step;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (bars[mid].time <= t) lo = mid; else hi = mid; }
    return lo + (t - bars[lo].time) / (bars[hi].time - bars[lo].time);
  }
  function timeAt(bars, tf, x) {
    const n = bars.length, step = tf * 60000;
    if (x <= 0) return bars[0].time + x * step;
    if (x >= n - 1) return bars[n - 1].time + (x - n + 1) * step;
    const i = Math.floor(x);
    return bars[i].time + (x - i) * (bars[i + 1].time - bars[i].time);
  }
  function closeAt(c, t) {  // chart c's price at time t: the close of its candle then (the first open before its data)
    const bars = c.bars();
    if (!bars.length) return null;
    if (t < bars[0].time) return bars[0].open;
    let lo = 0, hi = bars.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bars[mid].time <= t) lo = mid; else hi = mid - 1; }
    return bars[lo].close;
  }
  const point = (c, t, p) => ({ t, p, r: closeAt(c, t) });  // a point drawn on chart c, with c's price at that time
  function priceOn(c, q, src) {  // where point q, drawn on chart `src`, sits on chart c: the same % from c's price
    if (!q || !ok(q.p)) return null;
    if (src === c.id) return q.p;
    if (c.own || charts.some(x => x.id === src && x.own)) return null;   // (own: a chart in %, 01/01/2027: a price there means nothing on the others; times still copy)
    const here = closeAt(c, q.t);
    return ok(here) && q.r > 0 ? here * q.p / q.r : null;
  }
  function map(c) {  // chart c's mapping between the screen and (time, price); null while it has no candles
    const bars = c.bars(), ts = c.chart.timeScale();
    if (!bars.length) return null;
    const x0 = ts.logicalToCoordinate(0), x1 = ts.logicalToCoordinate(1);
    if (x0 === null || x1 === null || x1 === x0) return null;
    const step = x1 - x0, tf = c.tf();
    // h read only when asked: clientHeight makes the browser lay the page out again, and this runs on every frame (28/10/2026)
    // (a chart whose time axis is hidden, as the RDX pages' price pane, has an axis 0 wide: its pane's width instead, 01/01/2027)
    return { w: ts.width() || c.chart.paneSize().width, get h() { return c.el.clientHeight - ts.height(); }, bars, tf, step,
             x: t => x0 + indexAt(bars, tf, t) * step, y: v => ok(v) ? c.series.priceToCoordinate(v) : null,
             index: x => (x - x0) / step, price: y => c.series.coordinateToPrice(y) };
  }
  function atClose(c, m, x) {  // the candle under x and its close (owner 29/10/2026: the cross sits on the candle's close by itself)
    const i = Math.max(0, Math.min(m.bars.length - 1, Math.round(m.index(x)))), b = m.bars[i];
    return b ? point(c, b.time, b.close) : null;
  }
  function at(c, m, x, y, smooth) {  // the point under (x, y) on chart c, its time on the nearest candle (smooth: exactly under the mouse)
    const p = m.price(y), i = m.index(x);
    return ok(p) ? point(c, timeAt(m.bars, m.tf, smooth ? i : Math.round(i)), p) : null;
  }
  // A cross's day (owner 5/11/2026: "make it in such a way that it doesn't stretch beyond that particular day"): the candles of
  // the day its time falls in, as the chart's page counts days (c.days, as its day lines), from the half candle before the
  // first to the half after the last -> [x left, x right] on c's screen; null when that day has no candle on it
  const localDay = t => { const d = new Date(t); return d.getFullYear() * 512 + d.getMonth() * 32 + d.getDate(); };
  const dayOf = o => typeof o === 'function' ? o : o === 'cme' ? window.NsbCme.dayNo : ok(o) && o ? t => Math.floor((t - o) / 86400000) : localDay;
  function daySpan(c, m, t) {
    const day = c.dayOf || (c.dayOf = dayOf(c.days)), bars = m.bars, n = bars.length, k = day(t);
    const first = pred => { let lo = 0, hi = n; while (lo < hi) { const mid = (lo + hi) >> 1; if (pred(day(bars[mid].time))) hi = mid; else lo = mid + 1; } return lo; };
    const i0 = first(x => x >= k), i1 = first(x => x > k) - 1;
    return i0 > i1 ? null : [m.x(bars[i0].time) - m.step / 2, m.x(bars[i1].time) + m.step / 2];
  }
  function shape(c, m, d) {  // drawing d on chart c's screen
    if (d.type === 'vline') return { x: m.x(d.a.t) };
    if (d.type === 'brush') { const xs = (d.pts || []).map(q => [m.x(q.t), m.y(q.p)]); return xs.length > 1 && xs.every(q => q[1] !== null) ? { xs } : null; }
    const y1 = m.y(priceOn(c, d.a, d.src));
    if (d.type === 'cross') { const sp = daySpan(c, m, d.a.t); return { x: m.x(d.a.t), y: sp ? y1 : null, xl: sp && sp[0], xr: sp && sp[1] }; }  // (y null: its price is off this chart, or its day has no candle on it; the time line still shows)
    if (y1 === null) return null;
    if (d.type === 'hline') return { y: y1 };
    if (d.type === 'note') return { x1: m.x(d.a.t), y1 };
    const y2 = m.y(priceOn(c, d.b, d.src));
    if (y2 === null) return null;
    const out = { x1: m.x(d.a.t), y1, x2: m.x(d.b.t), y2 };
    if (d.type === 'rr') { out.yt = m.y(rrTarget(d)); if (out.yt === null) return null; }
    return out;
  }
  // A measure belongs to the chart it was drawn on (owner 25/10/2026: "separate, independent"); the lines show on all
  // A line or cross shows while the chart it was drawn on is on the page (owner 29/10/2026: switching the India stock left
  // the old stock's lines on the new one): lines drawn on the index stay, the old stock's come back with it
  const shows = (c, d) => OWN.includes(d.type) ? d.src === c.id : !d.src || charts.some(x => x.id === d.src);
  function hit(c, m, x, y) {  // the drawing under (x, y), and the part grabbed: a measure's corner ('a', 'b', 'ab', 'ba') or the 'body'
    const sel = S.items.find(d => d.id === S.sel), near = (px, py) => Math.hypot(px - x, py - y) <= 8;
    for (const d of [sel, ...S.items.slice().reverse()]) {
      const s = d && shows(c, d) && shape(c, m, d);
      if (!s) continue;
      if (d.type === 'note') {
        const w = noteSize(d).w, h = noteSize(d).h;
        if (x >= s.x1 - 2 && x <= s.x1 + w + 2 && y >= s.y1 - h - 2 && y <= s.y1 + 2) return { item: d, part: 'body' };
        continue;
      }
      if (d.type === 'brush') {
        for (let k = 1; k < s.xs.length; k++) { const [x1, y1] = s.xs[k - 1], [x2, y2] = s.xs[k], dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy,
          u = L ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L)) : 0; if (Math.hypot(x1 + u * dx - x, y1 + u * dy - y) <= 5) return { item: d, part: 'body' }; }
        continue;
      }
      if (d.type === 'rr') {
        if (d === sel) { if (near(s.x1, s.y1)) return { item: d, part: 'a' }; if (near(s.x2, s.y2)) return { item: d, part: 'b' }; if (near(s.x2, s.yt)) return { item: d, part: 'tp' }; }
        const t = Math.min(s.yt, s.y2), b = Math.max(s.yt, s.y2);
        if (x >= Math.min(s.x1, s.x2) - 4 && x <= Math.max(s.x1, s.x2) + 4 && y >= t - 4 && y <= b + 4) return { item: d, part: 'body' };
        continue;
      }
      if (d.type === 'trend' || d.type === 'arrow') {
        if (d === sel) { if (near(s.x1, s.y1)) return { item: d, part: 'a' }; if (near(s.x2, s.y2)) return { item: d, part: 'b' }; }
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / L)) : 0;
        if (Math.hypot(s.x1 + u * dx - x, s.y1 + u * dy - y) <= 5) return { item: d, part: 'body' };
        continue;
      }
      if (d.type === 'measure' || d.type === 'rect' || d.type === 'range') {
        if (d === sel) {  // the selected one's corners: drag one to change the measure (owner 25/10: edit it, no need to draw it again)
          if (near(s.x1, s.y1)) return { item: d, part: 'a' };
          if (near(s.x2, s.y2)) return { item: d, part: 'b' };
          if (near(s.x1, s.y2)) return { item: d, part: 'ab' };
          if (near(s.x2, s.y1)) return { item: d, part: 'ba' };
        }
        if (x >= Math.min(s.x1, s.x2) - 4 && x <= Math.max(s.x1, s.x2) + 4 && y >= Math.min(s.y1, s.y2) - 4 && y <= Math.max(s.y1, s.y2) + 4) return { item: d, part: 'body' };
      } else if (d.type === 'cross') { if (Math.abs(s.x - x) <= 5 || (s.y !== null && x >= s.xl && x <= s.xr && Math.abs(s.y - y) <= 5)) return { item: d, part: 'body' }; }
      else if (d.type === 'hline' ? Math.abs(s.y - y) <= 5 : Math.abs(s.x - x) <= 5) return { item: d, part: 'body' };
    }
    return null;
  }
  const noteCtx = document.createElement('canvas').getContext('2d');
  function noteSize(d) {   // a note's box in px: its lines (up to 40 characters each) and size
    noteCtx.font = '500 12px "IBM Plex Sans", "Segoe UI", sans-serif';
    const lines = []; for (const para of String(d.text || '').split('\n')) { let ln = ''; for (const wd of para.split(' ')) { if ((ln + ' ' + wd).trim().length > 40 && ln) { lines.push(ln); ln = wd; } else ln = (ln + ' ' + wd).trim(); } lines.push(ln); }
    const w = Math.max(24, ...lines.map(l => noteCtx.measureText(l).width)) + 12;
    return { lines, w, h: lines.length * 15 + 8 };
  }
  const lasting = ms => { const all = Math.round(ms / 60000), d = Math.floor(all / 1440), h = Math.floor(all % 1440 / 60), mm = all % 60;
    return d ? `${d}d ${h}h` : h ? `${h}h ${String(mm).padStart(2, '0')}m` : `${mm}m`; };
  const axisTag = (at, text, bg = INK_TAG) => ({ coordinate: () => at, text: () => text, textColor: () => '#ffffff', backColor: () => bg,
                                   visible: () => true, tickVisible: () => true });

  class Layer {  // the drawings on one chart (a Lightweight Charts series primitive)
    constructor(c) {
      this.c = c; this.m = null; this.shapes = []; this.prices = []; this.times = [];
      this.views = [{ zOrder: () => 'top', renderer: () => ({ draw: target => this.render(target) }) }];
    }
    attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
    detached() { this.requestUpdate = null; }
    paneViews() { return this.views; }
    priceAxisViews() { return this.prices; }
    timeAxisViews() { return this.times; }
    hitTest(x, y) {  // the chart asks on every mouse move; the answer sets the mouse cursor
      if (this.c.pane || !this.c.active()) return null;
      let cursor = null;
      if (S.gesture) cursor = S.gesture.kind === 'drag' ? 'grabbing' : 'crosshair';
      else if (S.tool || S.temp) cursor = 'crosshair';
      else {
        const m = map(this.c), h = m && hit(this.c, m, x, y), d = h && h.item, id = d ? d.id : null;
        if (id !== S.hover) { S.hover = id; queueMicrotask(redraw); }
        if (d) cursor = h.part !== 'body' || d.type === 'cross' ? 'move' : d.type === 'hline' ? 'ns-resize' : d.type === 'vline' ? 'ew-resize' : 'grab';
      }
      return cursor && { cursorStyle: cursor, externalId: 'drawing', zOrder: 'top' };
    }
    updateAllViews() {
      const c = this.c, m = map(c), shapes = [], prices = [], times = [];
      this.m = m; this.shapes = shapes; this.prices = prices; this.times = times;  // new arrays: the chart re-reads the tags
      if (!m) return;
      // a tag only while its line is on the chart: the chart pins an outside tag to the axis's end, where it reads as a line
      // there (owner 26/10/2026: scrolled back, a far line's time showed at the right edge)
      const priceTag = (v, bg) => { const y = m.y(v); if (y !== null && y >= 0 && y <= m.h) prices.push(axisTag(y, c.fmt(v), bg)); };
      const timeTag = (t, bg) => { const x = m.x(t); if (x >= 0 && x <= m.w) times.push(axisTag(x, S.when(t), bg)); };
      const all = S.items.map(d => ({ d, sel: d.id === S.sel, hover: d.id === S.hover }));
      if (S.temp && S.tempChart === c) all.push({ d: S.temp });
      for (const it of all) {
        if (c.pane && it.d.type !== 'vline' && it.d.type !== 'cross') continue;  // a pane under a chart shows the vertical lines only (a cross's too)
        if (!shows(c, it.d)) continue;
        const s = shape(c, m, it.d), d = it.d;
        if (!s) continue;
        shapes.push({ ...it, s });
        if (d.type === 'hline') priceTag(priceOn(c, d.a, d.src));
        else if (d.type === 'vline') { if (!c.pane) timeTag(d.a.t); }
        else if (d.type === 'cross') { if (!c.pane) { timeTag(d.a.t); if (s.y !== null && s.xr >= 0 && s.xl <= m.w) priceTag(priceOn(c, d.a, d.src)); } }  // its time and its price (while its day shows)
        else if (d.type === 'note' || d.type === 'brush') { /* no axis tags */ }
        else if (d.type === 'rr') { if (it.sel || it.hover || d === S.temp) { priceTag(d.a.p, MEAS_TAG); priceTag(d.b.p, DN_INK); priceTag(rrTarget(d), UP_INK); } }
        else if (it.sel || it.hover || d === S.temp) { priceTag(d.a.p, MEAS_TAG); priceTag(d.b.p, MEAS_TAG); timeTag(d.a.t, MEAS_TAG); timeTag(d.b.t, MEAS_TAG); }
      }
    }
    render(target) {
      const c = this.c, m = this.m;
      if (!m || !this.shapes.length) return;
      target.useBitmapCoordinateSpace(({ context: g, bitmapSize, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
        const W = bitmapSize.width, H = bitmapSize.height, X = x => x * hr, Y = y => y * vr;
        const px = w => Math.max(1, Math.round(w * hr));
        const crisp = (v, r, w) => Math.round(v * r) + (w % 2 ? 0.5 : 0);  // thin straight lines on whole pixels stay sharp
        const seg = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
        const handle = (x, y) => { g.beginPath(); g.arc(X(x), Y(y), 4.5 * hr, 0, 2 * Math.PI); g.fillStyle = BG; g.fill();
                                   g.lineWidth = px(1.5); g.strokeStyle = INK; g.stroke(); };
        const arrow = (x1, y1, x2, y2) => {  // the head at (x2, y2)
          seg(X(x1), Y(y1), X(x2), Y(y2));
          const len = Math.hypot(x2 - x1, y2 - y1);
          if (len < 12) return;
          const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
          g.beginPath(); g.moveTo(X(x2 - 7 * ux + 4 * uy), Y(y2 - 7 * uy - 4 * ux)); g.lineTo(X(x2), Y(y2));
          g.lineTo(X(x2 - 7 * ux - 4 * uy), Y(y2 - 7 * uy + 4 * ux)); g.stroke();
        };
        const box = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
                                         g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
        const tagBox = (text, cx, yEdge, above, ink) => {   // a small white label centred on cx, its bottom (above) or top at yEdge
          g.font = `600 ${Math.round(11 * vr)}px "IBM Plex Mono", ui-monospace, Consolas, monospace`;
          const bw = g.measureText(text).width + 14 * hr, bh = 20 * vr;
          const bx = Math.max(2 * hr, Math.min(W - bw - 2 * hr, X(cx) - bw / 2)), by = Math.max(2 * vr, Math.min(H - bh - 2 * vr, above ? Y(yEdge) - bh : Y(yEdge)));
          box(bx, by, bw, bh, 4 * hr); g.fillStyle = '#e8eef6'; g.fill();
          g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, bx + bw / 2, by + bh / 2);
        };
        g.save();
        g.lineCap = 'round';
        for (const { d, s, sel, hover } of this.shapes) {
          const bold = sel || hover;
          g.strokeStyle = INK;
          if (d.type === 'hline') {
            const w = px(bold ? 2 : 1.5), y = crisp(s.y, vr, w);
            g.lineWidth = w; seg(0, y, W, y);
            if (sel) handle(W / hr / 2, s.y);
          } else if (d.type === 'vline') {
            const w = px(bold ? 2 : 1.5), x = crisp(s.x, hr, w);
            g.lineWidth = w; seg(x, 0, x, H);
            if (sel && !c.pane) handle(s.x, H / vr / 2);
          } else if (d.type === 'cross') {  // the vertical line through the whole chart, the horizontal one (not in a pane) over its own day
            const w = px(bold ? 2 : 1.5), x = crisp(s.x, hr, w);
            g.lineWidth = w; seg(x, 0, x, H);
            if (!c.pane && s.y !== null && s.xr >= 0 && s.xl <= m.w) { const y = crisp(s.y, vr, w); seg(Math.max(0, X(s.xl)), y, Math.min(W, X(s.xr)), y); if (sel) handle(s.x, s.y); }
          } else if (d.type === 'arrow') {
            g.lineWidth = px(bold ? 2.5 : 2); arrow(s.x1, s.y1, s.x2, s.y2);
            if (sel) { handle(s.x1, s.y1); handle(s.x2, s.y2); }
          } else if (d.type === 'brush') {
            g.lineWidth = px(bold ? 3 : 2.5); g.lineJoin = 'round'; g.beginPath(); g.moveTo(X(s.xs[0][0]), Y(s.xs[0][1]));
            for (const [qx, qy] of s.xs.slice(1)) g.lineTo(X(qx), Y(qy)); g.stroke();
          } else if (d.type === 'range') {   // the band between the two prices, the change and %
            const l = Math.min(s.x1, s.x2), r = Math.max(s.x1, s.x2), t = Math.min(s.y1, s.y2), b = Math.max(s.y1, s.y2), dp = d.b.p - d.a.p, up = dp >= 0;
            g.fillStyle = up ? UP_FILL : DN_FILL; g.fillRect(X(l), Y(t), X(r - l), Y(b - t));
            g.strokeStyle = up ? UP_INK : DN_INK; g.lineWidth = px(1.5); seg(X(l), Y(s.y1), X(r), Y(s.y1)); seg(X(l), Y(s.y2), X(r), Y(s.y2));
            arrow((l + r) / 2, s.y1, (l + r) / 2, s.y2);
            tagBox(`${up ? '+' : '−'}${c.fmt(Math.abs(dp))}  ${c.own ? '' : `(${up ? '+' : '−'}${Math.abs(dp / d.a.p * 100).toFixed(2)}%)`}`, (l + r) / 2, up ? t - 4 : b + 4, up, up ? '#0b6b4f' : '#b3303b');
            if (sel) for (const [hx, hy] of [[s.x1, s.y1], [s.x2, s.y2]]) handle(hx, hy);
          } else if (d.type === 'rr') {   // risk / reward: the stop box red, the target box green, the R multiple
            const l = Math.min(s.x1, s.x2), r = Math.max(s.x1, s.x2), tp = rrTarget(d), risk = Math.abs(d.a.p - d.b.p), rew = Math.abs(tp - d.a.p);
            const long = d.b.p < d.a.p, rr = risk > 0 ? rew / risk : 0;
            g.fillStyle = DN_FILL; g.fillRect(X(l), Y(Math.min(s.y1, s.y2)), X(r - l), Y(Math.abs(s.y2 - s.y1)));
            g.fillStyle = UP_FILL; g.fillRect(X(l), Y(Math.min(s.y1, s.yt)), X(r - l), Y(Math.abs(s.yt - s.y1)));
            g.lineWidth = px(1.5); g.strokeStyle = '#e8eef6'; seg(X(l), Y(s.y1), X(r), Y(s.y1));
            g.strokeStyle = DN_INK; seg(X(l), Y(s.y2), X(r), Y(s.y2)); g.strokeStyle = UP_INK; seg(X(l), Y(s.yt), X(r), Y(s.yt));
            const pct = v => (v / d.a.p * 100).toFixed(2);
            tagBox(`${long ? 'LONG' : 'SHORT'}  R:R ${rr.toFixed(2)}  ·  target ${c.fmt(rew)} (${pct(rew)}%)`, (l + r) / 2, Math.min(s.yt, s.y2) - 4, true, '#0b6b4f');
            tagBox(`stop ${c.fmt(risk)} (${pct(risk)}%)`, (l + r) / 2, Math.max(s.yt, s.y2) + 4, false, '#b3303b');
            if (sel) { handle(s.x1, s.y1); handle(s.x2, s.y2); handle(s.x2, s.yt); }
          } else if (d.type === 'trend') {
            g.lineWidth = px(bold ? 2.5 : 2); seg(X(s.x1), Y(s.y1), X(s.x2), Y(s.y2));
            if (sel) { handle(s.x1, s.y1); handle(s.x2, s.y2); }
          } else if (d.type === 'rect') {
            const l = Math.min(s.x1, s.x2), r = Math.max(s.x1, s.x2), t = Math.min(s.y1, s.y2), b = Math.max(s.y1, s.y2);
            g.fillStyle = 'rgba(167, 139, 250, 0.12)'; g.fillRect(X(l), Y(t), X(r - l), Y(b - t));
            g.lineWidth = px(bold ? 2 : 1.5); g.strokeRect(X(l), Y(t), X(r - l), Y(b - t));
            if (sel) for (const [hx, hy] of [[s.x1, s.y1], [s.x2, s.y2], [s.x1, s.y2], [s.x2, s.y1]]) handle(hx, hy);
          } else if (d.type === 'note') {
            const { w, h, lines } = noteSize(d), bx = X(s.x1), by = Y(s.y1 - h);
            box(bx, by, w * hr, h * vr, 4 * hr); g.fillStyle = NOTE_BG; g.fill(); g.lineWidth = px(bold ? 1.5 : 1); g.stroke();
            g.fillStyle = '#e8eef6'; g.font = `500 ${Math.round(12 * vr)}px "IBM Plex Sans", "Segoe UI", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top';
            lines.forEach((ln, k) => g.fillText(ln, bx + 6 * hr, by + (4 + k * 15) * vr));
            g.beginPath(); g.arc(X(s.x1), Y(s.y1), 2.5 * hr, 0, 2 * Math.PI); g.fillStyle = INK; g.fill();   // its anchor: the time and price it is pinned to
          } else {  // measure: the change in price and %, and how many candles and how long (whitish, owner 25/10)
            const pa = d.a.p, pb = d.b.p, dp = pb - pa, up = dp >= 0, col = MEAS;
            const l = Math.min(s.x1, s.x2), r = Math.max(s.x1, s.x2), t = Math.min(s.y1, s.y2), b = Math.max(s.y1, s.y2);
            g.fillStyle = MEAS_FILL; g.fillRect(X(l), Y(t), X(r - l), Y(b - t));
            if (bold) { g.strokeStyle = 'rgba(232, 238, 246, 0.45)'; g.lineWidth = px(1); g.strokeRect(X(l), Y(t), X(r - l), Y(b - t)); }  // selected: its outline
            g.strokeStyle = col; g.lineWidth = px(1.5);
            arrow((s.x1 + s.x2) / 2, s.y1, (s.x1 + s.x2) / 2, s.y2); arrow(s.x1, (s.y1 + s.y2) / 2, s.x2, (s.y1 + s.y2) / 2);
            const n = Math.round(Math.abs(indexAt(m.bars, m.tf, d.b.t) - indexAt(m.bars, m.tf, d.a.t)));
            const lines = [`${up ? '+' : '−'}${c.fmt(Math.abs(dp))}  ${c.own ? '' : `(${up ? '+' : '−'}${Math.abs(dp / pa * 100).toFixed(2)}%)`}`,
                           `${n} bar${n === 1 ? '' : 's'}, ${lasting(Math.abs(d.b.t - d.a.t))}`];
            g.font = `600 ${Math.round(11 * vr)}px "IBM Plex Mono", ui-monospace, Consolas, monospace`;
            const bw = Math.max(...lines.map(text => g.measureText(text).width)) + 18 * hr, bh = 38 * vr;
            const bx = Math.max(2 * hr, Math.min(W - bw - 2 * hr, X((l + r) / 2) - bw / 2));
            const by = Math.max(2 * vr, Math.min(H - bh - 2 * vr, up ? Y(t) - bh - 8 * vr : Y(b) + 8 * vr));
            box(bx, by, bw, bh, 5 * hr); g.fillStyle = '#e8eef6'; g.fill();
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillStyle = up ? '#0b6b4f' : '#b3303b'; g.fillText(lines[0], bx + bw / 2, by + bh * 0.3);  // the change: green up, red down
            g.fillStyle = '#2a3442'; g.fillText(lines[1], bx + bw / 2, by + bh * 0.72);
            if (sel) for (const [hx, hy] of [[s.x1, s.y1], [s.x2, s.y2], [s.x1, s.y2], [s.x2, s.y1]]) {  // its corners, to drag
              g.beginPath(); g.arc(X(hx), Y(hy), 4.5 * hr, 0, 2 * Math.PI); g.fillStyle = BG; g.fill(); g.lineWidth = px(1.5); g.strokeStyle = MEAS; g.stroke();
            }
          }
        }
        g.restore();
      });
    }
  }

  function redraw() {
    for (const c of charts) for (const l of [c.layer, ...c.panes.map(q => q.layer)]) if (l.requestUpdate) l.requestUpdate();
  }
  // The same page open in two tabs (owner 24/10/2026: "save the drawings if the two tabs are open"): a tab saving its
  // drawings used to write over whatever the other tab had saved meanwhile. Now each save first adds the drawings the
  // other tab saved since this tab last read or wrote them (`known`: the ids it had then; one missing from this tab
  // now was deleted here, so it stays deleted), and each tab picks up the other's saves as they happen (storage event).
  let known = new Set();
  const valid = d => d && d.a && ok(d.a.t) && (d.type === 'vline' || ((d.type === 'hline' || d.type === 'cross') && ok(d.a.p) && ok(d.a.r))
    || (d.type === 'note' && ok(d.a.p) && ok(d.a.r) && typeof d.text === 'string')
    || (d.type === 'brush' && Array.isArray(d.pts) && d.pts.length > 1 && d.pts.every(q => ok(q.t) && ok(q.p)))
    || (TWO.includes(d.type) && ok(d.a.p) && ok(d.a.r) && d.b && ok(d.b.t) && ok(d.b.p) && ok(d.b.r)));
  function stored() {
    try { const a = JSON.parse(localStorage.getItem(S.key) || '[]'); return Array.isArray(a) ? a.filter(valid) : []; } catch (e) { return []; }
  }
  function save() {
    const mine = new Set(S.items.map(d => d.id));
    for (const d of stored()) if (d.id && !mine.has(d.id) && !known.has(d.id)) S.items.push(d);  // drawn in the other tab
    try { localStorage.setItem(S.key, JSON.stringify(S.items)); } catch (e) {}
    known = new Set(S.items.map(d => d.id));
    show();
  }
  function remember(state = JSON.stringify(S.items)) { S.undo.push(state); if (S.undo.length > 100) S.undo.shift(); }
  function load() {
    S.items = stored(); S.sel = null; S.hover = null; S.temp = null; S.undo = [];
    known = new Set(S.items.map(d => d.id));
  }
  window.addEventListener('storage', e => {  // the other tab saved: show its drawings here too (not in the middle of drawing)
    if (!S.key || e.key !== S.key || S.gesture || S.temp) return;
    S.items = stored(); known = new Set(S.items.map(d => d.id));
    if (S.sel && !S.items.some(d => d.id === S.sel)) S.sel = null;
    show(); redraw();
  });
  function setTool(tool) {
    S.tool = tool; S.temp = null; S.tempChart = null;
    for (const c of charts) c.el.classList.toggle('dr-on', !!tool);
    show(); redraw();
  }
  const local = (c, e) => { const r = c.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function down(e, c) {
    if (e.button !== 0 || S.gesture || !c.active()) return;
    const m = map(c), [x, y] = local(c, e);
    if (!m || x < 0 || y < 0 || x > m.w || y > m.h) return;  // the price and time axes keep their drag-to-scale
    if (S.temp) { finish(S.tempChart === c ? at(c, m, x, y, true) : null); S.press = true; return; }  // the second click
    const tool = !S.tool && e.shiftKey ? 'measure' : S.tool;  // Shift+drag: a quick measure
    const start = { c, x0: e.clientX, y0: e.clientY, moved: false };
    if (!tool) {
      const h = hit(c, m, x, y), d = h && h.item;
      if (!d) { if (S.sel) { S.sel = null; show(); redraw(); } S.pan = c; return; }  // empty space: the chart scrolls as usual
      S.sel = d.id;
      S.gesture = { ...start, kind: 'drag', item: d, part: h.part, orig: copy(d), before: JSON.stringify(S.items), from: { i: m.index(x), p: m.price(y) } };
    } else {
      const pt = tool === 'cross' ? atClose(c, m, x) : at(c, m, x, y, TWO.includes(tool) || tool === 'note' || tool === 'brush');
      if (!pt) return;
      if (tool === 'brush') {   // a freehand line: every point the mouse passes while pressed
        S.temp = { type: 'brush', src: c.id, a: pt, pts: [{ t: pt.t, p: pt.p }] }; S.tempChart = c;
        S.gesture = { ...start, kind: 'brush', lx: x, ly: y };
        S.press = true; show(); redraw(); return;
      }
      if (tool === 'note') {   // placed where clicked, its text typed at once
        remember(); const item = { id: uid(), type: 'note', src: c.id, a: pt, text: '' };
        S.items.push(item); S.sel = item.id; setTool(null); save(); redraw();
        setTimeout(() => editNote(c, item, true), 150); return;   // once the click that placed it is over (it would take the focus back)
      }
      if (TWO.includes(tool)) {  // drag from one point to the other, or click one, move, click the other
        S.temp = { type: tool, src: c.id, a: pt, b: { ...pt } }; S.tempChart = c;
        S.gesture = { ...start, kind: 'create' };
      } else {  // a line is placed at once; dragging before letting go moves it
        const before = JSON.stringify(S.items), item = { id: uid(), type: tool, src: c.id, a: pt };
        S.items.push(item); S.sel = item.id;
        setTool(null);
        S.gesture = { ...start, kind: 'drag', item, orig: copy(item), before, created: true, from: { i: m.index(x), p: m.price(y) } };
      }
    }
    S.press = true;
    show(); redraw();
  }
  function dragTo(g, x, y) {  // a line follows the mouse: by whole candles in time, or by the price moved on this chart
    const c = g.c, m = map(c), d = g.item, o = g.orig;
    if (!m) return;
    if (d.type === 'vline') {
      const di = Math.round(m.index(x) - g.from.i);
      d.a = { ...o.a, t: timeAt(m.bars, m.tf, Math.round(indexAt(m.bars, m.tf, o.a.t)) + di) };
    } else if (d.type === 'cross') {  // moved along the candles, always on the close of the one under the mouse
      const pt = atClose(c, m, x);
      if (pt) { d.src = c.id; d.a = pt; }  // kept as drawn on this chart
    } else if (d.type === 'brush') {
      const di = m.index(x) - g.from.i, dp = m.price(y) - g.from.p;
      if (!ok(dp)) return;
      d.pts = o.pts.map(q => ({ t: timeAt(m.bars, m.tf, indexAt(m.bars, m.tf, q.t) + di), p: q.p + dp })); d.a = { ...o.a, ...d.pts[0] };
    } else if (d.type === 'rr') {   // the entry, the stop (and the end time), the target, or the whole tool
      const pt = at(c, m, x, y, true); if (!pt) return;
      const tp0 = rrTarget(o);
      if (g.part === 'a') { d.a = pt; d.tp = tp0; }
      else if (g.part === 'b') { d.b = pt; d.tp = tp0; }
      else if (g.part === 'tp') d.tp = pt.p;
      else {
        const di = m.index(x) - g.from.i, dp = m.price(y) - g.from.p;
        if (!ok(dp)) return;
        const mv = q => point(c, timeAt(m.bars, m.tf, indexAt(m.bars, m.tf, q.t) + di), q.p + dp);
        d.a = mv(o.a); d.b = mv(o.b); d.tp = tp0 + dp;
      }
    } else if (d.type === 'note') {
      const di = m.index(x) - g.from.i, dp = m.price(y) - g.from.p;
      if (ok(dp)) d.a = point(c, timeAt(m.bars, m.tf, indexAt(m.bars, m.tf, o.a.t) + di), o.a.p + dp);
    } else if (TWO.includes(d.type)) {  // on its own chart: a corner, or the whole box, smoothly with the mouse
      const pt = at(c, m, x, y, true);
      if (!pt) return;
      if (g.part === 'a') d.a = pt;
      else if (g.part === 'b') d.b = pt;
      else if (g.part === 'ab') { d.a = { ...pt, p: o.a.p, r: o.a.r }; d.b = { ...o.b, p: pt.p }; }  // the corner at a's time and b's price
      else if (g.part === 'ba') { d.b = { ...pt, p: o.b.p, r: o.b.r }; d.a = { ...o.a, p: pt.p }; }  // the corner at b's time and a's price
      else {
        const di = m.index(x) - g.from.i, dp = m.price(y) - g.from.p;
        if (!ok(dp)) return;
        const mv = q => point(c, timeAt(m.bars, m.tf, indexAt(m.bars, m.tf, q.t) + di), q.p + dp);
        d.a = mv(o.a); d.b = mv(o.b);
      }
    } else {
      const was = priceOn(c, o.a, o.src), dp = m.price(y) - g.from.p;
      if (!ok(was) || !ok(dp)) return;
      d.src = c.id; d.a = point(c, o.a.t, was + dp);  // now kept as drawn on this chart
    }
  }
  function move(e) {
    if (S.pan) {  // the chart is being dragged: keep its crosshair on the mouse
      if (!(e.buttons & 1)) S.pan = null;
      else {
        const c = S.pan, [x, y] = local(c, e), t = c.chart.timeScale().coordinateToTime(x), p = c.series.coordinateToPrice(y);
        if (t !== null && ok(p)) c.chart.setCrosshairPosition(p, t, c.series);
      }
    }
    const g = S.gesture;
    if (g) {
      if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 3) g.moved = true;
      const [x, y] = local(g.c, e);
      if (g.kind === 'create') { const m = map(g.c), pt = m && at(g.c, m, x, y, true); if (pt) S.temp.b = pt; }
      else if (g.kind === 'brush') { if (Math.hypot(x - g.lx, y - g.ly) >= 3) { const m = map(g.c), pt = m && at(g.c, m, x, y, true); if (pt) { S.temp.pts.push({ t: pt.t, p: pt.p }); g.lx = x; g.ly = y; } } }
      else if (g.moved) dragTo(g, x, y);
      redraw();
    } else if (S.temp) {  // between the two clicks, the free end follows the mouse
      const c = S.tempChart, [x, y] = local(c, e), m = map(c), pt = m && at(c, m, x, y, true);
      if (pt) { S.temp.b = pt; redraw(); }
    }
  }
  function up() {
    S.press = false; S.pan = null;
    const g = S.gesture;
    if (!g) return;
    S.gesture = null;
    if (g.kind === 'create') { if (g.moved) finish(null); }  // after a plain click it waits for the second click
    else if (g.kind === 'brush') {
      const t = S.temp; S.temp = null; S.tempChart = null;
      if (t && t.pts.length > 1) { remember(); const item = { id: uid(), ...t }; S.items.push(item); S.sel = item.id; save(); }
      setTool(null);
    }
    else if (g.moved || g.created) { remember(g.before); save(); }
    redraw();
  }
  function finish(pt) {
    const t = S.temp;
    S.temp = null; S.tempChart = null;
    if (!t) return;
    if (pt) t.b = pt;
    if (t.a.t !== t.b.t || t.a.p !== t.b.p) {  // it stays, like the lines (owner 24/10): select it and Delete to remove
      remember();
      const item = { id: uid(), ...t };
      if (item.type === 'rr') item.tp = rrTarget(item);   // the target at 2R to start
      S.items.push(item); S.sel = item.id;
      save();
    }
    setTool(null);
  }
  function editNote(c, d, fresh) {   // a small text box over the chart at the note's place; Enter keeps it, Esc (or empty) drops a new one
    const m = map(c); if (!m) return;
    const s = shape(c, m, d); if (!s) return;
    const ta = document.createElement('textarea');
    ta.value = d.text || ''; ta.rows = 3; ta.placeholder = 'Note… (Enter to keep, Shift+Enter new line)';
    Object.assign(ta.style, { position: 'absolute', left: `${Math.max(0, s.x1)}px`, top: `${Math.max(0, s.y1 - 60)}px`, zIndex: 30, width: '240px',
      font: '12px "IBM Plex Sans", "Segoe UI", sans-serif', color: '#e8eef6', background: NOTE_BG, border: `1px solid ${INK}`, borderRadius: '6px', padding: '5px 6px', resize: 'both' });
    const host = c.el; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.appendChild(ta); ta.focus();
    let done = false;
    const close = keep => {
      if (done) return; done = true; ta.remove();
      const txt = ta.value.trim();
      if (!keep || !txt) { if (fresh || !txt) { S.items = S.items.filter(x => x.id !== d.id); S.sel = null; } }
      else d.text = txt;
      save(); redraw();
    };
    ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); close(true); } else if (e.key === 'Escape') close(!fresh); });
    const born = Date.now();
    ta.addEventListener('blur', () => { if (Date.now() - born < 400) { ta.focus(); return; } close(true); });
    ta.addEventListener('pointerdown', e => e.stopPropagation());
  }
  function del() {
    if (!S.sel) return;
    remember(); S.items = S.items.filter(d => d.id !== S.sel); S.sel = null;
    save(); redraw();
  }
  function undo() {
    const prev = S.undo.pop();
    if (prev === undefined) return;
    S.items = JSON.parse(prev); S.sel = null;
    save(); redraw();
  }
  function clearAll() {
    if (!S.items.length) return;
    remember(); S.items = []; S.sel = null;
    save(); redraw();
  }

  // ---- the sidebar ----
  const ICON = {
    vline: '<svg viewBox="0 0 20 20"><path d="M10 2.5v15"/><circle class="fill" cx="10" cy="10" r="1.9"/></svg>',
    hline: '<svg viewBox="0 0 20 20"><path d="M2.5 10h15"/><circle class="fill" cx="10" cy="10" r="1.9"/></svg>',
    cross: '<svg viewBox="0 0 20 20"><path d="M10 2.5v15M2.5 10h15"/><circle class="fill" cx="10" cy="10" r="1.9"/></svg>',
    measure: '<svg viewBox="0 0 20 20"><path d="M2.9 13.1l10.2-10.2 4 4-10.2 10.2z"/><path d="M5.6 10.4l1.5 1.5M7.8 8.2l1 1M10 6l1.5 1.5"/></svg>',
    trend: '<svg viewBox="0 0 20 20"><path d="M3.5 15.5l13-11"/><circle class="fill" cx="3.5" cy="15.5" r="1.9"/><circle class="fill" cx="16.5" cy="4.5" r="1.9"/></svg>',
    rect: '<svg viewBox="0 0 20 20"><rect x="3.5" y="5" width="13" height="10" rx="1"/></svg>',
    arrow: '<svg viewBox="0 0 20 20"><path d="M3.5 16.5l12-12M9 4.5h6.5V11"/></svg>',
    brush: '<svg viewBox="0 0 20 20"><path d="M3 14c2-3 4 1 6-2s2-6 4-6 2 3 4 1"/></svg>',
    range: '<svg viewBox="0 0 20 20"><path d="M3 4.5h14M3 15.5h14M10 6v8M7.8 8.2L10 6l2.2 2.2M7.8 11.8L10 14l2.2-2.2"/></svg>',
    rr: '<svg viewBox="0 0 20 20"><rect x="3.5" y="3.5" width="13" height="6" rx=".5"/><rect x="3.5" y="9.5" width="13" height="7" rx=".5"/><path d="M3.5 9.5h13" stroke-width="2"/></svg>',
    note: '<svg viewBox="0 0 20 20"><path d="M4 4.5h12v8.5H9.5L6 16v-3H4z"/><path d="M7 8h6M7 10.5h4"/></svg>',
    del: '<svg viewBox="0 0 20 20"><path d="M4 6h12M8.5 6V4h3v2M5.8 6l.8 10.5h6.8l.8-10.5"/></svg>',
    clear: '<svg viewBox="0 0 20 20"><path d="M11.4 3.7l4.9 4.9-7.6 7.6H5.4l-2-2a1.2 1.2 0 0 1 0-1.7z"/><path d="M7.6 7.5l4.9 4.9M9 16.2h7.5"/></svg>',
    fold: '<svg viewBox="0 0 20 20"><path d="M12 5l-5 5 5 5"/></svg>',
  };
  const css = `
    .dr-wrap { flex: 1; min-height: 0; display: flex; }
    .dr-wrap > main { flex: 1; min-width: 0; }
    .dr-rail { flex: none; width: 42px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 0;
      background: var(--surface, #0e131a); border-right: 1px solid var(--line-strong, #283240); }
    .dr-tool { width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 7px;
      background: transparent; color: var(--muted, #8d99ab); cursor: pointer; }
    .dr-tool:hover { color: var(--text, #e8eef6); background: var(--tile, #121922); }
    .dr-tool[aria-pressed="true"] { color: var(--accent, #5b8cff); background: rgba(91, 140, 255, .14); box-shadow: inset 0 0 0 1px rgba(91, 140, 255, .45); }
    .dr-tool:disabled { opacity: .3; cursor: default; background: transparent; color: var(--muted, #8d99ab); }
    .dr-tool svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .dr-tool svg .fill { fill: currentColor; stroke: none; }
    .dr-sep { width: 20px; height: 1px; margin: 6px 0; background: var(--line-strong, #283240); }
    .dr-grow { flex: 1; }
    .dr-rail.closed { width: 16px; padding: 0; }
    .dr-rail.closed > :not(.dr-fold) { display: none; }
    .dr-rail.closed .dr-fold { width: 16px; height: auto; flex: 1; border-radius: 0; place-items: end center; padding-bottom: 8px; }  /* the whole strip opens it */
    .dr-rail.closed .dr-fold svg { transform: rotate(180deg); }
    /* one chart expanded (chartkit.js): the tools stand beside it (owner 02/01/2027: "and drawing tools when a single grid is expanded") */
    body.kit-solo .dr-rail { position: fixed; left: 0; top: 0; bottom: 0; z-index: 9001; overflow-y: auto; }
    body.kit-solo .kit-max { left: 42px !important; } body.kit-solo:has(.dr-rail.closed) .kit-max { left: 16px !important; }
    .dr-on { touch-action: none; }  /* with a tool picked, a finger draws instead of scrolling the page */`;
  let rail = null;
  function show() {
    if (!rail) return;
    for (const b of rail.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === S.tool));
    rail.querySelector('.dr-del').disabled = !S.sel;
    rail.querySelector('.dr-clear').disabled = !S.items.length;
  }
  function mount() {
    const main = document.querySelector('main');
    if (!main || rail) return;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const wrap = document.createElement('div');
    wrap.className = 'dr-wrap';
    main.before(wrap);
    rail = document.createElement('nav');
    rail.className = 'dr-rail'; rail.setAttribute('aria-label', 'Drawing tools');
    const btn = (cls, icon, title, attrs = '') => `<button type="button" class="dr-tool ${cls}" title="${title}" aria-label="${title}" ${attrs}>${icon}</button>`;
    rail.innerHTML =
      btn('', ICON.vline, 'Vertical line: click a time', 'data-tool="vline"') +
      btn('', ICON.hline, 'Horizontal line: click a price', 'data-tool="hline"') +
      btn('', ICON.cross, 'Cross: a vertical and a horizontal line through one point, with its time and price', 'data-tool="cross"') +
      btn('', ICON.measure, 'Measure price, % and time: drag, or click two points (Shift+drag measures anytime)', 'data-tool="measure"') +
      (S.extra ? btn('', ICON.trend, 'Trend line: drag, or click two points', 'data-tool="trend"') +
                 btn('', ICON.arrow, 'Arrow: drag, or click two points', 'data-tool="arrow"') +
                 btn('', ICON.brush, 'Brush: draw freehand (drag)', 'data-tool="brush"') +
                 btn('', ICON.range, 'Price range: drag between two prices (the change and %)', 'data-tool="range"') +
                 btn('', ICON.rr, 'Risk / reward: drag from the entry to the stop; the target starts at 2R - drag its handle (long under, short over)', 'data-tool="rr"') +
                 btn('', ICON.rect, 'Rectangle: drag, or click two corners', 'data-tool="rect"') +
                 btn('', ICON.note, 'Note: click where it goes and type (double-click a note to change it)', 'data-tool="note"') : '') +
      '<span class="dr-sep" aria-hidden="true"></span>' +
      btn('dr-del', ICON.del, 'Delete the selected drawing (Del)') +
      btn('dr-clear', ICON.clear, 'Remove all drawings (Ctrl+Z brings them back)') +
      '<span class="dr-grow"></span>' +
      btn('dr-fold', ICON.fold, 'Hide the drawing tools');
    wrap.append(rail, main);
    for (const b of rail.querySelectorAll('[data-tool]')) b.onclick = () => setTool(b.dataset.tool === S.tool ? null : b.dataset.tool);
    rail.querySelector('.dr-del').onclick = del;
    rail.querySelector('.dr-clear').onclick = clearAll;
    const fold = rail.querySelector('.dr-fold');
    const setOpen = open => {
      rail.classList.toggle('closed', !open);
      fold.title = open ? 'Hide the drawing tools' : 'Show the drawing tools'; fold.setAttribute('aria-label', fold.title);
      if (!open && S.tool) setTool(null);
      try { localStorage.setItem('sb-draw-rail', open ? '1' : '0'); } catch (e) {}
    };
    fold.onclick = () => setOpen(rail.classList.contains('closed'));
    let open = true;
    try { open = localStorage.getItem('sb-draw-rail') !== '0'; } catch (e) {}
    setOpen(open);
    show();
  }

  function letGo() {
    const g = S.gesture;
    if (g && g.kind === 'drag') S.items = JSON.parse(g.before);  // put a half-dragged line back
    S.gesture = null; S.press = false; S.sel = null;
    setTool(null);
  }
  // on an expanded chart the first Esc puts the tool down, the next one leaves the full screen
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !document.body.classList.contains('kit-solo') || !(S.tool || S.gesture || S.sel) || (e.target.closest && e.target.closest('input, textarea, select'))) return;
    e.stopPropagation(); letGo();
  }, true);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.key === 'Escape') letGo();
    else if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel && !S.gesture) {
      e.preventDefault(); del();
    } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !S.gesture && S.undo.length) {
      e.preventDefault(); undo();
    }
  });

  window.NsbDraw = {
    setup({ key, when, extra }) {
      S.key = key; if (when) S.when = when; S.extra = extra !== false;   // (05/12/2026: trend line, rectangle and note on every page - owner: "add the drawing tools ... on every chart")
      load();
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
    },
    use(key) { if (key === S.key) return; S.key = key; load(); setTool(null); },
    add(spec) {
      const c = { active: () => true, fmt: v => v.toFixed(2), ...spec };
      // id() for a chart that shows one market or another (the MNQ page's basket chart, 5/11/2026): its drawings are the shown one's
      if (typeof spec.id === 'function') Object.defineProperty(c, 'id', { get: spec.id, enumerable: true });
      c.layer = new Layer(c); c.panes = [];
      c.series.attachPrimitive(c.layer);
      // a press that starts a drawing or grabs one never reaches the chart, so the chart doesn't scroll at the same time
      const onDown = e => down(e, c), onMouse = e => { if (S.press) { e.stopPropagation(); e.preventDefault(); } };
      const onTouch = e => { if (S.press) e.stopPropagation(); };
      const onLeave = () => { if (S.hover) { S.hover = null; redraw(); } };
      c.el.addEventListener('pointerdown', onDown, true);
      c.el.addEventListener('mousedown', onMouse, true);
      c.el.addEventListener('touchstart', onTouch, { capture: true, passive: true });
      c.el.addEventListener('mouseleave', onLeave);
      c.el.addEventListener('dblclick', e => {   // a note: change its text
        const m = map(c); if (!m) return; const [x, y] = local(c, e), h = hit(c, m, x, y);
        if (h && h.item.type === 'note') { e.stopPropagation(); S.sel = h.item.id; editNote(c, h.item, false); }
      }, true);
      if (S.tool) c.el.classList.add('dr-on');
      charts.push(c);
      return {
        pane(chart, series) {  // a MACD pane under this chart (same candles): the vertical lines go through it too
          const q = { ...c, chart, series, el: chart.chartElement(), pane: true };
          q.layer = new Layer(q);
          series.attachPrimitive(q.layer);
          c.panes.push(q);
        },
        remove() {
          const i = charts.indexOf(c);
          if (i >= 0) charts.splice(i, 1);
          try { c.series.detachPrimitive(c.layer); } catch (e) {}
          c.el.removeEventListener('pointerdown', onDown, true);
          c.el.removeEventListener('mousedown', onMouse, true);
          c.el.removeEventListener('touchstart', onTouch, { capture: true });
          c.el.removeEventListener('mouseleave', onLeave);
          if (S.pan === c) S.pan = null;
          if (S.tempChart === c) { S.temp = null; S.tempChart = null; }
          if (S.gesture && S.gesture.c === c) S.gesture = null;
        },
      };
    },
    redraw,
  };
})();
