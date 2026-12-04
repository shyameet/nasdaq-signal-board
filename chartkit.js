/* Indra Quant Signal Board: a screenshot button and a full-screen button on every chart of every page (owner 05/12/2026: "add the
   drawing tools and screenshot options and chart fullscreen options on every chart on the signals board"; the RDX tab has its own).
   Load right after lightweight-charts.js: it wraps LightweightCharts.createChart to learn every chart a page makes, then puts two
   small buttons at the top right of each chart's block (its section / panel / card; the chart's own box when it has none):
     camera  a JPEG of the block's charts exactly as laid out on screen, with the block's title, the time and the I/Q Indra/Quant mark
     ⤢       the block alone, full screen (again, or Esc, to come back); the charts resize themselves
   Nothing else on a page changes. */
(() => {
'use strict';
if (window.NsbKit || !window.LightweightCharts) return;
const LW = window.LightweightCharts, make = LW.createChart, charts = [];
const HOST = '[data-kit], section, .panel, .card, .tile, article';
// (the library's own object is read-only: the page's LightweightCharts becomes a copy with createChart wrapped)
window.LightweightCharts = Object.assign({}, LW, { createChart(el, opts) {
  const chart = make.call(LW, el, opts), node = typeof el === 'string' ? document.getElementById(el) : el;
  if (node) { charts.push({ el: node, chart }); soon(); }
  return chart;
} });
let timer = 0;
const soon = () => { if (!timer) timer = setTimeout(() => { timer = 0; decorate(); }, 200); };
const live = () => charts.filter(c => document.contains(c.el));
const hostOf = el => (el.parentElement && el.parentElement.closest(HOST)) || el.parentElement || el;

const css = `
  .kit-bar { position: absolute; top: 4px; right: 6px; z-index: 40; display: flex; gap: 3px; opacity: .55; transition: opacity .15s; }
  .kit-host:hover > .kit-bar, .kit-bar:focus-within, .kit-max > .kit-bar { opacity: 1; }
  .kit-bar button { width: 24px; height: 22px; display: grid; place-items: center; padding: 0; border: 1px solid var(--line-strong, #283240);
    border-radius: 6px; background: rgba(10, 13, 18, .85); color: var(--muted, #8d99ab); cursor: pointer; font-size: 13px; line-height: 1; }
  .kit-bar button:hover { color: var(--text, #e8eef6); border-color: var(--accent, #5b8cff); }
  .kit-bar svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round; }
  .kit-max { position: fixed !important; inset: 0 !important; z-index: 9000 !important; width: auto !important; height: auto !important;
    max-width: none !important; max-height: none !important; margin: 0 !important; background: var(--bg, #0a0d12); overflow: auto; }
  body.kit-solo { overflow: hidden; }
  .kit-dot { width: 9px; height: 9px; border-radius: 50%; background: #f0555f; display: block; }
  body.nrec-on .kit-dot { animation: kitb 1s steps(2) infinite; }
  @keyframes kitb { 50% { opacity: .2; } }`;
const CAM = '<svg viewBox="0 0 20 20"><path d="M3 6.5h3l1.5-2h5l1.5 2h3v9H3z"/><circle cx="10" cy="11" r="3"/></svg>';

function decorate() {
  if (!document.getElementById('kit-css')) { const s = document.createElement('style'); s.id = 'kit-css'; s.textContent = css; document.head.appendChild(s); }
  const hosts = new Set(live().map(c => hostOf(c.el)));
  for (const h of hosts) {
    if (h.querySelector(':scope > .kit-bar') || h === document.body || h.tagName === 'MAIN') continue;
    if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
    h.classList.add('kit-host');
    const bar = document.createElement('div'); bar.className = 'kit-bar';
    bar.innerHTML = `<button type="button" class="kit-shot" title="Screenshot of this chart (JPEG)" aria-label="Screenshot of this chart">${CAM}</button>` +
                    `<button type="button" class="kit-rec" title="Record a video note of this chart (with your voice)" aria-label="Record this chart"><i class="kit-dot"></i></button>` +
                    `<button type="button" class="kit-full" title="This chart full screen (Esc to come back)" aria-label="Full screen">⤢</button>`;
    bar.addEventListener('pointerdown', e => e.stopPropagation());
    bar.querySelector('.kit-shot').addEventListener('click', e => { e.stopPropagation(); shot(h); });
    bar.querySelector('.kit-full').addEventListener('click', e => { e.stopPropagation(); full(h); });
    bar.querySelector('.kit-rec').addEventListener('click', e => { e.stopPropagation(); if (window.NsbRec) NsbRec.toggleFor(h, e.currentTarget); });
    h.appendChild(bar);
  }
}
function full(h) {
  const on = !h.classList.contains('kit-max');
  for (const x of document.querySelectorAll('.kit-max')) x.classList.remove('kit-max');
  if (on) h.classList.add('kit-max');
  document.body.classList.toggle('kit-solo', on);
  const b = h.querySelector(':scope > .kit-bar .kit-full'); if (b) { b.textContent = on ? '⤡' : '⤢'; b.title = on ? 'Back (Esc)' : 'This chart full screen (Esc to come back)'; }
  window.dispatchEvent(new Event('resize'));
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const m = document.querySelector('.kit-max'); if (m) full(m); } });

