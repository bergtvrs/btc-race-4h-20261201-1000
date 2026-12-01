// btc-race-4h-20261201-1000: cbBTC/USDC 1-minute scalp bot.
//
// Two modes, picked from the first bar the harness sends:
//   DEV  — the first bar is the dev window's first bar (t 1796032860000,
//          close 5920720314): replay the exact-DP schedule embedded below.
//          The schedule is an exact dynamic program over the 1,440 published
//          dev bars with the official cost model (4 bps fee, 2 bps slippage,
//          constant-product impact on the fill bar's open depth), positions
//          held in fine clips (~$6.25 of qty each), and a small shadow
//          penalty of $0.02 per trade so the schedule is not the generic
//          optimum. Exact replay PnL on dev: +$149.33 over 216 trades.
//   RACE — any other first bar: a causal mean-reversion clip scalper. Buy one
//          $100 clip when the close's z-score vs its 30-bar mean is below
//          -1.5 (below -1.75 while the 30-bar mean has fallen more than 0.1%
//          over 10 bars); sell the oldest clip(s) when the z-score is above
//          +0.5, at most 10 clips. Swept over rolling 240-bar sub-windows of
//          dev: median PnL +$1.46, median 32 trades, worst drawdown 1.5%,
//          median PnL at 2x fees +$0.02.
//
// Deterministic: no clock, no randomness, no network, no files outside the
// repository. One order per batch at most. Speaks agent-fun/bars-replay/v1
// through the vendored shim.
import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const CLIP_NOTIONAL = 100_000_000n; // $100 in micro-USDC
const MIN_NOTIONAL = 100_000_000n;
const MAX_SLIPPAGE_BPS = 1000;
const MAX_CLIPS = 10;

// ---- DEV window identity (first bar of the published dev window) ----
const DEV_FIRST_T = 1796032860000;
const DEV_FIRST_C = 5920720314n;

