/* Indra Quant Signal Board: a live 24-hour clock with the date in every page's top bar (owner 05/12/2026: "put an actual 24hr clock
   along with the clock switches", "and date", "and put it on all pages across the site"). Its own NY ET | IST switch picks the
   clock shown large (the other one beside it, small); kept in this browser and shared with the RDX tab's clock switch. The RDX tab
   draws its own (its switch also sets that page's chart times). */
(() => {
'use strict';
if (window.NsbClock || document.getElementById('clock')) return;
const KEY = 'nsb.rdx.tz';
let tz = (() => { try { return localStorage.getItem(KEY) === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } })();
const css = `
  .nclk { display: inline-flex; align-items: center; gap: 6px; padding-left: 8px; border-left: 1px solid var(--line, #1c2430); white-space: nowrap; }
  .nclk .seg2 { display: inline-flex; padding: 2px; border: 1px solid var(--line, #1c2430); border-radius: 8px; background: var(--bg, #0a0d12); }
  .nclk .seg2 button { padding: 2px 7px; border: 0; border-radius: 6px; background: transparent; color: var(--muted, #8d99ab); cursor: pointer; font: 600 11px/1.3 "IBM Plex Mono", monospace; }
  .nclk .seg2 button[aria-pressed="true"] { background: var(--tile, #121922); color: var(--text, #e8eef6); box-shadow: inset 0 0 0 1px var(--line-strong, #283240); }
  .nclk .cd { font-size: 12px; color: var(--muted, #8d99ab); font-weight: 600; }
  .nclk b { font: 700 15px "IBM Plex Mono", ui-monospace, monospace; color: var(--text, #e8eef6); letter-spacing: .02em; }
  .nclk small { font-size: 10px; color: var(--muted, #8d99ab); font-weight: 600; }
  .nclk .co { font: 11px "IBM Plex Mono", ui-monospace, monospace; color: var(--faint, #5c6879); margin-left: 2px; }
  @media (max-width: 1100px) { .nclk .co, .nclk .cd { display: none; } }
  .topbar[data-clock="right"] .nclk { border-left: 0; padding-left: 0; }
  .topbar[data-clock="right"] .nclk .co, .topbar[data-clock="right"] .nclk .cd { display: none; }`;
// (owner 9/12/2026, Weekend Gap: "put the timer and the NY ET or IST and the recorder button on the right side"): a top bar with
// data-clock="right" gets the clock after its spacer (the right side), the time and its zone only; the page's own times
// follow the switch (the 'nsb:tz' event, this page; 'storage', other tabs)
const fmtOf = zone => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: zone });
const F = { ET: fmtOf('America/New_York'), IST: fmtOf('Asia/Kolkata') };
const part = (f, d) => { const o = {}; for (const p of f.formatToParts(d)) o[p.type] = p.value; return { date: `${o.weekday} ${o.day} ${o.month}`, time: `${o.hour}:${o.minute}:${o.second}` }; };
let box = null;
function paint() {
  if (!box) return;
  const d = new Date(), m = part(F[tz], d), other = tz === 'IST' ? 'ET' : 'IST', o = part(F[other], d);
  box.querySelector('.now').innerHTML = `<span class="cd">${m.date}</span><b>${m.time}</b><small>${tz}</small><span class="co">${o.date === m.date ? '' : o.date + ' '}${o.time} ${other}</span>`;
  for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tz === tz));
}
function mount() {
  const bar = document.querySelector('.topbar');
  if (!bar || box) return;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  box = document.createElement('div'); box.className = 'nclk'; box.title = 'Now: the chosen clock, and the other one beside it';
  box.innerHTML = '<span class="seg2" role="group" aria-label="Clock"><button type="button" data-tz="ET">NY ET</button><button type="button" data-tz="IST">IST</button></span><span class="now"></span>';
  box.addEventListener('click', e => { const z = e.target.dataset && e.target.dataset.tz; if (!z) return; tz = z; try { localStorage.setItem(KEY, z); } catch (x) {} paint(); window.dispatchEvent(new CustomEvent('nsb:tz', { detail: z })); });
  const sp = bar.querySelector(':scope > .spacer');
  if (sp) { if (bar.dataset.clock === 'right') sp.after(box); else sp.before(box); } else bar.appendChild(box);
  paint(); setInterval(paint, 1000);
}
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { tz = e.newValue === 'IST' ? 'IST' : 'ET'; paint(); } });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
window.NsbClock = { paint, tz: () => tz };
})();
