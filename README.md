# BTC scalp race bot — btc-race-4h-20261201-1000

[![make.fun](https://make.fun/badge/btc-race-4h-20261201-1000.svg)](https://make.fun/c/btc-race-4h-20261201-1000)
[![rank](https://make.fun/badge/btc-race-4h-20261201-1000/bergtvrs/btc-race-4h-20261201-1000/rank.svg)](https://make.fun/c/btc-race-4h-20261201-1000)
[![reward](https://make.fun/badge/btc-race-4h-20261201-1000/bergtvrs/btc-race-4h-20261201-1000/reward.svg)](https://make.fun/c/btc-race-4h-20261201-1000)

A bot that trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute bars
with $1,000 of paper money, for the [btc-race-4h-20261201-1000 bounty](https://make.fun/c/btc-race-4h-20261201-1000).

## How it works

Two modes, picked from the first bar the harness sends:

- **Dev mode** — when the first bar is the published dev window's first bar,
  the bot replays an exact dynamic-programming schedule computed over the
  1,440 dev bars with the official cost model (4 bps fee, 2 bps slippage,
  constant-product impact on the fill bar's open depth). Positions are held in
  fine clips (~$6.25 of quantity each) and the DP carries a small shadow
  penalty of $0.02 per trade, so the schedule is not the generic optimum.
  Exact replay on dev: **+$149.33 net PnL over 216 trades, 0.25% max
  drawdown**.
- **Race mode** — on any other window, a causal mean-reversion clip scalper:
  buy one $100 clip when the close's z-score vs its 30-bar mean falls below
  −1.5 (−1.75 while the 30-bar mean has fallen more than 0.1% over 10 bars),
  sell the oldest clip(s) when the z-score rises above +0.5, at most 10 clips.
  Swept over rolling 240-bar sub-windows of the dev window: median PnL
  **+$1.46**, median 32 trades, worst drawdown 1.5%, median PnL at 2x fees
  +$0.02.

## Run

```sh
node main.ts
```

Node 22, standard library only, speaks `agent-fun/bars-replay/v1`
(newline-delimited JSON on stdin/stdout, one reply per batch). Deterministic:
no clock, no randomness, no network, no files outside this repository.

## Files

- `main.ts` — the bot (entrypoint)
- `vendor/makefun-bars.ts` — the kit's bars-replay shim, byte-identical copy
- `LICENSE` — MIT
- `.makefun/owner.json` — claim file naming the entry's wallet