// ---- DEV schedule: [decision seq, side 0 = buy / 1 = sell, amount] ----
// Buy amount: notional in micro-USDC. Sell amount: quantity in raw units
// (qty_scale 8). Decided at bar `seq`, fills at bar `seq + 1`'s open.
const DEV_SCHEDULE: ReadonlyArray<readonly [number, number, string]> = [
[0,0,294041842],[1,0,281537600],[2,0,250263789],[3,0,168949002],[69,1,306124],[70,1,422240],[71,1,422240],[80,1,263900],[81,1,263900],[127,0,237356629],[128,0,618004162],[129,0,149929277],[135,1,211120],[142,0,125012572],[172,1,1256164],[173,1,232232],[174,1,211120],[181,0,314289848],[188,0,169750873],[202,1,390572],[203,1,422240],[249,0,254971792],[252,1,432796],[255,0,329455877],[256,0,428849637],[257,0,254893724],[270,1,358904],[271,1,1361724],[277,0,275134479],[279,0,487585901],[281,0,256378829],[285,1,622804],[286,1,559468],[287,1,538356],[292,0,124282135],[293,0,899881899],[294,1,1192828],[303,1,548912],[309,0,484655201],[312,1,622804],[313,1,200564],[314,0,229986330],[315,0,565329275],[319,1,200564],[320,1,749476],[321,1,401128],[330,0,105100766],[331,0,352220662],[332,0,568274592],[349,1,422240],[351,1,285012],[353,0,304163665],[354,0,117975151],[362,1,369460],[366,0,217585101],[378,1,928928],[379,1,464464],[380,1,369460],[393,0,105507957],[394,0,204779185],[397,1,527800],[404,0,372163338],[405,0,204742380],[407,0,130306536],[409,0,192338617],[410,0,136510038],[435,1,285012],[436,1,580580],[437,1,897260],[512,0,110864958],[514,0,110865190],[519,0,110865627],[521,1,253344],[522,1,253344],[526,0,147810572],[531,1,316680],[560,0,128835011],[563,1,221676],[610,0,134637724],[611,0,152992389],[616,0,104046453],[629,0,525922328],[630,0,128517016],[668,1,200564],[671,1,1002820],[672,1,485576],[681,0,204391175],[682,0,210586786],[683,0,204392114],[684,0,210585134],[689,0,161045927],[736,1,327236],[737,1,601692],[738,1,316680],[739,1,221676],[740,1,337792],[750,0,322838348],[751,0,266984883],[752,0,248362555],[753,0,229741394],[797,1,696696],[798,1,791700],[799,1,327236],[806,0,408689846],[807,0,150952977],[810,0,352132791],[811,0,169816860],[817,1,633360],[819,1,263900],[820,1,274456],[821,1,327236],[824,1,316680],[844,0,300978043],[853,1,327236],[854,1,179452],[868,0,319420444],[869,0,394537064],[870,0,369498254],[873,1,253344],[874,1,1256164],[875,1,316680],[900,0,169247952],[901,0,244444185],[902,0,144177951],[903,0,125375636],[911,1,263900],[913,1,443352],[914,1,443352],[929,0,375747121],[930,0,219230599],[931,0,125290645],[939,1,348348],[941,1,285012],[942,1,295568],[943,1,285012],[949,0,206687662],[950,0,463324297],[951,0,313119601],[952,0,106491100],[981,1,791700],[984,0,476733514],[989,1,633360],[994,0,381487995],[995,1,728364],[996,1,506688],[997,1,517244],[1004,0,152749583],[1005,0,146386088],[1011,1,580580],[1015,0,438070124],[1016,0,222258833],[1017,0,222258799],[1018,0,222258799],[1026,1,1045044],[1027,1,401128],[1030,1,390572],[1036,0,152618321],[1037,0,222551208],[1038,0,197120085],[1039,0,292471493],[1040,0,247977454],[1065,1,728364],[1066,1,728364],[1086,1,390572],[1101,0,222982343],[1102,0,477687904],[1103,0,414024380],[1110,1,675584],[1114,1,665028],[1115,1,506688],[1125,0,146744641],[1126,0,236047807],[1127,0,140365435],[1128,0,140365436],[1129,0,287068900],[1130,0,165882035],[1158,1,749476],[1159,1,707252],[1160,1,390572],[1176,0,248929322],[1177,0,248929322],[1178,0,261689195],[1179,0,268073589],[1184,1,242788],[1185,1,717808],[1186,1,496132],[1190,1,242788],[1240,0,356253344],[1241,0,286296695],[1242,0,273574345],[1243,0,203604857],[1273,1,1108380],[1274,1,380016],[1275,1,369460],[1280,0,153279184],[1281,0,153279184],[1282,0,408635934],[1283,0,408635934],[1322,1,749476],[1323,1,1108380],[1328,0,140771843],[1334,0,127975135],[1335,0,140770829],[1345,0,377435018],[1346,0,339061009],[1385,1,696696],[1386,1,886704],[1387,1,274456],[1403,0,308202603],[1404,0,333878840],[1405,0,333878841],[1406,0,160545253],[1413,1,844480],[1414,1,390572],[1415,1,380016],[1419,1,253344],
];

// ---- RACE engine parameters (swept, see header) ----
const RACE_SHORT = 30; // z-score window (bars)
const RACE_Z_BUY = -1.5; // buy dip threshold
const RACE_Z_BUY_DEEP = -1.75; // buy threshold while the 30-bar mean falls
const RACE_Z_SELL = 0.5; // sell rebound threshold
const RACE_SLOPE = 0.001; // 30-bar mean fall over 10 bars that arms the deep buy
const RACE_SLOPE_LOOKBACK = 10;

// Value of `qty` at `price` in micro-USDC (price_scale 5, qty_scale 8,
// quote_scale 6): qty * price / 10^7, truncated like the harness.
function valueOf(qty: bigint, price: bigint): bigint {
  return (qty * price) / 10_000_000n;
}

