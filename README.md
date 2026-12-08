# Rivorn

[![Live app](https://img.shields.io/badge/live-rivorn.vercel.app-0c0c0b?style=flat-square)](https://rivorn.vercel.app) [![Track](https://img.shields.io/badge/track-Perpetuals-85eda5?style=flat-square)](#for-judges) [![Venue](https://img.shields.io/badge/venue-Phoenix%20perpetuals-4fd1c5?style=flat-square)](#why-it-belongs-on-solana) [![Mainnet](https://img.shields.io/badge/mainnet-read--only-f2c94c?style=flat-square)](#honest-limits) [![Tests](https://img.shields.io/badge/tests-89%20unit%20%2B%204%20e2e-959089?style=flat-square)](#tests)

**What is the smallest reduce-only cut that brings this Phoenix account through the stress I choose?** Rivorn finds it, compares it with pro-rata trimming, closing the largest position first and doing nothing under identical assumptions, and checks the exact orders against the live Phoenix program before anything is signed.

[![Rivorn demo cover: on a live Phoenix mainnet account, Rivorn meets the buffer with a $2,934.16 cut against $146,725.63 for closing the position. Download the narrated demo.](docs/media/rivorn-cover.jpg)](docs/media/rivorn-demo.mp4?raw=true)

**[Download the narrated demo · MP4 · 2 min 16 sec](docs/media/rivorn-demo.mp4?raw=true)** · **[Try the app](https://rivorn.vercel.app)** · **[Try a live account](https://rivorn.vercel.app/inspect?example=1)** · **[Open the recovery lab](https://rivorn.vercel.app/lab)**

Built for the Solana Perpetuals and Prediction Markets hackathon, Solana Foundation main track, Perpetuals category. Everything in this repository was built during the hackathon, December 2026.

[For judges](#for-judges) · [How it works](#how-it-works) · [Recorded result](#the-recorded-result) · [Real mainnet account](#on-a-real-mainnet-account) · [Judge path](#judge-path-about-three-minutes) · [Architecture](#architecture) · [Decision logic](#decision-logic) · [Verify](#how-to-verify) · [Tests](#tests) · [Honest limits](#honest-limits)

Risk understood. Exposure controlled.

A trader running a cross-margin book on Phoenix perpetuals sees one stress scenario push the account below maintenance margin. Trimming every position by the same percentage also cuts the hedges. Closing the largest position first can overshoot the buffer. Rivorn takes the trader's stress buffer, price shocks and position locks, searches reduce-only plans with the Phoenix margin calculator, and compares its smallest cut in the searched grid with both manual approaches and with holding the account unchanged. It runs the approved orders against the real Phoenix program binaries, reconciles the fills and writes a receipt anyone can replay.

**Try it yourself.** Open the recovery lab, generate the plan, then lock SOL and press Recompute. Rivorn moves the cut to BTC and ETH, and pro-rata finds no feasible trim at any 1% step. [Open the recovery lab](https://rivorn.vercel.app/lab)

## For judges

| Question | Answer |
| --- | --- |
| Category | Perpetuals: margin and risk engines, liquidations. |
| Who uses it, and for what | A trader with a cross-margin book on Phoenix perpetuals who sees one price move push the account below maintenance margin and has to decide what to cut, and how little, before it happens. Today the choices are trimming every position by the same percentage, which also cuts the hedges, or closing the largest position, which overshoots. |
| What works end to end | On any Phoenix mainnet account: read the account, find the adverse move that breaks it, plan the smallest reduce-only cut, compare it four ways, then run the exact orders through an unsigned Solana mainnet simulation that the live Phoenix program accepts. In the recovery lab: execute the orders on Phoenix's program binaries in LiteSVM, reconcile the fills and verify a replayable receipt (13 checks). Both paths are live at https://rivorn.vercel.app. |
| Why it belongs on Solana | Phoenix keeps positions, margin and the order book on-chain. Rivorn plans from real account state, uses Phoenix's own margin calculator, compiles native reduce-only `PlaceMarketOrder` instructions, simulates them against the live program, and replays execution on the same deployed program binaries. |
| Evidence | Recorded lab run, same constraint: Rivorn cuts $26,471.30, pro-rata $43,302.00, closing the largest first $59,120.00. Across 36 policies, closing the largest first meets 32 and Rivorn cuts less in all 32. 89 unit and integration tests; 4 browser tests pass against production. The numbers below come from runs, and the limits are written down. |
| What is new | All of it. Rivorn was started and built during this hackathon. |

## How it works

```mermaid
flowchart LR
    A["Phoenix account<br/>mainnet or recovery lab"] --> B["Find the break<br/>smallest adverse move<br/>below maintenance"]
    B --> C["Set the policy<br/>buffer, shocks, locks"]
    C --> D["Search reduce-only plans<br/>Phoenix margin calculator"]
    D --> E["Compare four ways<br/>Rivorn, pro-rata,<br/>close largest, do nothing"]
    E --> F{"Approve<br/>exact orders"}
    F -->|live account| G["Unsigned mainnet<br/>simulateTransaction<br/>Phoenix verdict + post-state"]
    F -->|recovery lab| H["Execute on Phoenix<br/>program binaries in LiteSVM"]
    H --> I["Reconcile fills<br/>from program events"]
    I --> J["Receipt<br/>server replay, 13 checks"]
```

### Why it belongs on Solana

Phoenix keeps positions, margin and the order book on-chain. Rivorn plans from real account state, scores every candidate with Phoenix's own margin calculator, compiles native reduce-only `PlaceMarketOrder` instructions, simulates them against the live program, and replays execution on the same deployed program binaries. An off-chain venue offers none of these hooks.

## The recorded result

Recovery lab account: $10,000 USDC collateral, long 1,000 SOL, long 1.2 BTC, short 20 ETH ($144,340.00 gross at the captured marks). Two scenarios: risk-off (SOL -12%, BTC -8%, ETH -9%) and ETH squeeze (ETH +15%, SOL -3%, BTC -1%). Policy: keep at least $2,000 of maintenance surplus in every scenario, slippage limit 1%, modeled cost cap $500.

Before any change, risk-off leaves -$1,293.59 of maintenance surplus (below maintenance margin) and ETH squeeze leaves $785.40 (below cancel-order margin).

| Strategy | Reduce-only orders | Exposure cut at mark | Exposure kept | Modeled cost | Worst stressed surplus | Meets $2,000 buffer |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Rivorn | Sell 400 SOL and 0.06 BTC | **$26,471.30** | $117,868.70 | $11.60 | $2,006.29 | Yes |
| Pro-rata trim | Reduce each position by 30% | $43,302.00 | $101,038.00 | $19.55 | $2,057.58 | Yes |
| Close largest first | Sell all 1,000 SOL | $59,120.00 | $85,220.00 | $32.42 | $3,671.51 | Yes |
| Do nothing | None | $0.00 | $144,340.00 | $0.00 | -$1,293.59 | No |

Rivorn keeps $32,648.70 more exposure than closing SOL first. It cuts $16,830.70 less than pro-rata (38.86% less). For scale, closing all three positions cuts $144,340.00 at a modeled cost of $81.75 and leaves $9,858.16 of worst stressed surplus. `pnpm lab:plan` and `pnpm lab:sweep` reproduce these figures from snapshot `0b2da420…6801b`.

Lock SOL and recompute: Rivorn sells 0.816 BTC and buys back 1.6 ETH ($40,697.20 cut) and meets both scenarios. Pro-rata, trimming only BTC and ETH, finds no feasible trim at any 1% step: it cuts the ETH short, the position that gains in risk-off, at the same rate as BTC. Lock SOL and BTC: no feasible plan found in the searched grid, and the app says so.

### One example is not a claim, so here are 36

`pnpm lab:sweep` plans 36 policies against the same snapshot: buffer from $0 to $4,000 in $500 steps, with no lock or with one position locked.

| Outcome | Policies |
| --- | ---: |
| Both strategies feasible, Rivorn cuts less | 30 |
| Both feasible, equal cut ($0 buffer, ETH locked) | 1 |
| Only Rivorn finds a plan (SOL locked, $2,000 to $3,000) | 3 |
| No feasible plan in the searched grid for either | 2 |

Median reduction saved against pro-rata where both are feasible: 38.81% (range 0% to 60.76%). Closing largest first meets 32 of the 36 policies. Rivorn cuts less exposure in each of those 32. Full table: `benchmarks/policy-sweep.json`.

## On a real mainnet account

**Try a live account** on the entry page opens a real Phoenix account (or paste any authority). Rivorn reads it from Phoenix mainnet, finds the smallest adverse move that puts it below maintenance margin (1% steps, longs down and shorts up, Phoenix margin calculator), and presets the stress there. The plan then runs the same four-way comparison, and its reduce-only orders are compiled with the same builder as the lab and run through Solana mainnet `simulateTransaction`: unsigned, one order per transaction, never broadcast.

Recorded on 8 December 2026 at 12:38 UTC, account `EfMw…SKne`, snapshot slot 478994618, short 2,586.87 SOL. A 21% SOL rise keeps it above maintenance margin; 22% does not. With a $0 buffer at that move:

| Strategy | Exposure cut | Modeled cost | Worst stressed surplus | Meets buffer |
| --- | ---: | ---: | ---: | --- |
| Rivorn: buy back 77.60 SOL | **$4,680.83** | $4.58 | $148.84 | Yes |
| Pro-rata (one position, same order) | $4,680.83 | $4.58 | $148.84 | Yes |
| Close largest first: close the SOL short | $156,040.00 | $196.34 | $36,940.17 | Yes |
| Do nothing | $0.00 | $0.00 | -$990.54 | No |

Mainnet simulation of Rivorn's order at slot 478994632: the Phoenix program accepted it, 115,308 compute units, and the decoded trader account shows the short going from 2,586.87 to 2,509.27 SOL. `pnpm live:simulate <authority>` reproduces this for any supported account; live accounts trade, so the numbers move with them.

The narrated demo filmed the same account at 14:55 UTC, snapshot slot 479033040: short 2,476.80 SOL, below maintenance margin at a 25% SOL rise. Rivorn cut $2,934.16 against $146,725.63 for closing the position, doing nothing left -$481.75, and the Phoenix program accepted the order in mainnet simulation at slot 479033223 (short 2,476.80 to 2,427.27 SOL).

## Judge path (about three minutes)

1. Open https://rivorn.vercel.app and choose **Open recovery lab**. The portfolio loads from a LiteSVM instance running Phoenix's deployed mainnet programs.
2. **Set stress scenarios**, then **Generate recovery plan**. Read the headline: same constraint, $16,830.70 less exposure cut than pro-rata. The chart shows each scenario before and projected, with its margin tier in words.
3. Lock **SOL** and press **Recompute**. Rivorn moves the cut to BTC and ETH; pro-rata reports no feasible trim. Lock **BTC** as well: no feasible plan found in the searched grid. Release both locks and recompute.
4. **Review order set**: the exact `PlaceMarketOrder` instructions, decoded packets (reduce-only flag, price limit, minimum fill), account checks and a plan expiry timer. Tick the approval box and **Approve order set**.
5. **Execute** shows each order's fills from Phoenix events, position before and after, and the observed scenario surplus beside the projection. Pick **Top of book pulled (adverse move)** on a fresh plan to see the program refuse the second order and the run end `PARTIAL`.
6. **Receipt**: download the JSON, then **Verify receipt (server replay)**. The server rebuilds the sandbox from pinned inputs, re-plans, re-executes and passes 13 checks.

7. Back on the entry page, choose **Try a live account** (or paste a Phoenix authority). It opens the first verified example account that currently holds positions, shows the move that breaks it, and presets the stress there. Generate the plan, review and approve it, then **Simulate on Solana mainnet**: each order shows the Phoenix program's verdict, slot, compute units and the position before and after. Nothing is signed or sent.

## Architecture

```mermaid
flowchart TB
    subgraph Browser
      UI["Next.js workstation<br/>landing, lab, live account"]
    end
    subgraph Server["apps/web API routes · Node runtime"]
      API["inspect · plan · approve · execute<br/>simulate · receipt verify"]
    end
    subgraph Packages
      RC["risk-core<br/>solver, baselines,<br/>breaking point, plan schema"]
      PA["phoenix-adapter<br/>Rise SDK evaluator, account reader,<br/>order builder, mainnet simulation"]
      SB["sandbox<br/>LiteSVM fixture exchange,<br/>execution, reconciliation, replay"]
      RE["receipts<br/>schemas, canonical hashing"]
      SH["shared<br/>bigint money, canonical JSON"]
    end
    subgraph Solana
      PX["Phoenix perps API<br/>markets, trader state"]
      RPC["Solana mainnet RPC<br/>getLatestBlockhash, simulateTransaction"]
      SVM["LiteSVM<br/>Phoenix mainnet program binaries"]
    end
    UI -->|zod-validated JSON| API
    API --> RC & PA & SB
    RC --> PA
    SB --> RE
    RC & PA & SB & RE --> SH
    PA --> PX & RPC
    SB --> SVM
```

```
apps/web                 Next.js 16 workstation and API routes (Node runtime)
packages/risk-core       Pure solver, manual comparisons, full-close baseline and plan schema.
packages/phoenix-adapter Rise SDK margin evaluator, market capture, live account reader, order builder, instruction inspection, mainnet order simulation
packages/sandbox         Fixture exchange on Phoenix program binaries in LiteSVM, execution, reconciliation, receipt replay
packages/receipts        Execution and receipt schemas, canonical hashing, integrity checks
packages/shared          bigint money, canonical JSON, formatting
```

Every boundary is a zod schema. Money is `bigint` in native units (USDC atoms, base lots, price ticks) end to end; the engine never uses floats. The browser never sees a key: approval is a plan id and a checkbox, and execution runs server-side in a LiteSVM instance built for that request.

## Decision logic

### Live account: from read to mainnet simulation

```mermaid
sequenceDiagram
    actor T as Trader
    participant W as Rivorn web
    participant P as Phoenix API
    participant R as Solana mainnet RPC
    T->>W: Try a live account / paste authority
    W->>P: trader state, markets, order books
    P-->>W: positions, collateral, marks
    W->>W: breaking point in 1% steps (Phoenix margin math)
    T->>W: Generate recovery plan
    W->>W: search reduce-only grid, compare four ways
    T->>W: Approve exact order set
    W->>R: simulateTransaction (unsigned, sigVerify off, one order per tx)
    R-->>W: program logs, compute units, post-state account
    W->>W: decode trader account with Rise decodeTrader
    W-->>T: Accepted or refused, position before and after
```

### Search, step by step

```mermaid
flowchart TD
    S["Snapshot, shocks, buffer, locks"] --> G["Grid: 21 levels per unlocked position<br/>0% to 100% in 5% steps"]
    G --> O["Order candidates by gross cut,<br/>then cost, order count, symbols"]
    O --> E["Evaluate next candidate<br/>with the Rise margin calculator"]
    E --> Q{"Every scenario ≥ buffer,<br/>tier above liquidation,<br/>slippage and cost within limits?"}
    Q -->|no| E
    Q -->|yes| R["Refine at 1% in the 5% band<br/>below each winning level"]
    R --> W["Plan: smallest cut found in the grid,<br/>with candidates evaluated and stop reason"]
```


- **Evaluator.** Each candidate is scored with the Rise SDK margin calculator (`simulateMarginScenarios`): reductions as `fillPosition` actions at the book-walk price rounded against the trader plus the market's taker fee, shocks as `moveMarkPrice`. Surplus is effective collateral minus maintenance margin, both from the SDK.
- **Constraint.** A plan qualifies when every selected scenario keeps surplus at or above the buffer, the SDK risk tier stays above the liquidation tiers, every fill stays inside the slippage limit on the captured book, and modeled cost stays under the cap. Orders are reduce-only and never flip a position.
- **Search.** Every unlocked position gets 21 levels (0% to 100% in 5% steps). Candidates are ordered by gross exposure cut, then cost, order count and symbols, and evaluated in that order. The first feasible candidate is the minimum of the grid. A 1% refinement pass just below each winning level keeps the grid winner unless it finds a feasible candidate that ranks ahead of it. The plan records how many candidates were in the grid, how many were evaluated and why the search stopped.
- **Baselines.** Doing nothing uses the before-state surplus and margin tier in each scenario. Pro-rata trims unlocked positions in equal 1% steps. Close largest first takes whole unlocked positions in descending order of absolute notional at mark, with ties broken by symbol. It stops at the first set that meets the policy. If it runs out of positions or hits a limit, its row shows the last permitted set of closes and the reason it stopped. All four strategies use the same snapshot, shocks, order book, fees and policy.
- **Statuses.** `NO_ACTION`, `FEASIBLE`, `NO_FEASIBLE_PLAN_FOUND`, `UNSUPPORTED`, `STALE_DATA`. An infeasible baseline is labelled as infeasible, never counted as a win.

## Execution evidence

`receipts/demo-receipt.json` (`rcpt_27831687c998f89d`) records the lab plan executed on Phoenix program binaries in LiteSVM (local):

| Order | Outcome | Filled | Average price (expected) | Taker fee (expected) | Position |
| --- | --- | ---: | ---: | ---: | --- |
| Sell SOL, reduce-only, limit $58.53 | Filled, 3 fills | 400 SOL | $59.11 ($59.11) | $8.275984 ($8.275984) | 1,000 to 600 SOL |
| Sell BTC, reduce-only, limit $46,585 | Filled, 1 fill | 0.06 BTC | $47,059 ($47,059) | $0.988239 ($0.988239) | 1.2 to 1.14 BTC |

| Scenario | Projected surplus | Observed surplus | Meets $2,000 buffer |
| --- | ---: | ---: | --- |
| Risk-off | $2,207.91 | $2,209.58 | Yes |
| ETH squeeze | $2,006.29 | $2,007.96 | Yes |

Fills are decoded from `OrderFilled`, `SplineFilled` and `TradeSummary` events; observed surplus is computed from the account state read back after the last order. With the top of book pulled before sending, the SOL order fills, the program rejects the BTC order with `OrderIocMinimumNotMet`, nothing further is sent, and both scenarios end below the buffer ($1,951.96 and $1,945.51). The receipt records `PARTIAL` and the reason.

Before any order is sent, the server rebuilds the exchange and refuses to continue if the pre-state hash differs from the plan's snapshot, the plan expired, an action fails validation, or re-planning with the same inputs does not reproduce the plan. Tampered and expired plans are covered by tests.

## How to verify

```bash
pnpm receipt:verify receipts/demo-receipt.json
```

Thirteen checks: schema, receipt hash, plan hash, execution hash, policy hash, scenario hash, plan and snapshot references, market capture hash, lab account hash, program binary sha256 pins, rebuilt pre-state, re-planned plan id and actions, and re-executed fills, post-state and scenario results. Recorded output: `VERIFIED: 13/13 checks in 697 ms`. The same replay runs from the Receipt screen.

## Benchmark

`pnpm benchmark`, 10 runs, Apple M5, Node 24.14.1. Each run must complete and replay cleanly or the script fails. Recorded in `benchmarks/timings.json`.

| Step | Median | Max |
| --- | ---: | ---: |
| Build fixture exchange (4 programs, 3 markets, top 24 book levels per side) | 220.9 ms | 279.4 ms |
| Plan, no locks (9,260 candidates in grid, 382 evaluated, 35 refined) | 23.6 ms | 37.2 ms |
| Plan, SOL locked (440 in grid, 216 evaluated) | 13.5 ms | 15.7 ms |
| Plan, SOL and BTC locked (20 in grid, all evaluated, none feasible) | 3.8 ms | 4.3 ms |
| Execute: rebuild, send, reconcile | 335.9 ms | 348.1 ms |
| Receipt replay, 13 checks | 587.3 ms | 638.3 ms |

One measured pass of the API flow against the deployed app (Vercel, Node runtime), network included: lab load 4.0 s, plan 0.7 s, execution 3.1 s, replay 4.9 s.

## Tests

- `pnpm test`: 89 tests in 14 files. Unit: manual baselines (13: zero cut, margin tiers, whole-position order, ties, locks, rejected closes), breaking point (5), mainnet order simulation requests and results (9), simulation view and approval helpers (9), solver statuses (10), solver structure (6), teaching example (7, a labelled simplified evaluator, never shown as a Phoenix result), validation (4), order-book walk and slippage bounds (5), canonical hashing and bigint money (6), landing evidence helpers (5: policy-sweep summary and glyph seeding). Integration on the Phoenix binaries: fixture exchange (5) and execution (5: completed fills, program refusal, tampered and malformed plans refused unsent, expired plan, receipt replay and forged execution hash).
- `pnpm e2e`: 4 Playwright tests in Chromium. The entry page's recorded result matches the live solver's headline; the judge path above end to end, including the downloaded receipt's hash; the adverse move ending `PARTIAL`; and SOL plus BTC locked ending `NO_FEASIBLE_PLAN_FOUND` with review blocked. `RIVORN_E2E_URL=https://rivorn.vercel.app pnpm e2e` runs them against the deployment (4/4 passed).
- Gate before every commit: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.

## Honest limits

Execution is local: Phoenix program binaries in LiteSVM with fixture actors and test collateral. Live accounts are read-only: their orders are simulated on mainnet, unsigned, never executed. Scenarios are deterministic sensitivity analyses, not forecasts. The solver's answer is the minimum of a 5% grid with 1% refinement, not of every possible order size. The lab's order book is a captured snapshot mirrored by one maker. Details in [docs/limitations.md](docs/limitations.md).

## Setup

Requires Node 24 and pnpm 10.

```bash
pnpm install
```

```bash
pnpm programs:fetch
```

```bash
pnpm dev
```

`programs:fetch` reads the four Phoenix programs from Solana mainnet (read-only RPC) into `.phoenix-programs/`. The sandbox refuses to start unless each binary matches the sha256 pinned in `fixtures/phoenix-programs.json`. The app runs on http://localhost:5230. Command-line equivalents of the demo are in [docs/reproduce-demo.md](docs/reproduce-demo.md).

## Credits

- Phoenix perpetuals by Ellipsis Labs: the deployed Eternal, Ember, Hawkeye and Flight programs (dumped from mainnet, not redistributed), market parameters and order books captured from the public Phoenix API on 8 December 2026 (`fixtures/phoenix-mainnet-markets.json`), and the Rise SDK `@ellipsis-labs/rise` 0.14.1 (MIT) for margin math, instruction builders, event decoders and the LiteSVM test harness.
- LiteSVM 1.4.1, `@solana/kit`, Next.js, React, Tailwind CSS, zod, lucide-react, Vitest and Playwright.
