[![Indra Quant Signal Board](brand/banner.png)](https://shyameet.github.io/nasdaq-signal-board/)

# Indra Quant Signal Board

Live Nasdaq-100 trend signals from Hyperliquid's 24/7 stock perps, beside the real CME futures, plus the India and
Commodities replays.

**Open it: https://shyameet.github.io/nasdaq-signal-board/**

Each series gets a gate, checked every second on the bars still forming:

| Gate | Condition |
|---|---|
| LONG | 5m, 9m and 11m MACD all above 0, and the 3m EMA 21 above the EMA 47 |
| SHORT | all three below 0, and the EMA 21 below the EMA 47 |
| NO TRADE | anything else |

The **Nasdaq** tab runs the gate on the stocks you pick: the ten largest Nasdaq-100 stocks that trade on Hyperliquid by default, plus AVGO, TSM and INTC to add, any 1 to 13 of them. Each picked stock gets its own gate on its own candles, and the page's gate is LONG only when every picked stock is LONG, SHORT only when every one is SHORT, NO TRADE otherwise. The chart is the picked stocks combined with equal weights (1000 = the 10/05/2026 close; each minute 1000 x the average of the stocks' moves since then). Its candles: each minute's close as above, open = the previous close, volume = the stocks' dollar volume; coloured by the Trend waves (green where every 5m/7m/9m/11m/15m MACD switched on is above 0, red where every one is below), with the composite's 3m EMA 21/47, and the Entry (2m/3m) and Trend (5m/7m/9m/11m/15m) MACD panes.

It shows that composite beside the Nasdaq-100 perp `xyz:XYZ100` (`replay.html`) or beside the CME MNQ future (`mnq.html`), picked in the tab's XYZ100 / MNQ switch. The **India** tab shows the option signals of the Nifty and Bank Nifty setups (each market's trend from its 1h, 5m, 7m, 9m and 11m waves and the 5m EMA stack, the groups agreeing as the shading, the 1m and 2m MACD entries with their exits, and the ATM option of the trend's side in a floating window) on Dhan's saved 1-minute candles and the live stream, and the **Commodities** tab the Crude (MCL with CRUDEOILM) and Nat Gas (NG with NATGASMINI) setups.

On every US chart a new day starts at the CME open, 17:00 Chicago: 03:30 IST, or 04:30 IST while Chicago is on winter time (first Sunday of November to the second Sunday of March).

Everything runs in your browser. Closed days come from the VPS's daily archives in `data/`, today from Hyperliquid's public API and its live candle stream. There is no account; drawings and settings stay in your browser. The live prices of MNQ, India and Commodities come from the VPS's stream (`live.js`), which asks once for the board's shared password when one is set there and remembers it in your browser (the key button beside the live dot changes or forgets it); the saved days need no password.

For information only, not investment advice. An independent project, not affiliated with Nasdaq, Inc., CME Group,
Hyperliquid or TradingView.