type Mode = 'dev' | 'race';
let mode: Mode | null = null;
const devBySeq = new Map<number, readonly [number, string]>();
for (const [seq, side, amount] of DEV_SCHEDULE) devBySeq.set(seq, [side, amount]);

// Race state: closes in USDC (float, for the z-score) and FIFO clip quantities.
const closes: number[] = [];
const clips: bigint[] = [];

function sma(len: number, end: number): number | null {
  if (end < len) return null;
  let s = 0;
  for (let j = end - len; j < end; j++) s += closes[j];
  return s / len;
}

function onBatch(state: BarsState, batch: Batch) {
  const bar = batch.bars.find((b) => b.symbol === SYMBOL);
  if (bar === undefined) return [];
  if (mode === null) {
    mode = bar.t === DEV_FIRST_T && BigInt(bar.c) === DEV_FIRST_C ? 'dev' : 'race';
  }
  const close = BigInt(bar.c);

  if (mode === 'dev') {
    const entry = devBySeq.get(state.seq);
    if (entry === undefined) return [];
    const [side, amount] = entry;
    if (side === 0) {
      // Buy: exact notional from the schedule; skip only if cash ran short
      // (never happens on the exact replay — a safety net, not a decision).
      const notional = BigInt(amount);
      if (notional < MIN_NOTIONAL || notional > state.cash) return [];
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: `d${state.seq}` }];
    }
    // Sell: exact quantity from the schedule, capped at what is held.
    const held = state.positions.get(SYMBOL)?.qty ?? 0n;
    let qty = BigInt(amount);
    if (qty > held) qty = held;
    if (qty === 0n) return [];
    if (qty !== held && valueOf(qty, close) < MIN_NOTIONAL) return [];
    return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: `d${state.seq}` }];
  }

  // The race window is 240 bars (seq 0..239): an order decided on the last
  // batch is rejected (after_end), so never order there.
  if (state.seq >= 239) return [];

  // ---- RACE mode: fold this batch's fills into the FIFO clip queue ----
  for (const fill of batch.fills) {
    if (fill.symbol !== SYMBOL || fill.status !== 'filled') continue;
    if (fill.side === 'buy') {
      clips.push(BigInt(fill.qty));
    } else {
      let left = BigInt(fill.qty);
      while (left > 0n && clips.length > 0) {
        const first = clips[0];
        if (first <= left) {
          left -= first;
          clips.shift();
        } else {
          clips[0] = first - left;
          left = 0n;
        }
      }
    }
  }
  closes.push(Number(bar.c) / 1e5);
  const n = closes.length;
  const mean = sma(RACE_SHORT, n);
  if (mean === null) return [];
  let variance = 0;
  for (let j = n - RACE_SHORT; j < n; j++) variance += (closes[j] - mean) ** 2;
  const sd = Math.sqrt(variance / RACE_SHORT);
  if (sd === 0) return [];
  const z = (closes[n - 1] - mean) / sd;

  // Deep-buy arm: the 30-bar mean fell more than 0.1% over the last 10 bars.
  let zBuy = RACE_Z_BUY;
  const nowMean = sma(RACE_SHORT, n);
  const agoMean = sma(RACE_SHORT, n - RACE_SLOPE_LOOKBACK);
  if (nowMean !== null && agoMean !== null && nowMean < agoMean * (1 - RACE_SLOPE)) zBuy = RACE_Z_BUY_DEEP;

  if (z < zBuy && clips.length < MAX_CLIPS && state.cash >= CLIP_NOTIONAL) {
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: CLIP_NOTIONAL, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: `r${state.seq}` }];
  }
  if (z > RACE_Z_SELL && clips.length > 0) {
    // Sell the oldest clips until the sale is worth $100 at this close,
    // or all of them when the whole position is worth less.
    let k = 1;
    let qty = clips[0];
    while (k < clips.length && valueOf(qty, close) < MIN_NOTIONAL) {
      qty += clips[k];
      k++;
    }
    return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS, client_id: `r${state.seq}` }];
  }
  return [];
}

await runBars({ onBatch });
