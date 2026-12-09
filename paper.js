// Lucid paper week: the live PAPER page (owner 8/11/2026, D6: on the Signal Board site, not in its navigation, noindex;
// redesign 10/11/2026 to the owner's approved layout: summary strip, live now (the 4 Sim bots), all paper accounts,
// calendar, live trades; 10/11/2026 the owner's picks from the design canvas: Rules A (three buying-rule cards with the
// week's buys), Calendar A (one block a buying rule, the day's P&L in each square, balance and the way to the pass) and
// Trades A (one row a whole trade, open trades on top)).
// PAPER ONLY - Sim, no real money. It reads the VPS's paper-only feed: its address is in data/paper_feed.json {"url": ...}
// (read again while the feed fails, so a new address needs no code change); the document there is the publisher's
// sanitized "rdx-lucid-paper-public" v1 (v1.1 adds the bots' live numbers, every account's day by day and the trades feed).
// Polled every 5 s (30 s while the tab is hidden); when the feed is down the page keeps the last data, greyed, says since
// when, and keeps retrying (5 s, then 15 s, then 30 s). A request that gets no answer in 8 s counts as down too. One
// request at a time. Every account's trades come from the feed's second document (days.json next to paper.json), fetched
// again whenever the feed says it changed (days_at); the live trades are built from it (whole trades, entry and exit
// together). Nothing is stored in the browser.
// Market prices are shown only when the feed sends them (the publisher sends none unless the owner turns them on).
(function () {
  'use strict';
  const POLL_MS = 5000, HIDDEN_MS = 30000, FETCH_MS = 8000, FEED_FILE = 'data/paper_feed.json';
  const KIND = 'rdx-lucid-paper-public', KIND_DAYS = 'rdx-lucid-paper-days';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = v => typeof v === 'number' && isFinite(v);
  const int = v => ok(v) ? String(Math.round(v)) : '–';  // a count put into HTML: a number or a dash, never raw text
  const tms = s => { const t = Date.parse(s); return isFinite(t) ? t : null; };
  let fCT, fCTd, fCTw;
  try {
    fCT = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    fCTd = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    fCTw = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  } catch (e) { fCT = fCTd = fCTw = null; }
  const ct = s => { const t = typeof s === 'number' ? s : tms(s); return t == null ? '–' : fCT ? fCT.format(t) : new Date(t).toISOString().slice(11, 19) + 'Z'; };
  const ctd = s => { const t = tms(s); return t == null ? '–' : fCTd ? fCTd.format(t) : new Date(t).toISOString().slice(0, 16).replace('T', ' ') + 'Z'; };
  const ctw = s => { const t = tms(s); return t == null ? '–' : fCTw ? fCTw.format(t).replace(',', '') : new Date(t).toISOString().slice(5, 19).replace('T', ' ') + 'Z'; };
  const n2 = v => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd = v => ok(v) ? (v < 0 ? '−$' : '$') + n2(v) : '–';
  const sgn = v => ok(v) ? (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + n2(v) : '–';
  const cls = v => ok(v) ? (v > 0.004 ? 'up' : v < -0.004 ? 'down' : '') : '';
  const pnl = v => ok(v) ? `<span class="num ${cls(v)}">${sgn(v)}</span>` : '<span class="faint">–</span>';
  const pnlUsd = v => ok(v) ? `<span class="num ${cls(v)}">${v > 0.004 ? '+' : v < -0.004 ? '−' : ''}$${n2(v)}</span>` : '<span class="faint">–</span>';
  const px = v => ok(v) ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '–';
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const dayOf = (s, o) => isDate(s) ? new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', Object.assign({ timeZone: 'UTC' }, o)) : '–';
  const day = s => dayOf(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const short = s => isDate(s) ? dayOf(s, { weekday: 'short' }) + ' ' + dayOf(s, { day: 'numeric' }) : '–';   // "Mon 9"
  const ago = msv => { const s = Math.max(0, Math.round(msv / 1000)); return s < 90 ? `${s} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} h`; };
  const STATUS = { evaluation: 'Evaluation', funded: 'Funded', passed: 'Passed', failed: 'Failed', closed: 'Closed', ended: 'Ended' };
  const stChip = s => s ? `<span class="st ${esc(s)}">${esc(STATUS[s] || s)}</span>` : '';
  const SIDE = s => s === 'long' ? 'LONG' : s === 'short' ? 'SHORT' : '';
  const sideChip = (side, size) => SIDE(side) ? `<span class="pos ${side === 'long' ? 'long' : 'short'}">${SIDE(side)}${size ? ' ' + esc(size) : ''}</span>` : (size ? esc(size) : '');
  const NAME = { SC: 'Scalper 3m', GT: 'Gold TONL' };
  const KIND_NAME = { SC: 'Scalper', GT: 'Gold' };
  const GROUPS = [['SC', '50K'], ['SC', '25K'], ['GT', '50K'], ['GT', '25K']];
  const stratOf = id => /^SC/.test(id) ? 'SC' : 'GT';
  const sizeOf = id => (String(id).match(/-(50K|25K)-/) || [])[1] || '';
  const placeOf = id => Number((String(id).match(/#(\d+)$/) || [])[1]) || 0;
  const OPEN = new Set(['evaluation', 'funded', 'passed']);
  const CHECK = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5l2.5 2.5 4.5-5.5"></path></svg>';

  let feedUrl = null, doc = null, lastOk = 0, lastGen = null, lastGenAt = 0, fails = 0, firstFail = 0, timer = 0, rendered = null, busy = false;
  const filt = { strat: '', size: '' };           // the accounts table's filter (this page view only)
  let sel = null, daysDoc = null, daysErr = false, daysBusy = null;
  // owner 11/11/2026: the live trades are their own view (the page no longer grows with them), one session at a time;
  // #trades opens that view (a bookmark or a link), the overview is the page without a hash
  // owner 15/11/2026: #plans = the plan fleets view; owner 1/12/2026: #propfleet = the prop maths fleets (propfleet.js)
  const VIEWS = { '#trades': 'trades', '#plans': 'plans', '#botdays': 'botdays', '#propfleet': 'propfleet' };
  let view = VIEWS[location.hash] || 'main', trSess = null;

  // ---------------------------------------------------------------- the feed
  async function getJson(url, opts) {  // the answer AND its body within FETCH_MS, else it throws (AbortError)
    const c = typeof AbortController === 'function' ? new AbortController() : null;
    const t = c ? setTimeout(() => c.abort(), FETCH_MS) : 0;
    try {
      const r = await fetch(url, c ? Object.assign({}, opts, { signal: c.signal }) : opts);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  async function readFeed() {
    try {
      const j = await getJson(FEED_FILE, { cache: 'no-store' });
      return j && typeof j.url === 'string' && /^https:\/\/[^\s/@]+(:\d+)?\/[^\s]*$|^http:\/\/127\.0\.0\.1:\d+\/[^\s]*$/.test(j.url) ? j.url : null;
    } catch (e) { return null; }
  }
  const FEED_OPTS = { cache: 'no-cache', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' };
  async function poll() {
    if (busy) return;  // a request is still waiting: it schedules the next one itself
    busy = true; clearTimeout(timer);
    try {
      if (!feedUrl || (fails && fails % 6 === 0)) feedUrl = (await readFeed()) || feedUrl;
      if (feedUrl) {
        try {
          const j = await getJson(feedUrl, FEED_OPTS);
          if (!j || j.kind !== KIND || j.paper_only !== true) throw new Error('not the paper feed');
          fails = 0; firstFail = 0; lastOk = Date.now();
          if (j.generated !== lastGen) { lastGen = j.generated; lastGenAt = Date.now(); }
          doc = j;
          if (rendered !== j.generated) { render(); rendered = j.generated; }
        } catch (e) { fails++; if (!firstFail) firstFail = Date.now(); }  // refused, HTTP error, no answer in 8 s, bad JSON
      } else { fails++; if (!firstFail) firstFail = Date.now(); }
    } finally { busy = false; }
    timer = setTimeout(poll, document.hidden ? HIDDEN_MS : fails < 6 ? POLL_MS : fails < 20 ? 15000 : 30000);
    paint();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

  // the days document (every account's trades, day by day): next to the feed, fetched again when the feed says it changed
  const daysUrl = () => feedUrl && /paper\.json(\?|$)/.test(feedUrl) ? feedUrl.replace(/paper\.json(?=\?|$)/, 'days.json') : null;
  function fetchDays() {
    if (daysBusy) return daysBusy;
    const u = daysUrl();
    if (!u) { daysErr = true; return Promise.resolve(); }
    daysBusy = (async () => {
      try {
        const j = await getJson(u, FEED_OPTS);
        if (j && j.kind === KIND_DAYS && j.paper_only === true && !j.withheld && Array.isArray(j.accounts)) { daysDoc = j; daysErr = false; }
        else daysErr = true;
      } catch (e) { daysErr = true; } finally { daysBusy = null; }
    })();
    return daysBusy;
  }
  const daysStale = () => !daysDoc || !!(doc && doc.days_at && daysDoc.generated !== doc.days_at);

  // ---------------------------------------------------------------- the state dot, the "updated" time, the alert
  function paint() {
    const dot = $('dot'), upd = $('upd'), al = $('alert'), now = Date.now();
    let state = 'live', word = 'Live', msg = '', klass = '';
    const down = fails > 0 && (!doc || now - lastOk > 12000);
    if (down) {
      state = 'down'; word = doc ? `Not live · last ${ago(now - lastOk)} ago` : 'Not live'; klass = 'down';
      msg = doc ? `The feed from the VPS is down since ${ct(firstFail)} CT. Showing the last data it sent (updated ${ctd(doc.sim && doc.sim.asof || doc.generated)} CT); retrying.`
        : (feedUrl ? 'Waiting for the feed from the VPS: it does not answer yet (the simulator or its publisher may be off). Retrying.'
          : 'The feed address is not set yet. Retrying.');
    } else if (doc && doc.withheld) {
      state = 'stale'; word = 'Held back';
      msg = 'The VPS held this update back (its safety check found something that must not be public). Nothing is shown until the next clean one.';
    } else if (doc && now - lastGenAt > 30000) {
      state = 'stale'; word = 'Not updating';
      msg = `The feed answers but has not changed for ${ago(now - lastGenAt)}.`;
    } else if (doc && doc.sim && doc.sim.state !== 'ok') {
      state = 'stale'; word = 'Simulator off';
      msg = doc.sim.state === 'missing' ? 'The paper simulator has not written its status yet (it may not be running).' : 'The paper simulator\'s status could not be read; retrying.';
    } else if (doc && doc.sim && tms(doc.sim.asof) != null && tms(doc.generated) - tms(doc.sim.asof) > 60000) {
      state = 'stale'; word = 'Simulator quiet';
      msg = `The paper simulator's last update was ${ct(doc.sim.asof)} CT, ${ago(tms(doc.generated) - tms(doc.sim.asof))} before this feed's.`;
    } else if (doc && tms(doc.generated) != null && now - tms(doc.generated) > 600000) {
      state = 'stale'; word = 'Old data';  // 10 min: far above any clock difference between this device and the VPS
      msg = `The newest data from the VPS is from ${ctd(doc.generated)} CT (${ago(now - tms(doc.generated))} ago). If that looks wrong, check this device's clock.`;
    } else if (!doc) { state = ''; word = 'Connecting…'; }
    dot.className = 'lv ' + state; dot.lastChild.textContent = word;
    const asof = doc && !doc.withheld ? (doc.sim && doc.sim.asof) || doc.generated : null;
    upd.textContent = asof ? `Updated ${ct(asof)} CT · ${ago(now - tms(asof))} ago` : '';
    al.hidden = !msg; al.textContent = msg; al.className = 'alert ' + klass;
    $('main').classList.toggle('old', down || !!(doc && doc.withheld));
    setBar();  // the top bar can wrap to two rows on a phone: the band stays under it
  }
  let barH = 0;
  function setBar() {
    const h = $('bar').offsetHeight;
    if (h !== barH) { barH = h; document.documentElement.style.setProperty('--bar-h', h + 'px'); }
  }
  setInterval(paint, 1000);
  window.addEventListener('resize', setBar);

  // ---------------------------------------------------------------- render
  function setView(v, push) {
    if (v === 'propfleet') { location.href = 'paper-propfleet.html'; return; }  // owner 9/12/2026: the redesigned Prop maths fleets (month calendar, funded from day 1)
    view = v === 'trades' || v === 'plans' || v === 'botdays' || v === 'propfleet' ? v : 'main';
    for (const s of document.querySelectorAll('main > section[data-view]')) s.hidden = s.dataset.view !== view;
    for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.view === view ? 'true' : 'false');
    $('sum').hidden = view === 'plans' || view === 'botdays' || view === 'propfleet';  // the Lucid summary strip is not about the plan fleets
    if (push) {
      try { history.replaceState(null, '', view === 'main' ? location.pathname + location.search : '#' + view); } catch (e) { /* the view still switches */ }
      window.scrollTo(0, 0);
    }
    if (view === 'plans' && plansReady) loadPlans();  // plansReady: set once the plans block below has run
    if (view === 'botdays' && bdReady) loadBotDays();
    try { document.dispatchEvent(new CustomEvent('paper:view', { detail: view })); } catch (e) { /* an old browser: propfleet.js opens on its own */ }
  }
  $('views').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) setView(b.dataset.view, true); });
  window.addEventListener('hashchange', () => setView(VIEWS[location.hash] || 'main', false));
  setView(view, false);

  function render() {
    if (!doc || doc.withheld) return;
    renderSummary(); renderBots(); renderAccounts(); renderRules(); renderCal(); renderTrades();
    if (sel) renderDay();
    if (daysStale() && !daysBusy) fetchDays().then(() => { if (doc && !doc.withheld) { renderCal(); renderTrades(); renderDay(); } });
  }

  // 1. the summary strip
  function summaryOf() {
    if (doc.summary) return doc.summary;
    const c = doc.counts || {}, fl = doc.fleets || [], sum = k => fl.reduce((a, f) => a + ((f.to_date || {})[k] || 0), 0);  // a v1 feed
    const live = fl.filter(f => f.live);
    return { open: c.open, evaluation: c.evaluation, funded: c.funded, waiting: c.passed, passed: sum('passed'), failed: c.failed, closed: c.closed,
      today: live.length ? live.reduce((a, f) => a + (f.day_net || 0), 0) : null, fees: sum('fees'), recv: sum('recv'), net: sum('net') };
  }
  function renderSummary() {
    const s = summaryOf();
    const tile = (lbl, val, sub) => `<div class="tile"><span class="lbl">${lbl}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
    $('sum').innerHTML =
      tile('Open', `<span class="num">${int(s.open)}</span>`, `${int(s.evaluation)} evaluation · ${int(s.funded)} funded${s.waiting ? ` · ${int(s.waiting)} passed, not yet funded` : ''}`)
      + tile('Passed', `<span class="num up">${int(s.passed)}</span>`, 'evaluations passed to date')
      + tile('Failed', `<span class="num${s.failed ? ' down' : ''}">${int(s.failed)}</span>`, s.closed ? `to date · ${int(s.closed)} closed` : 'to date')
      + tile('Today\'s P&amp;L', pnlUsd(s.today), ok(s.today) ? 'all paper accounts, live' : 'no session now')
      + tile('Net to date', pnlUsd(s.net), `fees ${usd(s.fees)} · payouts ${usd(s.recv)}`);
  }

  // 2. live now: the 4 bots
  function instText(m) {
    const mon = typeof m.inst === 'string' ? (m.inst.match(/ (\d{2}-\d{2})$/) || [])[1] : null;
    return m.unit ? esc(m.unit) + (mon ? ' ' + esc(mon) : '') : esc(m.inst || '');
  }
  function bar(label, value, limit, stop) {
    const v = ok(value) ? (stop ? Math.max(0, -value) : Math.max(0, value)) : 0;
    const pct = ok(limit) && limit > 0 ? Math.min(100, v / limit * 100) : 0;
    return `<div class="bar${stop ? ' stop' : ''}"><span class="bl">${label}</span><span class="bt"><i style="width:${pct.toFixed(1)}%"></i></span>`
      + `<span class="bv">${Math.round(pct)}% of ${ok(limit) ? (stop ? '−' : '+') + n2(limit) : '–'}</span></div>`;
  }
  function botCard(m) {
    const role = m.role === 'primary' ? '<span class="tagx prim">feeds the paper</span>' : m.role === 'standby' ? '<span class="tagx">standby</span>' : '';
    const test = m.synthetic ? '<span class="tagx test">test data</span>' : '';
    // owner 11/11/2026: a bot that passed and bought its next evaluation says so ("Passed #1 (Tue 10)" = the session
    // that earned it); the feed's last_end = its latest ended purchase, so a later fail drops the chip
    const le = m.last_end, nNow = m.virtual && ok(m.virtual.n) ? m.virtual.n : null;
    const passed = le && le.how === 'pass' && isDate(le.s) && m.status === 'evaluation' && !(ok(le.n) && nNow != null && le.n >= nNow)
      ? `<span class="st passed" title="${esc(`Purchase${ok(le.n) ? ' #' + int(le.n) : ''} reached the target on the ${day(le.s)} session`
        + `${ok(le.best_pct) ? ` (best day ${le.best_pct.toFixed(3)}% of the profit)` : ''}; the bot now runs its next evaluation${nNow != null ? ', #' + int(nNow) : ''}.`)}">`
        + `Passed${ok(le.n) ? ' #' + int(le.n) : ''} (${esc(short(le.s))})</span>` : '';
    const head = `<div class="bh"><span class="acct">${esc(m.acct)}</span>${stChip(m.status)}${passed}${role}${test}</div>`
      + `<div class="bsub">${esc(m.strategy)} · ${esc(m.size)}${m.inst || m.unit ? ' · ' + instText(m) : ''}</div>`;
    if (m.state !== 'ok') return `<article class="card">${head}<div class="muted">No file from this bot this session yet.</div></article>`;
    const kp = `<div class="kpis"><div class="kpi"><span class="lbl">Balance</span><span class="big">${usd(m.balance)}</span>`
      + `<span class="sm">start of day ${usd(m.start_of_day)}</span></div>`
      + `<div class="kpi"><span class="lbl">Room to the max-loss floor</span><span class="big${ok(m.room) && m.room < 0 ? ' down' : ''}">${usd(m.room)}</span>`
      + `<span class="sm">floor ${usd(m.floor)}</span></div></div>`;
    const open = (m.open || []).filter(o => o.side === 'long' || o.side === 'short');
    const trades = open.length ? open.map(o => {
      const entry = ok(o.avg_px) ? o.avg_px : o.px;
      const prices = ok(entry) || ok(o.last_px) ? `<div class="tp"><span>entry <b>${px(entry)}</b></span><span>now <b>${px(o.last_px)}</b></span></div>` : '';
      const exits = ok(o.stop_px) || ok(o.target_px) ? `<div class="tx">stop ${px(o.stop_px)} · target ${px(o.target_px)}</div>` : '';
      return `<div class="trade"><div class="tl">${sideChip(o.side, o.size || (ok(o.qty) ? int(o.qty) : ''))}<span class="pnl ${cls(o.pnl)}">${ok(o.pnl) ? sgn(o.pnl) : '–'}</span></div>${prices}${exits}</div>`;
    }).join('') : '<div class="trade flat"><div class="tl"><span class="pos flat">FLAT</span> no open trade</div></div>';
    const today = ok(m.today) ? m.today : m.day_net;
    const bars = `<div class="bars">${bar('Day target', today, m.day_target, false)}${bar('Day stop', today, m.day_stop, true)}</div>`;
    const priced = m.price_t ? ` · live P&amp;L from the ${esc(ct(m.price_t).slice(0, 5))} CT minute bar` : '';
    const foot = `<div class="bf">Today ${pnl(today)} · ${int(m.trades_today || 0)} closed${priced}${m.warns_today ? ` · <span class="down">${int(m.warns_today)} warning${m.warns_today === 1 ? '' : 's'}</span>` : ''}</div>`;
    return `<article class="card">${head}${kp}${trades}${bars}${foot}</article>`;
  }
  // owner 20/11/2026 ("Yes, add T1"): T1 = THE TREND TWIN beside the bots, from the plan fleets document (plans.json): its account,
  // the session so far (the live view, provisional) and its trades when the feed carries them
  function t1Card() {
    const f = plDoc && !plDoc.withheld ? (plDoc.fleets || []).find(x => x.trend_twin) : null;
    if (!f) return '';
    const A = f.accounts || [], a = A.filter(x => !x[4]).pop() || A[A.length - 1];
    const lv = plDoc.live && f.live ? plDoc.live.session : null;
    const ad = a ? (a[10] || []) : [], last = ad[ad.length - 1];
    const todayRow = lv ? ad.find(x => x[0] === lv) : null, tdy = todayRow ? todayRow[1] : (lv ? 0 : null);
    const st = a ? (a[4] ? (/fail/.test(a[4]) ? 'failed' : 'ended') : a[5] === 'funded' ? 'funded' : 'evaluation') : '';
    const head = `<div class="bh"><span class="acct">T1 · the trend twin</span>${stChip(st)}${lv ? '<span class="tagx prim">live view, provisional</span>' : ''}</div>`
      + `<div class="bsub">Trend Trades 2NQ · ${esc(f.plan)} · ${esc(buyTxt(f.buying))}</div>`;
    if (!a) return `<article class="card">${head}<div class="muted">No account bought yet.</div></article>`;
    const kp = `<div class="kpis"><div class="kpi"><span class="lbl">Account #${int(a[0])} since bought</span><span class="big ${cls(last && last[4])}">${last ? sgn(last[4]) : '–'}</span>`
      + `<span class="sm">bought ${esc(day(a[1]))} · ${a[5] === 'funded' ? 'funded day ' + int(a[7]) : 'evaluation day ' + int(a[6])}</span></div>`
      + `<div class="kpi"><span class="lbl">Today</span><span class="big ${cls(tdy)}">${ok(tdy) ? sgn(tdy) : '–'}</span>`
      + `<span class="sm">${lv ? 'session ' + esc(day(lv)) + ' so far' : 'no session now'}</span></div></div>`;
    const days = ad.map(x => `<div class="t1d"><span>${esc(day(x[0]))}${lv && x[0] === lv ? ' · live' : ''}</span><span class="num ${cls(x[1])}">${sgn(x[1])}</span></div>`).join('');
    const T = plDoc.t1 && Array.isArray(plDoc.t1.trades) ? plDoc.t1.trades : null;
    const trades = T ? (T.length ? T.map(o => `<div class="trade"><div class="tl">${sideChip(o.side, o.size)}<span class="pnl ${cls(o.pnl)}">${ok(o.pnl) ? sgn(o.pnl) : 'open'}</span></div>`
      + `<div class="tp"><span>in ${esc(ct(o.entry_t).slice(0, 5))} <b>${px(o.entry_px)}</b></span><span>${o.exit_t ? `out ${esc(ct(o.exit_t).slice(0, 5))} <b>${px(o.exit_px)}</b>` : 'still open'}</span></div></div>`).join('')
      : '<div class="trade flat"><div class="tl"><span class="pos flat">FLAT</span> no trade this session</div></div>')
      : '<div class="trade flat"><div class="tl muted">Trades: not in the feed yet</div></div>';
    const foot = `<div class="bf">Fees ${usd(f.fees)} · payouts ${usd(f.recv)} · cash result ${pnlUsd(f.net)} · ${int(f.bought)} bought, ${int(f.passed)} passed</div>`;
    return `<article class="card">${head}${kp}<div class="t1days">${days}</div>${trades}${foot}</article>`;
  }
  function renderBots() {
    const ms = doc.masters || [];
    const ss = ms.map(m => m.session).filter(isDate).sort();
    const t1 = t1Card();
    $('live-sub').textContent = (ss.length ? `session ${day(ss[ss.length - 1])} · ` : '') + 'the 4 bots on NinjaTrader Sim' + (t1 ? ' · T1, the trend twin' : '');
    $('bots').innerHTML = ms.length || t1 ? ms.map(botCard).join('') + t1 : '<div class="empty">No bot data.</div>';
  }

  // 3. all paper accounts
  function ruleOf(fid) { const f = (doc.fleets || []).find(x => x.id === fid); return f ? f.rule_label : ''; }
  function accRow(a) {
    const open = OPEN.has(a.status);
    const flag = a.today === 'passed' || a.today === 'failed' ? ' <span class="faint">today</span>' : '';
    let need = '–';
    if (a.status === 'evaluation' && ok(a.pass_need)) need = usd(a.pass_need) + (ok(a.eval_days) ? `<span class="halt">day ${int(a.eval_days)}${ok(a.min_days) ? ' of ' + int(a.min_days) + '+' : ''}</span>` : '');
    else if (a.status === 'passed' || (a.passed && a.status !== 'evaluation')) need = '<span class="up">passed</span>';
    const pays = ok(a.payouts) && a.payouts ? int(a.payouts) + (ok(a.pay_recv) ? ' · ' + usd(a.pay_recv) : '') : (ok(a.pay_recv) ? usd(a.pay_recv) : '–');
    const today = a.session && ok(a.day_net) ? pnl(a.day_net) + (a.halted && a.halt ? `<span class="halt">${esc(a.halt)}</span>` : '') : '<span class="faint">–</span>';
    return `<tr class="row${open ? '' : ' done'}"><td class="c-id">${esc(a.id)}</td><td class="c-rule">${esc(ruleOf(a.fleet))}</td>`
      + `<td class="c-st">${stChip(a.status)}${flag}</td><td class="c-bal r">${usd(a.balance)}</td>`
      + `<td class="c-room r" data-l="Room">${open ? usd(a.room) : '–'}</td><td class="c-today r" data-l="Today">${today}</td>`
      + `<td class="c-need r" data-l="To pass">${need}</td><td class="c-pay r" data-l="Payouts">${pays}</td></tr>`;
  }
  function renderAccounts() {
    const all = doc.accounts || [];
    const ac = all.filter(a => (!filt.strat || stratOf(a.fleet) === filt.strat) && (!filt.size || sizeOf(a.fleet) === filt.size));
    $('acc-sub').textContent = `${ac.length === all.length ? all.length : ac.length + ' of ' + all.length} accounts · open ones first`;
    let body = '';
    for (const [s, z] of GROUPS) {
      const rows = ac.filter(a => stratOf(a.fleet) === s && sizeOf(a.fleet) === z);
      if (!rows.length) continue;
      const nOpen = rows.filter(a => OPEN.has(a.status)).length, nFail = rows.filter(a => a.status === 'failed').length;
      body += `<tr class="grp"><td colspan="8">${esc(NAME[s])} · ${esc(z)}<span>${nOpen} open${nFail ? ` · ${nFail} failed` : ''}</span></td></tr>`;
      body += rows.map(accRow).join('');
    }
    const head = '<thead><tr><th>Account</th><th>Buying rule</th><th>Status</th><th class="r">Balance</th><th class="r">Room</th>'
      + '<th class="r">Today</th><th class="r">To pass</th><th class="r">Payouts</th></tr></thead>';
    $('accts').innerHTML = body ? `<table class="atbl">${head}<tbody>${body}</tbody></table>` : `<div class="empty">${all.length ? 'No account in this filter.' : 'No paper account yet.'}</div>`;
  }
  document.querySelector('.filters').addEventListener('click', e => {
    const b = e.target.closest('.seg button');
    if (!b) return;
    const seg = b.parentElement;
    filt[seg.dataset.f] = b.dataset.v;
    for (const x of seg.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    if (doc && !doc.withheld) renderAccounts();
  });

  // ---------------------------------------------------------------- sessions and the buying rules
  // A session is named by the day it ends: Mon = Sun 17:00 CT to Mon 16:00 CT. The feed's sessions are the ones so far.
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const wdOf = s => new Date(s + 'T12:00:00Z').getUTCDay();          // 0 Sun … 6 Sat
  const isWd = s => wdOf(s) > 0 && wdOf(s) < 6;
  const nextWd = s => { let x = addD(s, 1); while (!isWd(x)) x = addD(x, 1); return x; };
  const weekOf = s => { const mon = addD(s, -((wdOf(s) + 6) % 7)); return [0, 1, 2, 3, 4].map(i => addD(mon, i)); };
  const sessList = () => (doc.sessions || []).filter(isDate).slice().sort();
  const curSess = () => { const ss = sessList(); return ss.length ? ss[ss.length - 1] : null; };
  const liveSet = () => new Set((doc.masters || []).concat(doc.accounts || []).flatMap(x => (x.days || []).filter(d => d.live).map(d => d.s)));
  function calCols() {  // every weekday from the Monday of the first session's week to the Friday of the last one's, and every session
    const ss = sessList();
    if (!ss.length) return [];
    const set = new Set(ss);
    for (let d = weekOf(ss[0])[0], end = weekOf(ss[ss.length - 1])[4]; d <= end; d = addD(d, 1)) if (isWd(d)) set.add(d);
    return [...set].sort();
  }
  function sessNo(s) {  // the paper's session number (1 = its first session), weekdays only
    const ss = sessList();
    if (!ss.length || s < ss[0]) return 0;
    let n = 0;
    for (let d = ss[0]; d <= s; d = addD(d, 1)) if (isWd(d)) n++;
    return n;
  }
  // the buying rules (the simulator's "every" meaning, lp_common.BUY_TEXT): what each one buys and when
  const RULES = [
    ['demo', 'As the demo', 'Same buying as the demo fund: Scalper buys one a session on the first 5 sessions, Gold on sessions 1, 2 and 3. '
      + 'A Scalper place that fails is bought again the next session; a Gold place buys again the session after it passes or fails.'],
    ['one', 'One every session', 'One new evaluation every session, while fewer than 10 are open.'],
    ['mwf', 'Mon / Wed / Fri', 'One new evaluation every Monday, Wednesday and Friday session, while fewer than 10 are open.'],
  ];
  function rulesOf() {
    const have = [...new Set((doc.fleets || []).map(f => f.rule).filter(Boolean))];
    const out = RULES.filter(r => have.includes(r[0]));
    for (const r of have) if (!RULES.some(x => x[0] === r)) out.push([r, ((doc.fleets || []).find(f => f.rule === r) || {}).rule_label || r, '']);
    return out;
  }
  const ruleOfAcct = a => { const f = (doc.fleets || []).find(x => x.id === a.fleet); return f ? f.rule : String(a.fleet || '').split('-')[2]; };
  function plans(rule, strat, s) {  // does this rule plan a purchase on this session (strat: SC / GT, or null = any)
    if (!isWd(s)) return false;
    if (rule === 'demo') { const k = sessNo(s); return k >= 1 && k <= (strat === 'GT' ? 3 : 5); }
    if (rule === 'one') return true;
    if (rule === 'mwf') return [1, 3, 5].includes(wdOf(s));
    return false;
  }
  const boughtOn = (rule, strat, s) => (doc.accounts || []).some(a => a.bought === s && ruleOfAcct(a) === rule && (!strat || stratOf(a.fleet) === strat));
  function ruleStats(rule) {
    const fl = (doc.fleets || []).filter(f => f.rule === rule);
    const td = k => fl.reduce((a, f) => a + (((f.to_date || {})[k]) || 0), 0), cn = k => fl.reduce((a, f) => a + (((f.counts || {})[k]) || 0), 0);
    const live = fl.filter(f => f.live && ok(f.day_net)), cs = curSess();
    let today = null, lab = cs ? `${dayOf(cs, { weekday: 'short' })} session` : 'Session';
    if (live.length) { today = live.reduce((a, f) => a + f.day_net, 0); lab += ' so far'; }
    else if (cs) {  // no live session: the last one, from the accounts' days
      const ds = (doc.accounts || []).filter(a => ruleOfAcct(a) === rule).map(a => (a.days || []).find(d => d.s === cs)).filter(d => d && ok(d.net));
      if (ds.length) today = ds.reduce((a, d) => a + d.net, 0);
    }
    // owner 11/11/2026: the rule's whole record, not just today: every evaluation it passed / failed since the start (the
    // summary tile's "passed to date" meaning: passed, funded, passed today, or a pass mark on any day) and its accounts'
    // trading P&L to date (every day's result of every account, fees not included)
    const accs = (doc.accounts || []).filter(a => ruleOfAcct(a) === rule);
    const mark = (a, m) => (a.days || []).some(d => (d.marks || []).includes(m));
    const passed = accs.filter(a => a.passed || a.status === 'passed' || a.status === 'funded' || a.today === 'passed' || mark(a, 'pass')).length;
    const failed = accs.filter(a => a.status === 'failed' || a.today === 'failed' || mark(a, 'fail')).length;
    const pls = accs.flatMap(a => (a.days || []).map(d => d.net)).filter(ok);
    const pl = pls.length ? Math.round(pls.reduce((a, v) => a + v, 0) * 100) / 100 : null;
    return { bought: td('bought'), fees: td('fees'), recv: td('recv'), net: td('net'), today, todayLab: lab, live: live.length > 0,
      passed, failed, funded: cn('funded'), pl };
  }
  function nextBuy(rule) {
    const cs = curSess();
    if (!cs) return '–';
    for (let s = nextWd(cs), i = 0; i < 15; s = nextWd(s), i++)
      if (rule === 'demo' ? plans('demo', 'SC', s) || plans('demo', 'GT', s) : plans(rule, null, s)) return `${day(s)} session`;
    return rule === 'demo' ? 'when a place frees up' : '–';
  }

  // 3b. the buying rules: one card a rule (the rule, this week's buys, its score so far)
  function strip(rule) {
    const cs = curSess(), wk = weekOf(cs);
    const rows = rule === 'demo' ? [['Scalper', 'SC'], ['Gold', 'GT']] : [['All four', null]];
    let h = '<div class="strip"><span></span>' + wk.map(s => `<span class="dh${s === cs ? ' now' : ''}">${esc(dayOf(s, { weekday: 'short' }))}</span>`).join('') + '</div>';
    for (const [nm, st] of rows) {
      h += `<div class="strip"><span class="sn">${nm}</span>` + wk.map(s => {
        const got = boughtOn(rule, st, s), plan = plans(rule, st, s) && s > cs;
        const lab = `${nm}, ${day(s)}: ${got ? 'bought' : plan ? 'planned' : 'no buy'}`;
        return `<span class="b ${got ? 'got' : plan ? 'plan' : 'no'}" title="${esc(lab)}" aria-label="${esc(lab)}">${got ? CHECK : plan ? '' : '–'}</span>`;
      }).join('') + '</div>';
    }
    return h;
  }
  const kv = (k, v, c, big) => `<div class="kv"><span class="k">${k}</span><span class="v num${big ? ' big' : ''}${c ? ' ' + c : ''}">${v}</span></div>`;
  function renderRules() {
    const rs = rulesOf(), cs = curSess();
    if (!rs.length || !cs) { $('rules').innerHTML = `<div class="empty">${rs.length ? 'No session yet.' : 'No buying rule in the feed.'}</div>`; return; }
    $('rules-sub').textContent = `the week of ${day(weekOf(cs)[0])} · next buys after the ${short(cs)} session`;
    $('rules').innerHTML = rs.map(([rule, name, text], i) => {
      const st = ruleStats(rule);
      return `<article class="rcard"><div class="rc-h"><span class="rk">Buying rule ${i + 1}</span><h3>${esc(name)}</h3><p>${esc(text)}</p></div>`
        + `<div class="rc-w"><span class="lbl2">Buys this week</span>${strip(rule)}</div>`
        + '<div class="rc-s">'
        + kv('Bought so far', int(st.bought), '', true)
        + kv('Passed to date', int(st.passed), st.passed ? 'up' : 'muted')
        + kv('Failed to date', int(st.failed), st.failed ? 'down' : 'muted')
        + kv('Funded', int(st.funded), st.funded ? 'up' : 'muted')
        + kv('Fees paid', n2(st.fees))
        + kv('Payouts received', n2(st.recv), cls(st.recv))
        + kv('Net so far', sgn(st.net), cls(st.net), true)
        + kv(esc(st.todayLab), sgn(st.today), cls(st.today))
        + `</div><div class="rc-n"><span class="lbl2">Next buy</span><b>${esc(nextBuy(rule))}</b></div></article>`;
    }).join('');
  }

  // 4. the calendar: one block a buying rule, one row an account, one square a session (its P&L), balance, the way to the pass
  function openIn(id, s) {  // the account's trades still open that session (the days document)
    const acc = daysDoc && (daysDoc.accounts || []).find(x => x.id === id);
    const dd = acc && (acc.days || []).find(x => x.s === s);
    return dd ? (dd.trades || []).filter(t => !t.tout || t.how === 'open') : [];
  }
  function cell(a, s, cs) {
    if (isDate(a.bought) && s < a.bought) return '<div class="dc nb">not bought</div>';
    const d = s > cs ? null : (a.days || []).find(x => x.s === s);
    if (!d) return '<div class="dc fut"></div>';
    const net = d.net, k = 'k-' + (cls(net) || 'flat'), marks = d.marks || [];
    let tag = '', tc = '';
    if (marks.includes('pass')) { tag = 'PASS'; tc = 'up'; }
    else if (marks.includes('fail')) { tag = 'FAIL'; tc = 'down'; }
    else if (marks.includes('payout')) { tag = 'payout'; tc = 'up'; }
    else if (d.live) {
      const halt = a.session === s && a.halt ? String(a.halt) : '';
      if (halt) { tag = halt === 'day target' ? 'target hit' : halt === 'day stop' ? 'day stop hit' : halt; tc = halt === 'day target' ? 'up' : halt === 'day stop' ? 'down' : ''; }
      else if (openIn(a.id, s).length) { tag = 'trade open'; tc = 'warn'; }
      else tag = d.n ? `${int(d.n)} trade${d.n === 1 ? '' : 's'}` : 'no trade yet';
    } else tag = d.n ? `${int(d.n)} trade${d.n === 1 ? '' : 's'}` : 'no trade';
    const isSel = sel && sel.a === a.id && sel.s === s;
    const lab = `${a.id}, ${day(s)}: ${ok(net) ? sgn(net) : 'no number'}, ${tag}${d.live ? ', live' : ''}`;
    return `<button type="button" class="dc ${k}${tc === 'warn' ? ' open' : ''}${isSel ? ' sel' : ''}" data-a="${esc(a.id)}" data-s="${esc(s)}"`
      + ` title="${esc(lab)}" aria-label="${esc(lab)}" aria-pressed="${isSel ? 'true' : 'false'}">`
      + `<span class="n ${cls(net)}">${ok(net) ? sgn(net) : '–'}</span><span class="g ${tc}">${esc(tag)}</span></button>`;
  }
  function toPass(a) {
    if (a.status === 'passed') return '<div class="tpb"><span class="pbar ok"><i style="width:100%"></i></span><span class="tpl up">PASSED</span></div>';
    if (a.status === 'funded') return '<div class="tpb"><span class="tpl up">FUNDED</span></div>';
    if (a.status === 'failed') return '<div class="tpb"><span class="tpl down">FAILED</span></div>';
    if (a.status !== 'evaluation') return `<div class="tpb"><span class="tpl muted">${esc((STATUS[a.status] || a.status || '–').toUpperCase())}</span></div>`;
    const t = a.pass_target, nd = a.pass_need;
    const p = ok(t) && t > 0 && ok(nd) ? Math.max(0, Math.min(1, (t - nd) / t)) : 0;
    return `<div class="tpb"><span class="pbar"><i style="width:${(p * 100).toFixed(1)}%"></i></span>`
      + `<span class="tpl">needs <b class="num">${ok(nd) ? n2(nd) : '–'}</b> more</span></div>`;
  }
  const chip = (k, v, c) => `<div class="chip"><span class="k">${k}</span><span class="v num${c ? ' ' + c : ''}">${v}</span></div>`;
  function renderCal() {
    const cols = calCols(), cs = curSess();
    if (!cols.length) { $('cal').innerHTML = `<div class="empty">${doc.sessions ? 'No session yet.' : 'The calendar needs the updated feed (v1.1).'}</div>`; return; }
    const liveS = liveSet(), n = `style="--n:${cols.length}"`;
    const head = `<div class="cg-row cg-head" ${n}><span class="lbl2">Account</span>`
      + cols.map(s => `<span class="lbl2${liveS.has(s) ? ' now' : ''}">${esc(short(s))}</span>`).join('')
      + '<span class="lbl2 r">Balance</span><span class="lbl2">To pass</span></div>';
    let html = '';
    for (const [rule, name, text] of rulesOf()) {
      const st = ruleStats(rule), accs = (doc.accounts || []).filter(a => ruleOfAcct(a) === rule);
      let rows = '';
      for (const [s, z] of GROUPS)
        for (const a of accs.filter(a => stratOf(a.fleet) === s && sizeOf(a.fleet) === z).sort((x, y) => placeOf(x.id) - placeOf(y.id)))
          rows += `<div class="cg-row" ${n}><div class="cg-a"><span class="nm">${KIND_NAME[s]} ${esc(z)} <span class="muted">#${int(placeOf(a.id))}</span></span>`
            + `<span class="sub">bought ${esc(short(a.bought))}</span></div>${cols.map(s2 => cell(a, s2, cs)).join('')}`
            + `<div class="r num">${ok(a.balance) ? n2(a.balance) : '–'}</div><div>${toPass(a)}</div></div>`;
      html += `<section class="cr"><div class="cr-h"><div class="cr-t"><h3>${esc(name)}</h3>${text ? `<p>${esc(text)}</p>` : ''}</div>`
        + `<div class="chips">${chip('Accounts', int(st.bought))}${chip('Passed to date', int(st.passed), st.passed ? 'up' : '')}`
        + `${chip('Failed to date', int(st.failed), st.failed ? 'down' : '')}${chip('P&amp;L to date', sgn(st.pl), cls(st.pl))}`
        + `${chip(st.live ? 'Today so far' : esc(st.todayLab), sgn(st.today), cls(st.today))}${chip('Fees paid', n2(st.fees))}</div></div>`
        + `<div class="cg-scroll"><div class="cg">${head}${rows || '<div class="muted">No account yet.</div>'}</div></div></section>`;
    }
    $('cal').innerHTML = html;
  }
  function findDay(id, s) {
    const x = (doc.accounts || []).find(a => a.id === id) || (doc.masters || []).find(m => m.acct === id);
    return x ? { row: x, d: (x.days || []).find(d => d.s === s) || null } : null;
  }
  $('cal').addEventListener('click', e => {
    const b = e.target.closest('button.dc');
    if (!b) return;
    const same = sel && sel.a === b.dataset.a && sel.s === b.dataset.s;
    sel = same ? null : { a: b.dataset.a, s: b.dataset.s };
    for (const x of document.querySelectorAll('#cal .dc.sel')) { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); }
    if (sel) { b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); }
    renderDay();
    if (sel) {
      if (daysStale()) fetchDays().then(renderDay);
      $('day').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
  $('day').addEventListener('click', e => {
    if (!e.target.closest('button.x')) return;
    sel = null; renderDay();
    for (const x of document.querySelectorAll('#cal .dc.sel')) { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); }
  });
  const MARKS = { fail: ['✕', 'failed'], pass: ['▲', 'passed'], payout: ['◆', 'payout'] };
  const HOW = { open: 'still open', exit: 'closed', closed: 'closed' };
  function renderDay() {
    const box = $('day');
    if (!sel || !doc) { box.hidden = true; box.innerHTML = ''; return; }
    const f = findDay(sel.a, sel.s);
    const d = f && f.d;
    const marks = d ? (d.marks || []).filter(x => MARKS[x]).map(x => `<span class="${x === 'fail' ? 'down' : 'up'}">${MARKS[x][0]} ${MARKS[x][1]}</span>`).join(' ') : '';
    let html = `<div class="dh"><b>${esc(sel.a)}</b><span>${esc(day(sel.s))}${d && d.live ? ' · live' : ''}</span>`
      + (d ? `<span>day ${pnl(d.net)}</span><span class="muted">end balance <span class="num">${usd(d.bal)}</span></span>${marks}` : '')
      + '<button type="button" class="x" aria-label="Close">×</button></div>';
    const acc = daysDoc && (daysDoc.accounts || []).find(x => x.id === sel.a);
    const dd = acc && (acc.days || []).find(x => x.s === sel.s);
    const trades = dd ? dd.trades || [] : null;
    if (trades && trades.length) {
      const hasPx = trades.some(t => 'px_in' in t);
      html += '<table class="dtbl"><thead><tr><th>In (CT)</th><th>Out (CT)</th><th>Trade</th>' + (hasPx ? '<th>Entry → exit</th>' : '')
        + '<th class="r">Result</th><th>How it ended</th></tr></thead><tbody>'
        + trades.map(t => `<tr><td class="tin">${esc(ct(t.tin))}</td><td class="tout">${t.tout ? esc(ct(t.tout)) : '–'}</td>`
          + `<td class="sd">${sideChip(t.side, t.size)}</td>` + (hasPx ? `<td class="pxs">${px(t.px_in)} → ${t.tout ? px(t.px_out) : '…'}</td>` : '')
          + `<td class="res r">${pnl(t.net)}</td><td class="how">${esc(HOW[t.how] || t.how || '')}</td></tr>`).join('')
        + '</tbody></table>';
      const sum = trades.reduce((a, t) => a + (ok(t.net) ? t.net : 0), 0);
      if (d && d.final && ok(d.net) && trades.every(t => ok(t.net)) && Math.abs(sum - d.net) > 0.5)
        html += `<div class="note">The trades are as the simulator saw them live (${sgn(sum)}); the after-close final for the day is ${sgn(d.net)}.</div>`;
    } else if (trades) html += '<div class="muted">No trade that day.</div>';
    else if (daysBusy || (!daysDoc && !daysErr)) html += '<div class="muted">Loading the trades…</div>';
    else html += '<div class="muted">The trades of this day are not available from the feed right now.</div>';
    box.innerHTML = html; box.hidden = false;
  }

  // 5. live trades: one row a whole trade (entry and exit), the same paper trade on several accounts = one row; open ones on top
  function acctLabel(ids) {  // ['GT-50K-demo#1', 'GT-50K-one#1', …] -> 'Gold 50K #1 (2 accounts)'; a bot keeps its name
    if (!ids.length || !String(ids[0]).includes('#')) return ids.join(', ');
    const g = new Map();
    for (const id of ids) {
      const k = `${KIND_NAME[stratOf(id)]} ${sizeOf(id)}`, p = placeOf(id);
      if (!g.has(k)) g.set(k, new Map());
      g.get(k).set(p, (g.get(k).get(p) || 0) + 1);
    }
    return [...g].map(([k, m]) => k + ' ' + [...m].sort((a, b) => a[0] - b[0]).map(([p, c]) => `#${p} (${c} account${c > 1 ? 's' : ''})`).join(', ')).join('; ');
  }
  function wholeTrades() {
    const M = new Map((doc.masters || []).map(m => [m.acct, m])), out = new Map();
    for (const acc of daysDoc.accounts || []) {
      const id = String(acc.id || ''), m = M.get(id), bot = !!m || !id.includes('#');
      const strat = bot ? (m && m.strat) || (/-SC$/.test(id) ? 'SC' : 'GT') : stratOf(id);
      const z = bot ? (m && m.size) || (/50/.test(id) ? '50K' : '25K') : sizeOf(id);
      for (const d of acc.days || []) for (const t of d.trades || []) {
        const open = !t.tout || t.how === 'open';
        const key = bot ? [id, d.s, t.tin, t.side, t.size].join('|') : [d.s, strat, z, t.tin, t.tout, t.side, t.size, t.net, t.how, t.px_in, t.px_out].join('|');
        let r = out.get(key);
        if (!r) out.set(key, r = { s: d.s, src: bot ? 'bot' : 'paper', strat, z, t, open, accts: [] });
        r.accts.push(id);
      }
    }
    const rows = [...out.values()];
    for (const r of rows) r.accts.sort((a, b) => a.split('#')[0] < b.split('#')[0] ? -1 : a.split('#')[0] > b.split('#')[0] ? 1 : placeOf(a) - placeOf(b));
    return rows.sort((a, b) => (String(a.t.tin).slice(0, 16) < String(b.t.tin).slice(0, 16) ? -1 : String(a.t.tin).slice(0, 16) > String(b.t.tin).slice(0, 16) ? 1 : 0)
      || (a.src === 'bot' ? 0 : 1) - (b.src === 'bot' ? 0 : 1) || (a.z === '50K' ? 0 : 1) - (b.z === '50K' ? 0 : 1) || (a.accts[0] < b.accts[0] ? -1 : 1));
  }
  function openPl(r) {  // the open trade's P&L so far, each account (a paper account: its day so far minus its closed trades that day)
    if (r.src === 'bot') {
      const m = (doc.masters || []).find(x => x.acct === r.accts[0]);
      const o = m && (m.open || []).find(o => o.t === r.t.tin) || (m && (m.open || []).length === 1 ? m.open[0] : null);
      return o && ok(o.pnl) ? o.pnl : null;
    }
    const a = (doc.accounts || []).find(x => x.id === r.accts[0]);
    const d = a && (a.days || []).find(x => x.s === r.s);
    const acc = (daysDoc.accounts || []).find(x => x.id === r.accts[0]);
    const dd = acc && (acc.days || []).find(x => x.s === r.s);
    if (!d || !d.live || !ok(d.net) || !dd) return null;
    const opens = (dd.trades || []).filter(t => !t.tout || t.how === 'open');
    if (opens.length !== 1) return null;  // two open at once: the feed has only their sum
    return Math.round((d.net - (dd.trades || []).reduce((s, t) => s + (t.tout && ok(t.net) ? t.net : 0), 0)) * 100) / 100;
  }
  const inSince = t => { const w = ctw(t); return w.length > 3 ? w.slice(0, -3) : w; };   // "Mon 17:00"
  function openCard(r) {
    const t = r.t, pl = openPl(r);
    const kvs = [['In', t.px_in], ['Stop', t.stop_px], ['Target', t.target_px]].filter(([, v]) => ok(v))
      .map(([k, v]) => `<div class="okv"><span class="lbl2">${k}</span><span class="num">${px(v)}</span></div>`).join('');
    return `<article class="ocard"><div class="oc-a"><span class="lbl2 warn">Open now</span>`
      + `<span class="oc-t">${KIND_NAME[r.strat]} ${esc(t.side || '')}, ${esc(t.size || '')}</span>`
      + `<span class="muted">${r.src === 'bot' ? 'Bot on NinjaTrader Sim' : 'Paper'}. In since ${esc(inSince(t.tin))} CT. ${esc(acctLabel(r.accts))}</span></div>`
      + (kvs ? `<div class="oc-kv">${kvs}</div>` : '')
      + `<div class="oc-r"><span class="lbl2">${r.src === 'bot' ? 'So far' : 'So far, each account'}</span><span class="oc-pl num ${cls(pl)}">${ok(pl) ? sgn(pl) : '–'}</span></div></article>`;
  }
  function tradeRow(r) {
    const t = r.t, how = /day limit/.test(t.how || '') ? 'day limit' : (t.how || '');
    const out = ok(t.px_out) ? px(t.px_out) : /^day (target|stop)$/.test(how) ? `at the ${how}` : '–';
    return `<div class="tr"><div class="c-t num"><span>${esc(ctw(t.tin))}</span><span class="muted">out ${esc(ct(t.tout))}</span></div>`
      + `<div class="c-tr">${r.src === 'bot' ? '<span class="pill bot">BOT</span>' : '<span class="pill">PAPER</span>'}`
      + `<span>${KIND_NAME[r.strat]} ${esc(t.side || '')}, <span class="num">${esc(t.size || '')}</span></span></div>`
      + `<div class="c-px num"><span>in ${px(t.px_in)}</span><span class="muted">out ${out}</span></div>`
      + `<div class="c-how">${esc(how)}</div><div class="c-res num ${cls(t.net)}">${ok(t.net) ? sgn(t.net) : '–'}</div>`
      + `<div class="c-acc">${esc(acctLabel(r.accts))}</div></div>`;
  }
  function renderTrades() {
    if (!daysDoc) {
      $('tr-sess').hidden = true;
      if (daysErr) renderTradesList();
      else $('trades').innerHTML = '<div class="empty">Loading the trades…</div>';
      return;
    }
    const rows = wholeTrades(), liveS = liveSet(), open = rows.filter(r => r.open), done = rows.filter(r => !r.open);
    const ss = [...new Set(done.map(r => r.s).concat(open.map(r => r.s)))].filter(isDate).sort().reverse();
    // one session at a time (owner 11/11/2026): the newest by default, the others one tap away
    if (!ss.includes(trSess)) trSess = ss[0] || null;
    const cs = curSess(), nNow = cs ? rows.filter(r => r.s === cs).length : 0;
    $('tr-count').textContent = nNow ? `${nNow} this session` : '';
    $('tr-sess').innerHTML = ss.map(s => {
      const n = rows.filter(r => r.s === s).length;
      return `<button type="button" data-s="${esc(s)}" aria-pressed="${s === trSess ? 'true' : 'false'}">${esc(short(s))}<span class="vc">${int(n)}</span></button>`;
    }).join('');
    $('tr-sess').hidden = ss.length < 2;
    let html = open.map(openCard).join('');
    const head = '<div class="tr th"><span class="lbl2">Time, CT</span><span class="lbl2">Trade</span><span class="lbl2">Price</span>'
      + '<span class="lbl2">Ended by</span><span class="lbl2 r">Result</span><span class="lbl2">Accounts</span></div>';
    for (const s of ss.filter(x => x === trSess)) {
      const list = done.filter(r => r.s === s);
      const span = `${dayOf(addD(s, -1), { weekday: 'short' })} 17:00 to ${dayOf(s, { weekday: 'short' })} 16:00 CT. ${liveS.has(s) ? 'Still open' : 'Closed'}.`;
      html += `<section class="tsec"><div class="ts-h"><h3>${esc(day(s))} session</h3><span class="muted">${esc(span)} ${list.length} trade${list.length === 1 ? '' : 's'}.</span></div>`
        + (list.length ? head + list.map(tradeRow).join('') : '<div class="muted">No closed trade yet.</div>') + '</section>';
    }
    html += '<p class="tnote">Each row is one whole trade, entry and exit together. A paper trade that ends at the day target or the day stop '
      + 'has no exit price in the feed, so the row says so. The result is for each account.</p>';
    $('trades').innerHTML = rows.length ? html : '<div class="empty">No trade yet.</div>';
  }
  $('tr-sess').addEventListener('click', e => {
    const b = e.target.closest('button[data-s]');
    if (!b || b.dataset.s === trSess) return;
    trSess = b.dataset.s;
    if (doc && !doc.withheld) renderTrades();
  });
  function renderTradesList() {  // the days document is not available: the feed's own entry / exit rows
    if (!doc.trades) {  // a v1 feed: its entry / exit events
      const ev = (doc.events || []).filter(e => e.ev === 'entry' || e.ev === 'exit').slice().reverse();
      $('trades').innerHTML = ev.length ? '<ul class="trl">' + ev.map(e => `<li><span class="t" title="${esc(ctd(e.t))} CT">${esc(ctw(e.t))}</span>`
        + `<span class="e ${e.ev}">${e.ev === 'entry' ? 'ENTRY' : 'EXIT'}</span><span class="x">${esc(e.text)}</span><span class="w">${esc(e.acct || '')}${e.src === 'bot' ? ' · bot' : ''}</span></li>`).join('') + '</ul>'
        : '<div class="empty">No trade yet.</div>';
      return;
    }
    const tr = doc.trades.slice().reverse();
    $('trades').innerHTML = tr.length ? '<ul class="trl">' + tr.map(r => {
      const what = r.ev === 'exit' ? `${pnl(r.net)}${r.how ? ' <span class="muted">' + esc(r.how) + '</span>' : ''}${ok(r.px) ? ' <span class="muted">· out</span> <b>' + px(r.px) + '</b>' : ''}`
        : (ok(r.px) ? '<span class="muted">in</span> <b>' + px(r.px) + '</b>' : '');
      const who = (r.accts || []).map(esc).join(' · ') + (r.src === 'bot' ? ' · bot on Sim' : '');
      return `<li><span class="t" title="${esc(ctd(r.t))} CT">${esc(ctw(r.t))}</span><span class="e ${r.ev === 'entry' ? 'entry' : 'exit'}">${r.ev === 'entry' ? 'ENTRY' : 'EXIT'}</span>`
        + `<span class="x">${sideChip(r.side, r.size)} ${what}</span><span class="w">${who}</span></li>`;
    }).join('') + '</ul>' : '<div class="empty">No trade yet.</div>';
  }

  // ---------------------------------------------------------------- the plan fleets (owner 15/11/2026, PAPER_FLEETS.md v2)
  // Every plan of the 14 Nov plan list (Nasdaq Scalper W4 wait1; gold funded 100% with buying one and wait1) plus the test
  // fleets, each a fresh paper fleet of 5 places from 0 accounts with the 16 Nov 2026 session, replayed on the VPS after the
  // close. The publisher's plans.json next to paper.json; fetched when this view opens, then every 60 s while it is open.
  var plansReady = false;
  let plDoc = null, plansErr = false, plansBusy = false, plansAt = 0, plOpen = null;
  const plFilt = { grp: '', strat: '', mkt: 'futures', size: '' };
  const plansUrl = () => feedUrl && /paper\.json(\?|$)/.test(feedUrl) ? feedUrl.replace(/paper\.json(?=\?|$)/, 'plans.json') : null;
  async function loadPlans() {
    if (plansBusy) return;
    plansBusy = true;
    try {
      if (!feedUrl) feedUrl = await readFeed();
      const u = plansUrl();
      if (!u) plansErr = true;
      else {
        const j = await getJson(u, FEED_OPTS);
        if (j && j.kind === 'plans' && j.paper === true && Array.isArray(j.fleets)) { plDoc = j; plansErr = false; } else plansErr = true;
      }
    } catch (e) { plansErr = true; } finally { plansBusy = false; plansAt = Date.now(); }
    renderPlans();
    if (doc && !doc.withheld) renderBots();  // 20/11: the overview's T1 card reads this document too
  }
  setInterval(() => { if (view !== 'trades' && view !== 'propfleet' && !document.hidden && Date.now() - plansAt > 60000) loadPlans(); }, 5000);
  const plMk = f => `${f.strategy} ${f.market} ${f.size}${f.kind === 'direct' ? ' · direct' : ''}`;
  const plDay = s => { const t = Date.parse(s + 'T12:00:00Z'); return isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '–'; };
  // owner 16/11/2026: the buying rules in plain words (the record's ids: wait1 / one / demo)
  const BUY = { wait1: ['1 a day, wait 1 day after a fail', 'At most one new evaluation a day, and none on the day after an evaluation failed'],
    one: ['1 a day', 'At most one new evaluation a day'], demo: ['as the demo', 'Every free place (of 5) is refilled the next day, as the demo fund does'],
    single: ['one at a time', 'A new evaluation only when none is open (bought the next trading day); funded accounts do not block; 5 places in all'] };
  const isTw = f => !!(f.twin || f.trend_twin);  // 18/11: S1 = THE TWIN (Scalper) and T1 = THE TREND TWIN sit together at the top
  const CAPS = { on: ['payout caps (burn and replace)', 'the firm’s payout caps: an account that reaches its payout limit is burned and a new one replaces it (no person-wide stop; owner 19/11)'], off: ['caps OFF', 'payout caps OFF: as the 15 Nov picks were found (no Tradeify / FundedNext caps)'] };
  const buyTxt = b => (BUY[b] || [b])[0], buyTip = b => (BUY[b] || [b, b])[1];
  function plKeep(f) {
    const g = plFilt.grp;
    return (!g || (g === 'pick' ? (f.pick || isTw(f)) : (f.extra || isTw(f)))) && (!plFilt.strat || f.strategy === plFilt.strat)
      && (!plFilt.mkt || f.market === plFilt.mkt) && (!plFilt.size || f.size === plFilt.size);
  }
  const whole = v => !ok(v) ? '–' : (v > 0.5 ? '+' : v < -0.5 ? '−' : '') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const k$ = v => !ok(v) ? '' : Math.abs(v) >= 999.5 ? (v < 0 ? '−' : '+') + (Math.abs(v) / 1000).toFixed(Math.abs(v) >= 9995 ? 0 : 1) + 'k' : (v > 0.5 ? '+' : v < -0.5 ? '−' : '') + Math.round(Math.abs(v));
  const dLong = s => { const t = Date.parse(s + 'T12:00:00Z'); return isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–'; };
  const addDay = (s, n) => new Date(Date.parse(s + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const wd = s => new Date(Date.parse(s + 'T12:00:00Z')).getUTCDay();  // 0 Sun .. 6 Sat
  const EVW = { PASS: 'passed', FAIL_EVAL: 'failed the evaluation', FAIL_FUNDED: 'failed funded', PAYOUT: 'payout', PAYOUT_LAST: 'last payout (closed)' };
  // the fleet's calendar: one square a weekday, the day's P&L of every account and what happened (bought, passed, failed, paid)
  function plCal(f) {
    const D = new Map((f.days || []).map(d => [d[0], d]));
    const ss = (plDoc.sessions || []).length ? plDoc.sessions : (f.days || []).map(d => d[0]);
    if (!ss.length) return '<div class="empty">No session yet.</div>';
    let d0 = ss[0]; while (wd(d0) !== 1) d0 = addDay(d0, -1);
    let d1 = ss[ss.length - 1]; while (wd(d1) !== 5) d1 = addDay(d1, 1);
    let html = '<div class="pcal"><div class="pcal-h">Mon</div><div class="pcal-h">Tue</div><div class="pcal-h">Wed</div><div class="pcal-h">Thu</div><div class="pcal-h">Fri</div>';
    for (let d = d0; d <= d1; d = addDay(d, 1)) {
      if (wd(d) === 0 || wd(d) === 6) continue;
      const x = D.get(d), lv = plDoc.live && f.live && (plDoc.live.provisional_sessions || []).includes(d);
      if (!x) { html += `<div class="pcal-d off"><span class="dn">${esc(plDay(d).replace(/^\w+ /, ''))}</span></div>`; continue; }
      const ch = (x[4] ? `<i class="cb" title="${int(x[4])} evaluation(s) bought">+${int(x[4])} bought</i>` : '') + (x[5] ? `<i class="cp" title="passed">✓ ${int(x[5])} passed</i>` : '')
        + (x[6] ? `<i class="cf" title="failed">✗ ${int(x[6])} failed</i>` : '') + (x[7] ? `<i class="cy" title="payouts">$ ${int(x[7])} paid ${usd(x[3])}</i>` : '');
      html += `<div class="pcal-d${lv ? ' lv' : ''}" title="${esc(dLong(d))}: P&amp;L ${esc(sgn(x[1]))}, fees ${esc(usd(x[2]))}, received ${esc(usd(x[3]))}${lv ? ' (live, provisional)' : ''}">`
        + `<span class="dn">${esc(plDay(d).replace(/^\w+ /, ''))}${lv ? ' · live' : ''}</span><b class="${cls(x[1])}">${whole(x[1])}</b>${ch}</div>`;
    }
    return html + '</div>';
  }
  // every account by day: E = evaluation day, F = funded day, ✓ passed, ✗ failed, $ paid; the number = that account's P&L that day
  function plAccGrid(f) {
    const A = f.accounts || [];
    const ss = (plDoc.sessions || []).length ? plDoc.sessions : (f.days || []).map(d => d[0]);
    if (!A.length || !ss.length) return '';
    const head = '<tr><th class="sticky">Account</th>' + ss.map(d => `<th title="${esc(dLong(d))}">${esc(plDay(d).replace(/ \w+$/, ''))}</th>`).join('') + '</tr>';
    const rows = A.map(a => {
      const [n, b, p, e, why, now, , , , pays, days] = a;
      const by = new Map((days || []).map(x => [x[0], x]));
      const paid = new Set((pays || []).map(q => q[0]));
      return `<tr><th class="sticky">#${int(n)}</th>` + ss.map(d => {
        const x = by.get(d);
        let c = '', t = '', s = '';
        if (x) {
          c = x[2] === 'F' ? 'fu' : 'ev';
          s = (x[3] === 'PASS' ? '✓' : x[3] === 'FAIL_EVAL' || x[3] === 'FAIL_FUNDED' ? '✗' : x[3] === 'PAYOUT' || x[3] === 'PAYOUT_LAST' || paid.has(d) ? '$' : '');
          t = `#${n} ${dLong(d)}: ${x[2] === 'F' ? 'funded' : 'evaluation'} day ${sgn(x[1])}, balance ${sgn(x[4])}${x[3] ? ' · ' + (EVW[x[3]] || x[3]) : ''}`;
          return `<td class="${c}${s === '✗' ? ' fx' : ''}${d === b ? ' b0' : ''}" title="${esc((d === b ? 'bought this day · ' : '') + t)}"><span class="${cls(x[1])}">${esc(k$(x[1]))}</span>${s ? `<em>${s}</em>` : ''}</td>`;
        }
        if (d === b) return `<td class="by" title="${esc(`#${n} bought ${dLong(d)}`)}">bought</td>`;
        if (e && d === e) return `<td class="fx" title="${esc(`#${n} ${why || 'ended'} ${dLong(d)}`)}"><em>✗</em></td>`;
        if (p && d === p) return `<td class="ev" title="${esc(`#${n} passed ${dLong(d)}`)}"><em>✓</em></td>`;
        const alive = d >= b && (!e || d < e);
        return `<td class="${alive ? 'idle' : ''}" title="${alive ? esc(`#${n} no trade ${dLong(d)}`) : ''}"></td>`;
      }).join('') + '</tr>';
    }).join('');
    return `<div class="pgrid-w"><table class="pgrid"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`
      + '<p class="pkey"><span class="b0k">|</span> bought that day · <span class="ev">E</span> evaluation day <span class="fu">F</span> funded day <em>✓</em> passed <em>✗</em> failed <em>$</em> payout · the number is that account\'s P&amp;L that day</p>';
  }
  function plDetail(f) {
    const A = f.accounts || [];
    const ac = A.map(a => {
      const [n, b, p, e, why, now, ed, fd, cost, pays] = a;
      const got = (pays || []).reduce((s, q) => s + (q[1] || 0), 0);
      const res = why ? `<span class="${/fail/.test(why) ? 'down' : 'muted'}">${esc(why)}</span>` : `<span class="up">open · ${esc(now || '')}</span>`;
      return `<tr><td class="c-id">#${int(n)}</td><td>${esc(dLong(b))}</td><td>${p ? esc(dLong(p)) : '<span class="muted">–</span>'}</td>`
        + `<td>${e ? esc(dLong(e)) : '<span class="muted">–</span>'}</td><td>${res}</td><td class="r">${int(ed)}</td><td class="r">${int(fd)}</td>`
        + `<td>${(pays || []).length ? (pays || []).map(q => `${esc(plDay(q[0]))} ${usd(q[1])}`).join('<br>') : '<span class="muted">–</span>'}</td>`
        + `<td class="r num">${(pays || []).length ? usd(got) : ''}</td><td class="r num">${usd(cost)}</td></tr>`;
    }).join('');
    const nF = A.filter(a => /fail/.test(a[4] || '')).length, nO = A.filter(a => !a[4]).length;
    return `<div class="pl-det"><p class="muted">Settings: <b>${esc(setTxt(f))}</b>.<br>Buying: <b>${esc(buyTxt(f.buying))}</b> (${esc(buyTip(f.buying))}).${f.price ? ` Price: ${esc(f.price)}.` : ''}`
      + `<br>${int(A.length)} accounts bought · ${int(f.passed)} passed · ${int(nF)} failed · ${int(nO)} still open.</p>`
      + `<h3>Calendar</h3>${plCal(f)}`
      + `<h3>Every account by day</h3>${plAccGrid(f) || '<div class="empty">No account bought yet.</div>'}`
      + `<h3>Accounts</h3>${ac ? '<div class="ptw"><table class="ptbl pacct"><thead><tr><th>#</th><th>Bought</th><th>Passed</th><th>Ended</th><th>How it ended</th>'
        + '<th class="r">Eval days</th><th class="r">Funded days</th><th>Payouts</th><th class="r">Paid</th><th class="r">Cost</th></tr></thead><tbody>' + ac + '</tbody></table></div>'
        : '<div class="empty">No account bought yet.</div>'}</div>`;
  }
  // owner 16/11/2026 (2): settings in plain words, one section per buying rule, futures and forex apart, money named clearly
  const usd0 = v => !ok(v) ? '–' : (v < 0 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const sgn0 = v => !ok(v) ? '–' : (v > 0.5 ? '+$' : v < -0.5 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const pct = x => Math.round(parseFloat(x) * 100) + '%';
  function setTxt(f) {  // the record's setting code -> words; a direct account has no evaluation whatever its code says
    const t = setTxt0(f);
    return f.kind === 'direct' && !/^Direct account/.test(t) ? 'Direct account (no evaluation) · ' + t.replace(/^[^·]*· /, '') : t;
  }
  function setTxt0(f) {  // the record's setting code -> words (the plan study's codes)
    const s = String(f.setting || '');
    let m;
    if (f.strategy === 'Trend') {  // 18/11: T1 = THE TREND TWIN, "2NQ|e20|F41x6"
      m = /^2NQ\|e(\d+)\|(\w+)x(\d+)$/.exec(s);
      if (m) return `Evaluation 2NQ: the first two trades of each trend, target 180 / stop 160 ticks, ${m[1]} micros · funded ${m[2]} × ${m[3]} micros, re-picked every 3 weeks`;
      return s;
    }
    if (f.strategy === 'Nasdaq') {
      m = /^e([\d.]+)\|m([\d.]+)(?:s([\d.]+)w(\d+)|w(\d+)s([\d.]+))$/.exec(s);
      if (m) {
        const e = +m[1], fm = +m[2], st = +(m[3] || m[6]), w = +(m[4] || m[5]);
        if (f.market === 'forex') return `Evaluation ${e === 1 ? 'full size' : Math.round(e * 100) + '% size'} · funded ${fm === 1 ? 'full size' : Math.round(fm * 100) + '% size'}, the day stops after ${w} winning trades or a ${st}-point loss`;
        return `${e ? `Evaluation ${e} micros` : 'Direct account (no evaluation)'} · funded ${fm} micros, the day stops after ${w} winning trades (+${usd0(w * 33.1 * fm * 0.98)}) or a ${st}-point loss (−${usd0(st * 2 * fm)})`;
      }
    } else {
      m = /^e(?:([\d.]+)m(\d+)|0)\|f([\d.]+)n(\d+)$/.exec(s);
      if (m) return `${m[1] ? `Evaluation risks ${pct(m[1])} of the room to the loss limit, up to ${m[2]} micros` : 'Direct account (no evaluation)'} · funded risks ${pct(m[3])} of the room, up to ${m[4]} micros`;
    }
    return s;
  }
  const trading = f => (f.days || []).reduce((a, d) => a + (d[1] || 0), 0);
  // owner 20/11/2026 (approved layout): three blocks, one a strategy; each lists its plans sorted by trading P&L, its twin at
  // the top; Trend: T1 first, then the TREND WAY B rows (forex + futures; caps ON first, caps OFF labelled as an assumption)
  const WAYB = 'TREND WAY B (forex + futures)';
  const BLOCKS = [['Nasdaq', 'Scalper', 'Nasdaq Scalper W4. Its twin S1 (Topstep 50K) is at the top.'],
    ['Gold', 'Gold', 'Gold TONL. Gold has no twin.'],
    ['Trend', 'Trend Trades', 'T1 = THE TREND TWIN (Topstep 50K) first, then Trend Way B (forex + futures).'],
    // owner 23/11/2026: the one-small-trade combos as the accounts use them (an evaluation strategy, then a funded one), each strategy alone, and others
    ['Combo', 'One small trade: combos', 'Evaluation strategy, then funded strategy, as the live accounts use them (Topstep: MGM 2nd, then gold capped; Tradeify Growth: Trend NQ 1st, then Bet 2nd), each strategy alone, and other pairings.']];
  const byMoney = (x, y) => (trading(y) - trading(x)) || ((y.net || 0) - (x.net || 0));  // owner 20/11: trading P&L, ties by cash result
  function wayBOrder(rows) {  // a plan's caps-ON line first and its caps-OFF line right after it; plans sorted by the first line's money
    const u = new Map();
    for (const f of rows) { const k = [f.plan, f.market, f.size, f.kind, f.buying].join('|'); if (!u.has(k)) u.set(k, []); u.get(k).push(f); }
    const units = [...u.values()].map(g => g.sort((x, y) => (x.caps === 'off') - (y.caps === 'off')));
    return units.sort((g, h) => byMoney(g[0], h[0])).flat();
  }
  function renderPlans() {
    const box = $('plans'), sub = $('pl-sub');
    if (!plDoc) { box.innerHTML = `<div class="empty">${plansErr ? 'The plan fleets are not in the feed yet. Retrying every minute.' : 'Loading the plan fleets…'}</div>`; return; }
    if (plDoc.withheld) { box.innerHTML = '<div class="empty">The VPS held the plan fleets back (its safety check found something that must not be public).</div>'; return; }
    const all = plDoc.fleets || [];
    const ns = (plDoc.sessions || []).length, lv = plDoc.live || null;
    const tm = s => String(s || '').slice(11, 16);
    sub.textContent = all.length ? (plDoc.through ? `${all.length} paper fleets · ${ns} session${ns === 1 ? '' : 's'} from ${plDay(plDoc.start)} through ${plDay(plDoc.through)}`
      : `${all.length} paper fleets · the after-close record starts with the 16 Nov session`)
      : 'every plan of the 14 Nov list, paper fleets from the 16 Nov session';
    for (const b of document.querySelectorAll('#pl-mkt button')) {
      const n = all.filter(f => f.market === b.dataset.v).length;
      b.querySelector('span').textContent = n ? String(n) : '';
      b.setAttribute('aria-pressed', b.dataset.v === plFilt.mkt ? 'true' : 'false');
    }
    if (!all.length) {
      box.innerHTML = `<div class="empty">No session yet. Every fleet starts from 0 accounts with the 16 Nov 2026 session; the first numbers come after its close (Mon 16 Nov, about 6:50 PM CT).</div>`;
      return;
    }
    const today = f => { if (!lv || !f.live) return null; const d = (f.days || []).find(x => x[0] === lv.session); return d ? d[1] : 0; };
    const fl = all.filter(plKeep);
    const head = '<thead><tr><th>Plan and its settings</th><th class="r" title="payouts received minus every fee paid: the real money so far">Cash result</th>'
      + '<th class="r" title="what the accounts made or lost trading (not cash until paid out)">Trading P&amp;L</th>'
      + (lv ? '<th class="r" title="the live session so far (provisional)">Today</th>' : '')
      + '<th class="r">Fees paid</th><th class="r">Payouts received</th><th class="r">Bought</th><th class="r">Passed</th><th class="r">Failed</th></tr></thead>';
    const ncol = lv ? 9 : 8;
    const row = f => {
      const flag = (f.twin ? '<span class="pfl tw">S1 · the twin</span>' : f.trend_twin ? '<span class="pfl tw">T1 · the trend twin</span>' : f.extra ? `<span class="pfl">${esc(f.extra)}</span>` : f.pick ? '<span class="pfl pk">pick</span>' : '')
        + (CAPS[f.caps] ? `<span class="pfl cap ${esc(f.caps)}" title="${esc(CAPS[f.caps][1])}">${esc(f.group === WAYB && f.caps === 'off' ? 'no payout cap (assumption)' : CAPS[f.caps][0])}</span>` : '')
        + (f.live ? '<span class="pfl lv" title="provisional: today&#39;s session so far">live</span>' : '');
      const open = plOpen === f.id, td = today(f), tp = trading(f);
      const what = `${f.strategy === 'Combo' ? (f.combo || 'One small trade') : f.strategy === 'Gold' ? 'Gold' : f.strategy === 'Trend' ? 'Trend Trades' : 'Scalper'} ${f.size}${f.kind === 'direct' ? ' · direct' : ''} · ${buyTxt(f.buying)}`;
      return `<tr class="prow${open ? ' on' : ''}" data-id="${esc(f.id)}" tabindex="0" aria-expanded="${open}"><td class="pl-n"><b>${esc(f.plan)}</b>${flag}`
        + `<br><span class="pl-w">${esc(what)}</span><br><span class="muted">${esc(setTxt(f))}</span></td>`
        + `<td class="r num ${cls(f.net)}"><b>${sgn0(f.net)}</b></td><td class="r num ${cls(tp)}">${sgn0(tp)}</td>`
        + (lv ? `<td class="r num ${cls(td)}">${td == null ? '' : sgn0(td)}</td>` : '')
        + `<td class="r num">${usd0(f.fees)}</td><td class="r num">${usd0(f.recv)}</td><td class="r">${int(f.bought)}</td><td class="r">${int(f.passed)}</td>`
        + `<td class="r">${int((f.failed_eval || 0) + (f.failed_funded || 0))}</td></tr>`
        + (open ? `<tr class="pdet"><td colspan="${ncol}">${plDetail(f)}</td></tr>` : '');
    };
    let html = '';
    for (const [key, name, what] of BLOCKS) {
      if (plFilt.strat && plFilt.strat !== key) continue;
      const rows = fl.filter(f => f.strategy === key);
      const tw = rows.filter(isTw), wb = rows.filter(f => !isTw(f) && f.group === WAYB), rest = rows.filter(f => !isTw(f) && f.group !== WAYB).sort(byMoney);
      const t1wait = key === 'Trend' && plDoc.t1 && !all.some(f => f.trend_twin) && plFilt.mkt === 'futures'
        ? `<tr class="grp"><td colspan="${ncol}">T1 · THE TREND TWIN (Topstep 50K, Trend Trades) · ${esc(plDoc.t1.status || 'not built yet')}</td></tr>` : '';
      let body = tw.map(row).join('') + t1wait + rest.map(row).join('');
      if (key === 'Trend') body += `<tr class="grp"><td colspan="${ncol}">Trend Way B (forex + futures)${wb.length ? `<span>${int(wb.length)}</span>` : ''}</td></tr>`
        + (wb.length ? wayBOrder(wb).map(row).join('') : `<tr><td colspan="${ncol}" class="muted">No Trend Way B fleet in the feed yet.</td></tr>`);
      if (!body) continue;
      const cash = rows.reduce((a, f) => a + (f.net || 0), 0), tp = rows.reduce((a, f) => a + trading(f), 0);
      html += `<section class="psec"><h3>${esc(name)} <small>${int(rows.length)} fleet${rows.length === 1 ? '' : 's'} · cash result <b class="${cls(cash)}">${sgn0(cash)}</b> · trading P&amp;L <b class="${cls(tp)}">${sgn0(tp)}</b></small></h3>`
        + `<p class="pkey">${esc(what)} Sorted by trading P&amp;L.</p><div class="ptw"><table class="ptbl">${head}<tbody>${body}</tbody></table></div></section>`;
    }
    const banner = lv ? `<div class="pl-live"><b>Live · ${esc(plDay(lv.session))} session so far</b> · as of ${esc(tm(lv.asof_ct))} CT, last bar ${esc(tm(lv.last_bar_ct))} CT <span class="muted">· ${esc(lv.note)}</span></div>` : '';
    const key = '<p class="pkey"><b>Cash result</b> = payouts received − fees paid: the real money so far. Until a payout comes it is just minus the fees, which is why it can look like the Fees column. '
      + '<b>Trading P&amp;L</b> = what the accounts made or lost on the charts; it only becomes cash through payouts. Tap a plan for its calendar and every account&#39;s dates.</p>';
    box.innerHTML = html ? `${banner}${key}${html}<p class="foot">Built ${esc(plDoc.built_ct || '')} CT. Paper only: each plan is replayed on the VPS; nothing here trades.</p>`
      : '<div class="empty">No fleet in this filter.</div>';
    plFit();
  }
  function plFit() {  // an opened plan's detail spans the visible part of its table box, not the whole (wider) table
    for (const w of $('plans').querySelectorAll('.ptw')) w.style.setProperty('--ptw-w', w.clientWidth + 'px');
  }
  $('pl-mkt').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    plFilt.mkt = b.dataset.v; plOpen = null;
    renderPlans();
  });
  window.addEventListener('resize', plFit);
  $('pl-filt').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'), s = b && b.closest('.seg[data-pf]');
    if (!s) return;
    plFilt[s.dataset.pf] = b.dataset.v;
    for (const x of s.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    renderPlans();
  });
  $('plans').addEventListener('click', e => {
    const r = e.target.closest('tr.prow');
    if (!r) return;
    plOpen = plOpen === r.dataset.id ? null : r.dataset.id;
    renderPlans();
  });
  $('plans').addEventListener('keydown', e => {
    const r = e.target.closest('tr.prow');
    if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); plOpen = plOpen === r.dataset.id ? null : r.dataset.id; renderPlans(); }
  });
  plansReady = true;

  // ---------------------------------------------------------------- Bot days (owner 23/11/2026)
  // "which bot actually makes money on a daily basis, and how diversified are they": each one-small-trade line's own day (one trade,
  // a plain account, the setting in force that day, picked from earlier days only) from data/botdays.json (built on SUMEET-PC from
  // 2 Feb), then the VPS's paper days: plans.json fleets with a line_key (group ONE-TRADE SINGLES) add the sessions after the history.
  var bdReady = false;
  let bdDoc = null, bdErr = false;
  const bdFilt = { set: 'live', span: '20' };
  async function loadBotDays() {
    try {
      if (!bdDoc) { const j = await getJson('data/botdays.json', { cache: 'no-cache' }); if (j && j.kind === 'botdays') bdDoc = j; else bdErr = true; }
    } catch (e) { bdErr = true; }
    if (!plDoc && plansReady) { try { await loadPlans(); } catch (e) { /* the history alone still shows */ } }
    renderBotDays();
  }
  function bdSeries() {  // {key: Map(day -> $)}: the history, then the VPS's later paper days
    const S = {}, cols = bdDoc.cols;
    for (const k of cols) S[k] = new Map();
    for (const r of bdDoc.days) cols.forEach((k, i) => { if (ok(r[i + 1])) S[k].set(r[0], r[i + 1]); });
    const live = plDoc && !plDoc.withheld ? (plDoc.fleets || []).filter(f => f.line_key && S[f.line_key]) : [];
    for (const f of live) for (const d of (f.days || [])) if (d[0] > bdDoc.to && ok(d[1]) && d[1] !== 0) S[f.line_key].set(d[0], d[1]);
    return { S, liveN: live.length };
  }
  function bdCorr(a, b) {
    const n = a.length; if (n < 5) return null;
    const ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
    let sab = 0, saa = 0, sbb = 0;
    for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
  }
  function renderBotDays() {
    const box = $('botdays');
    if (!bdDoc) { box.innerHTML = `<div class="empty">${bdErr ? 'The bot-days history is not on the site yet.' : 'Loading…'}</div>`; return; }
    const { S, liveN } = bdSeries();
    const lines0 = bdDoc.lines.filter(l => bdFilt.set === 'all' || l.role === 'live');
    const allDays = [...new Set(lines0.flatMap(l => [...S[l.key].keys()]))].sort();
    if (!allDays.length) { box.innerHTML = '<div class="empty">No day yet.</div>'; return; }
    const span = bdFilt.span === 'all' ? allDays : allDays.slice(-Number(bdFilt.span));
    // a line with no day in the span (e.g. Scalper W4 before the VPS paper line starts) is listed, not counted
    const lines = lines0.filter(l => span.some(d => ok(S[l.key].get(d)))), waiting = lines0.filter(l => !lines.includes(l));
    const keys = lines.map(l => l.key);
    const lab = k => (bdDoc.lines.find(l => l.key === k) || {}).label || k;
    $('bd-sub').textContent = `${allDays.length} sessions, ${plDay(allDays[0])} to ${plDay(allDays[allDays.length - 1])}`
      + (liveN ? ` · ${liveN} VPS paper line${liveN === 1 ? '' : 's'} add the days after ${plDay(bdDoc.to)}` : ' · the history so far; the VPS paper lines add the new days');
    // each line over the span
    const sumRows = lines.map(l => {
      const v = span.map(d => S[l.key].get(d)).filter(ok);
      const won = v.filter(x => x > 0).length, lost = v.filter(x => x < 0).length, tot = v.reduce((a, x) => a + x, 0);
      return `<tr><td class="pl-n"><b>${esc(l.key)}</b> <span class="muted">${esc(l.label)}</span>${l.role === 'live' ? '<span class="pfl lv">live set</span>' : ''}</td><td class="r">${int(v.length)}</td><td class="r up">${int(won)}</td><td class="r down">${int(lost)}</td>`
        + `<td class="r num ${cls(tot)}"><b>${sgn0(tot)}</b></td><td class="r num ${cls(tot)}">${v.length ? sgn0(tot / v.length) : '–'}</td><td class="r num">${v.length ? sgn0(Math.min(...v)) : '–'}</td></tr>`;
    }).join('');
    const sumT = `<div class="ptw"><table class="ptbl"><thead><tr><th>Line</th><th class="r">Days</th><th class="r">Won</th><th class="r">Lost</th><th class="r">Total</th><th class="r">Per day</th><th class="r">Worst day</th></tr></thead><tbody>${sumRows}</tbody></table></div>`;
    // day by day, newest first
    const maxAbs = Math.max(1, ...span.flatMap(d => keys.map(k => Math.abs(S[k].get(d) || 0))));
    const cell = v => {
      if (!ok(v)) return '<td class="bd-c none"></td>';
      const a = Math.min(.85, .12 + .73 * Math.abs(v) / maxAbs);
      return `<td class="bd-c" style="background:rgba(var(--${v >= 0 ? 'up' : 'down'}-rgb),${a.toFixed(2)})" title="${esc(sgn0(v))}"><span>${esc(k$(v))}</span></td>`;
    };
    const head = '<tr><th class="sticky">Day</th>' + keys.map(k => `<th class="bd-h" title="${esc(lab(k))}">${esc(k)}</th>`).join('') + '<th class="r">All</th></tr>';
    const body = span.slice().reverse().map(d => {
      const vs = keys.map(k => S[k].get(d)), t = vs.filter(ok).reduce((a, x) => a + x, 0);
      const allLost = vs.every(v => ok(v) && v < 0);
      return `<tr${allLost ? ' class="bd-all"' : ''}><th class="sticky">${esc(plDay(d))}</th>${vs.map(cell).join('')}<td class="r num ${cls(t)}">${esc(k$(t))}</td></tr>`;
    }).join('');
    const grid = `<div class="pgrid-w"><table class="pgrid bd-g"><thead>${head}</thead><tbody>${body}</tbody></table></div>`
      + `<p class="pkey">${keys.map(k => `<b>${esc(k)}</b> ${esc(lab(k))}`).join(' · ')}. Green made money that day, red lost; a red mark on the day = every line lost.</p>`;
    // how diversified: every pair over the span
    const pr = [];
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i], b = keys[j], cd = span.filter(d => ok(S[a].get(d)) && ok(S[b].get(d)));
      const x = cd.map(d => S[a].get(d)), y = cd.map(d => S[b].get(d));
      pr.push({ a, b, n: cd.length, c: bdCorr(x, y), bl: cd.filter(d => S[a].get(d) < 0 && S[b].get(d) < 0).length,
        bw: cd.filter(d => S[a].get(d) > 0 && S[b].get(d) > 0).length, la: x.filter(v => v < 0).length, lb: y.filter(v => v < 0).length });
    }
    pr.sort((p, q) => (p.c == null) - (q.c == null) || (p.c || 0) - (q.c || 0));
    const pairT = pr.length ? `<div class="ptw"><table class="ptbl"><thead><tr><th>Pair</th><th class="r" title="−1 opposite, 0 unrelated, +1 move together">Move together (−1 … +1)</th><th class="r">Both lost</th><th class="r">Both won</th><th class="r">Days</th></tr></thead><tbody>`
      + pr.map(p => `<tr><td><b>${esc(p.a)}</b> × <b>${esc(p.b)}</b></td><td class="r num">${p.c == null ? '–' : (p.c >= 0 ? '+' : '−') + Math.abs(p.c).toFixed(2)}</td>`
        + `<td class="r">${int(p.bl)} <span class="muted">of ${int(p.la)} / ${int(p.lb)}</span></td><td class="r">${int(p.bw)}</td><td class="r">${int(p.n)}</td></tr>`).join('') + '</tbody></table></div>' : '';
    const allLost = span.filter(d => keys.every(k => ok(S[k].get(d)) && S[k].get(d) < 0)).length;
    const anyLost = span.filter(d => keys.some(k => ok(S[k].get(d)) && S[k].get(d) < 0)).length;
    const best = {};
    for (const d of span) { let bk = null, bv = -Infinity; for (const k of keys) { const v = S[k].get(d); if (ok(v) && v > bv) { bv = v; bk = k; } } if (bk) best[bk] = (best[bk] || 0) + 1; }
    const div = `<p class="pkey"><b>${int(allLost)}</b> of ${int(span.length)} days every line lost · <b>${int(anyLost)}</b> days at least one lost · the best line each day: `
      + keys.map(k => `${esc(k)} ${int(best[k] || 0)}`).join(', ') + '.</p>';
    const wait = waiting.length ? `<p class="pkey">Waiting for the VPS paper line: ${waiting.map(l => `<b>${esc(l.key)}</b> ${esc(l.label)}`).join(' · ')}.</p>` : '';
    box.innerHTML = `<p class="pkey">${esc(bdDoc.note)} The evaluation lines trade the passing size, so their days are bigger than the funded lines' days.</p>${wait}`
      + `<section class="psec"><h3>Each line <small>over the days shown</small></h3>${sumT}</section>`
      + `<section class="psec"><h3>Day by day <small>newest first</small></h3>${grid}</section>`
      + `<section class="psec"><h3>How diversified <small>every pair over the days shown; near 0 = they do not move together</small></h3>${div}${pairT}</section>`
      + `<p class="foot">History built ${esc(bdDoc.built)} on SUMEET-PC (paper research, unseen days). Paper only; nothing here trades.</p>`;
  }
  $('bd-filt').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'), s = b && b.closest('.seg[data-bf]');
    if (!s) return;
    bdFilt[s.dataset.bf] = b.dataset.v;
    for (const x of s.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    renderBotDays();
  });
  bdReady = true;

  function start() { setBar(); paint(); poll(); if (view !== 'trades' && view !== 'propfleet') loadPlans(); if (view === 'botdays') loadBotDays(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