function title(h) {   // the block's own name: its heading / first label, else the page's title
  const t = h.querySelector('h1, h2, h3, .pname, .title, .name, .sym, b');
  return ((t && t.textContent) || document.title.split('·')[0]).trim().replace(/\s+/g, ' ').slice(0, 60);
}
function shot(h) {
  const r = h.getBoundingClientRect(), head = 32, dpr = window.devicePixelRatio || 1;
  const cs = live().filter(c => h.contains(c.el) && c.el.offsetParent !== null);
  if (!cs.length) return;
  const cv = document.createElement('canvas'); cv.width = Math.round(r.width * dpr); cv.height = Math.round((r.height + head) * dpr);
  const g = cv.getContext('2d'); g.fillStyle = getComputedStyle(document.body).backgroundColor || '#0a0d12'; g.fillRect(0, 0, cv.width, cv.height);
  // every canvas layer as it is on screen (owner 05/12/2026: drawings and marks were missing - takeScreenshot leaves their layers out)
  for (const c of h.querySelectorAll('canvas')) {
    const q = c.getBoundingClientRect(); if (!q.width || !q.height || c.closest('.kit-bar')) continue;
    g.drawImage(c, (q.left - r.left) * dpr, (q.top - r.top + head) * dpr, q.width * dpr, q.height * dpr);
  }
  const name = title(h), d = new Date(), two = n => String(n).padStart(2, '0');
  const when = d.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  g.scale(dpr, dpr); g.textBaseline = 'middle';
  g.font = '700 14px "IBM Plex Sans", "Segoe UI", sans-serif'; g.fillStyle = '#e8eef6'; g.fillText(name, 10, head / 2);
  const w = g.measureText(name).width;
  g.font = '12px "IBM Plex Mono", monospace'; g.fillStyle = '#8d99ab'; g.fillText(when, 24 + w, head / 2);
  g.font = 'italic 700 14px Candara, "Segoe UI", sans-serif'; g.fillStyle = '#E97132'; g.textAlign = 'right'; g.fillText('I/Q Indra/Quant', r.width - 10, head / 2);
  const a = document.createElement('a');
  a.download = `${(document.title.split('·')[0] || 'board').trim().replace(/[^A-Za-z0-9]+/g, '_')}_${name.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 30)}_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}.jpg`;
  a.href = cv.toDataURL('image/jpeg', 0.92); /* JPEG (owner 05/12/2026) */ document.body.appendChild(a); a.click(); a.remove();
}
setInterval(decorate, 3000);   // a chart made before its block joined the page, or a block rebuilt
window.NsbKit = { charts: live, decorate, shot, full };
})();