| File | What it is |
|---|---|
| `index.html` | opens the Nasdaq tab (the Stocks tab was removed on 27/10/2026) |
| `replay.html` | Nasdaq tab, XYZ100 section: one CME trading day at a time (from the CME open), your stocks' composite beside XYZ100, the gate, the 2m/3m entry signals with per-trend / gap / one-trend-per-day boxes; reads `data/1m/` and Hyperliquid's last ~3.5 days |
| `mnq.html` | Nasdaq tab, MNQ section: the composite beside CME MNQ (`data/futures/1m/`), both with the gate, tinted where the two gates disagree |
| `convergence.html` | Nasdaq tab, Convergence section (owner 2/12/2026): MNQ and the chip composite split screen, each with the 5m EMA 8/21/47 stack and the 1m/5m/7m/9m MACDs (12, 26) read live, the convergence shading (CONFIRMED / DEVELOPING / COFFEE, Globex 18:00-09:29 ET only), RDX PBR under MNQ, tonight's board; MNQ from `data/futures/1m/` + the VPS stream, the board's perps from Hyperliquid; a reference, no orders |
| `convergence.js` | its engine: a port of the lab's `Backtest/mnq_pull/convergence.py` (rdx-quant-lab), checked equal on saved nights |
| `data/convergence/` | `board.json` (tonight's ten perps, written each evening at 17:15 ET by the lab's `review_daily.py`), `boards/<date>.json` (each review, written once), `log.json` (the swaps), `state.json` |
| `india-replay.html` | the India tab: one Indian trading day at a time from `data/india/1m/`, today live; the Nifty setup (NIFTY 50, GIFT NIFTY and a stock of Nifty's top 5) and the Bank Nifty setup (NIFTY BANK and a stock of its top 5): each market's trend, the shading where its group agrees (Nifty: NIFTY 50, GIFT NIFTY and the top 5 stocks; Bank Nifty: NIFTY BANK and its top 5; a stock: the stock and its index), the 1m and 2m MACD entries and their exits, candles aligned to each session's open as on TradingView |
| `options.js` | the India tab's option window (the rolling ATM call or put of the trend's side, and "Our trade" while an entry is open) and its 15-second candles (the 30-second MACD the 1m entries exit on), from `data/india/options/`, `data/india/15s/` and the VPS's stream |
| `commodities.html` | the Commodities tab: MCL / NG (CME, NinjaTrader on the VPS) in step 1 with CRUDEOILM / NATGASMINI (MCX, Dhan) in steps 2 and 3, from `data/futures/1m/` |
| `engine.js` | the signal calculation |
| `cme.js` | the CME trading day: where a US chart's day starts, whichever clock Chicago is on |
| `macd.js` | the Trend and Entry MACD panes, their on/off switches and shading, and the day separators (every page) |
| `draw.js` | the drawing tools (vertical and horizontal lines, measure), shared by a page's charts |
| `daypick.js` | the calendar that picks a day |
| `rolls.js` | the futures' contract switches (Commodities, MNQ): older candles moved by the gap so the chart runs on smoothly, a mark at each switch, and a warning on the switch day and the trading day before it |
| `labels.js` | the Labels switch (a short explanation on each control) |
| `pattern2.html`, `pattern2.js` | the **Pattern 2** tab (owner 23/12/2026): MNQ MES MGC M2K MYM NG HO ZL SIL at a glance - which waves agree, what is missing, the price a 3-minute candle must close at - with alarm sounds, flashing tiles, and every trade by day and week. The rule runs in the watcher (`Backtest/pattern2_board` in the lab repo), which writes `state.json` and `trades.json` to this repo's own branch `p2-live` (one commit, replaced each time) when a market changes stage; the page lays the live prices of `live.js` over them (HO and ZL are not on that stream) |
| `live.js` | today's live candles of MNQ, MCL, NG, the India markets and the MCX minis from the VPS's stream, the live dot every page shows, and the password box for live prices |
| `basket.json` | the stocks on offer (the default 10 and the extra 3) and their reference prices |
| `data/1m/` | Hyperliquid 1-minute candles of the board's markets, one file per UTC day, from the VPS's daily archive (from 18 Oct 2026, that day only from its evening) |
| `data/india/1m/` | Dhan 1-minute candles of NIFTY, BANKNIFTY, GIFTNIFTY and the eight stocks, one file per Indian trading day, from 15 Oct 2026 |
| `data/india/options/` | 1-minute candles of the nearest NIFTY and BANKNIFTY option series near the money (from the VPS hub's own bars), and the stocks' (from the VPS's stream's records), one file per root and Indian trading day, from 15 Oct 2026 (the stocks from 11 Nov 2026) |
| `data/india/15s/` | the 15-second closes of the India markets (the VPS's stream's records), one file per Indian trading day, from 11 Nov 2026 |
| `data/futures/1m/` | 1-minute candles of MNQ, MCL and NG (NinjaTrader's front month) and CRUDEOILM, NATGASMINI (Dhan, the near month, moving to the next on its expiry day), one file per UTC day, from 15 Oct 2026, with the contract behind each stretch; `rolls.json`: each contract switch, the price gap between the two contracts, and the next switch |
| `data/live.json` | the address of the VPS's live stream of these markets (`live.js` reads it; the VPS rewrites it when its tunnel restarts) |
| `divergence.html` | the old Divergence page's address, which now opens the Nasdaq tab's MNQ section |
| `lightweight-charts.js` | TradingView Lightweight Charts™ 4.2.3 |
| `brand/` | the official Indra Quant lockup, emblem and icons (copied as is from the brand kit, `rdx-quant-lab/branding/`), the app manifest and the link-preview pictures |
| `wkeshadow.html`, `wkeshadow.js` | **WKE Shadow**: over a weekend, XYZ100 live, the real MNQ where it stopped, and a shadow MNQ (that price moved by XYZ100's % since); `?m=MGC` the same for gold. Past weekends: `data/wkeshadow-MNQ.json`, `data/wkeshadow-MGC.json` |
| `chipsx.html`, `chipsx.js` | **ChipsX**: the rule of `rdxwave-starts.js` (the first sudden move after six chips cross every open line of the day) as trades on MNQ; worked out in the browser, no watcher |
| `crudex.html`, `crudex-rule.js` | **CrudeX**: the same page (`chipsx.js`, `window.X_PAGE`) with the rule read on crude (MCL) and 1 HO traded; `crudex-rule.js` takes the place of `window.RdxStarts` |
| `rdxcrude.html` | **RDX Crude - HO**: crude (futures, or the Hyperliquid perp) beside heating oil futures, every RDX indicator, CrudeX marks |
| `rdxcrudeperp.html` | **RDX Crude Perp**: crude and heating oil, half each, blended (left) and as two lines (right); HO futures carried on by the HO perp while they are shut |
| `rdxperp.html` | **RDX Perp**: XYZ100, Top 5 and Chips, a third each, blended into one 1-minute chart (left) and as three lines, % since 18:00 New York (right); engine `rdxwave.js` + `rdxwave-hl.js` |
| `rdxchips.html`, `rdxwave-hl.js` | **RDX Chips - T5**: the RDX page's 1-minute chart twice, on Hyperliquid composites, equal weight, live in the browser. Left = the Groups page's Leaders (the list renews with `data/convergence/groups.json`), right = NVDA, AAPL, MSFT, AMZN, GOOGL |
| `propfleet.js`, `propfleet.css` | the Paper page's **Prop maths fleets** view (`paper.html#propfleet`, owner 1/12/2026): every 25K and 50K plan x market as a PAPER line (the evaluation with MGM 1st on Nasdaq, then the funded line: prop maths on Nasdaq, S&P 500, Dow, crude oil, silver, or the live gold rule), walk-forward from the 1 Dec 2026 session with the settings frozen on 1 Dec; answer cards, a size and a market switch, one table of plans x markets, a side panel for a line (its money, every session, every account, its own 2025-26 history beside the forward, the month's entry window). The record is what the fleet engine's `run()` writes (`propfleet\engine\chain.py`); its format is described at the top of `propfleet.js` |
| `data/propfleet/` | `fleets.json`: the prop maths fleets record, as the fleet engine (`chain.py`) writes it after each session's close (the view says "No numbers yet" until it exists; a record that starts before the 1 Dec 2026 freeze shows under a PAST REPLAY band, never as walk-forward); `fleets_sample.json`: made-up days for building and checking the view, opened with `paper.html?pf=sample#propfleet` under a SAMPLE DATA band |
| `404.html` | the page for addresses that don't exist |

Charts: [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/),
Copyright (c) 2025 TradingView, Inc., Apache License 2.0.
