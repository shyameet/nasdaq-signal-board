// Edge Garden page (Signal Board). Reads data/garden/garden.json; marks changes NEW since this browser's last visit.
(() => {
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const usd = v => (v < 0 ? '−$' : (v > 0 ? '+$' : '$')) + Math.abs(Math.round(v)).toLocaleString('en-US');
  const usd0 = v => '$' + Math.round(v).toLocaleString('en-US');
  const DMY = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  const WORD = { bloom: 'Bloom', revived: 'Revived', fade: 'Fade', seed: 'Seed' };
  const SEEN = 'nsb.garden.seen', seen = localStorage.getItem(SEEN) || '';
  const fitLine = f => f ? `<div class="fit">Best prop fit now: <b>${esc(f.plan)}</b>, ${f.micros} micros: ${usd0(f.paid)} paid on ${usd0(f.spent)} spent (<b>${f.x}×</b>), ${f.payouts} payouts from ${f.accounts} account${f.accounts === 1 ? '' : 's'}${f.first_days != null ? `, first payout after ${f.first_days} days` : ''}. <span class="mut">Random twins on the same plan: ${f.twins_x}×.</span></div>` : '';
  function spark(line) {
    if (!line || line.length < 2) return '';
    const W = 300, H = 56, v = line.map(p => p[1]), lo = Math.min(0, ...v), hi = Math.max(0, ...v), y = x => H - 4 - (x - lo) / ((hi - lo) || 1) * (H - 8);
    const X = i => i / (line.length - 1) * W; let shade = '';
    line.forEach((p, i) => { if (p[2] && i < line.length - 1) shade += `<rect x="${X(i).toFixed(1)}" y="0" width="${(X(i + 1) - X(i)).toFixed(1)}" height="${H}" fill="var(--up)" opacity=".10"/>`; });
    const d = line.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ');
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Equity line, shaded while in bloom">${shade}<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line-strong)" stroke-dasharray="3 3"/><path d="${d}" fill="none" stroke="${v[v.length - 1] >= 0 ? 'var(--up)' : 'var(--down)'}" stroke-width="1.6"/></svg>`;
  }
  async function go() {
    let J; try { J = await (await fetch('data/garden/garden.json', { cache: 'no-cache' })).json(); } catch (e) { $('#alerts').textContent = 'The garden data did not load.'; return; }
    const ends = [...new Set(J.plants.map(p => p.data_to))].sort();
    $('#asof').textContent = `Simulated to ${DMY(ends[ends.length - 1])}${ends.length > 1 ? ` (some markets to ${DMY(ends[0])})` : ''} · built ${J.built}`;
    // alert board: turning first (major warnings), then recent changes
    const byId = Object.fromEntries(J.plants.map(p => [p.id, p])); const items = [];
    const fresh = p => p.data_to >= new Date(Date.parse(ends[ends.length - 1]) - 30 * 864e5).toISOString().slice(0, 10);
    J.plants.filter(p => fresh(p) && p.turning && (p.state === 'bloom' || p.state === 'revived')).forEach(p => items.push(`<div class="al turn"><div class="k"><span class="chip turn">Turning</span><b>${esc(p.market_name)}</b></div><div>${esc(p.exit_text)}: still in bloom, but its last 20 trades are now ${usd(p.last20)} against the twins' ${usd(p.twins20)}. It fades if this holds for three trades.</div></div>`));
    J.plants.filter(p => fresh(p) && p.turning && p.state === 'fade').forEach(p => items.push(`<div class="al turn"><div class="k"><span class="chip turn">Waking</span><b>${esc(p.market_name)}</b></div><div>${esc(p.exit_text)}: faded, but its last 20 trades are now ${usd(p.last20)} against the twins' ${usd(p.twins20)}. It blooms again if this holds for three trades.</div></div>`));
    const recent = J.alerts.slice(0, 18); let nNew = 0;
    recent.forEach(a => {
      const isNew = a.t > seen && seen !== ''; nNew += isNew;
      const txt = a.kind === 'fade' ? 'faded' : a.kind === 'revived' ? 'is blooming again' : 'started to bloom';
      items.push(`<div class="al ${a.kind}"><div class="k"><span class="chip ${a.kind}">${WORD[a.kind]}</span><b>${esc(a.market_name)}</b><span>${DMY(a.t)}</span>${isNew ? '<span class="new">NEW</span>' : ''}</div><div>${esc(a.exit_text)} ${txt}: last 20 trades ${usd(a.last20)}, random twins ${usd(a.twins20)}.</div>${fitLine(a.fit)}</div>`);
    });
    $('#alerts').innerHTML = items.join('') || '<p class="mut">No changes yet.</p>';
    $('#alsub').textContent = seen ? (nNew ? `${nNew} new since your last visit` : 'nothing new since your last visit') : 'newest first';
    localStorage.setItem(SEEN, J.alerts.length ? J.alerts[0].t : '');
    // whole garden by half-year
    $('#sum').innerHTML = Object.entries(J.totals).map(([h, v]) => `<div class="hcard"><b>${esc(h)}</b><div>Always on <span class="num ${v.always >= 0 ? 'up' : 'down'}">${usd(v.always)}</span></div><div>Money follows bloom <span class="num ${v.garden >= 0 ? 'up' : 'down'}">${usd(v.garden)}</span></div></div>`).join('');
    // plants
    const newest = ends[ends.length - 1], stale = new Date(Date.parse(newest) - 30 * 864e5).toISOString().slice(0, 10);
    const nb = J.plants.filter(p => p.state === 'bloom' || p.state === 'revived').length;
    $('#plsub').textContent = `${J.plants.length} plants · ${nb} in bloom`;
    $('#plants').innerHTML = J.plants.map(p => `<article class="pl ${p.state}"><div class="t1"><b>${esc(p.market_name)}</b><span>${esc(p.exit_text)}</span></div>
      <div class="row"><span class="chip ${p.state}">${WORD[p.state] || p.state}</span>${p.turning ? '<span class="chip turn">Turning</span>' : ''}${p.data_to < stale ? `<span class="chip">No data since ${DMY(p.data_to)}</span>` : ''}<span>since ${DMY(p.since)}</span></div>
      <div class="row"><span>Last 20 trades <b class="num ${p.last20 >= 0 ? 'up' : 'down'}">${usd(p.last20)}</b></span><span>Random twins <b class="num">${usd(p.twins20)}</b></span></div>
      ${spark(p.line)}
      <div class="halves">${Object.entries(p.halves).map(([h, v]) => `<span>${esc(h)} <span class="num ${v.always >= 0 ? 'up' : 'down'}">${usd(v.always)}</span></span>`).join('')}</div>
      <div class="row"><span>${p.micros} micro${p.micros === 1 ? '' : 's'}, ${p.stop ? 'stop $' + p.stop.toLocaleString('en-US') : 'no stop, out at 15:35 ET'}</span><span>${p.trades} trades</span><span>to ${DMY(p.data_to)}</span></div>
      ${fitLine(p.fit)}</article>`).join('');
  }
  go();
})();
