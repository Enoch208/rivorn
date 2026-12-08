# Limitations

What Rivorn does not do, and where its numbers come from.

## Execution

- Orders execute on Phoenix program binaries in LiteSVM (local): the Eternal, Ember, Hawkeye and Flight programs dumped from Solana mainnet, run in an in-process VM with fixture actors and test collateral. Nothing is sent to Solana mainnet or devnet.
- Live accounts are read-only. Rivorn reads the account, plans against it and compiles the plan's reduce-only orders only to run them through Solana mainnet `simulateTransaction` with signature verification off. Nothing is signed or broadcast, and no endpoint accepts a private key.
- A mainnet simulation shows that the Phoenix program would accept each order against the state at the simulated slot. It is not an execution: each order is simulated on its own, and the book and account can change before any real order lands.
- Each reduction is one reduce-only `PlaceMarketOrder` with a price limit from the slippage policy and a minimum fill equal to the full size. Rivorn does not rest limit orders, split orders over time or route across venues.
- Orders are sent one at a time. If the program rejects one, the rest are not sent and the run ends `PARTIAL` with the reason. Rivorn does not retry or re-plan automatically.

## The recovery lab

- Market parameters (fees, leverage tiers, risk factors, lot and tick sizes, marks) and the top 24 order book levels per side for SOL, BTC and ETH were captured from the public Phoenix API on 8 December 2026 at 01:13:56 UTC and committed in `fixtures/phoenix-mainnet-markets.json`. The lab replays that moment; it does not follow the live market.
- The fixture exchange removes the default spline liquidity, opens the lab positions at mark against a maker actor, and mirrors the captured book with post-only orders from that same maker. Real books have many makers, hidden size and queue priority that this does not reproduce.
- The adverse-move option cancels the maker's levels inside the last order's price limit before sending. It is one deterministic stress of execution, not a model of how books move.

## Risk model

- Margin, surplus and risk tiers come from the Rise SDK margin calculator (0.14.1). Rivorn adds no margin formula of its own. If Phoenix changes its margin rules, results follow the SDK version pinned here.
- Scenarios are deterministic mark-price moves applied by the SDK. They are sensitivity analyses, not forecasts. There is no volatility, correlation or funding model, and no claim about how likely a move is.
- Projected fills walk the captured book and round the price against the trader, then add the market's taker fee. Observed fills in the receipt can differ slightly; the demo receipt shows observed surplus $1.67 above the projection in each scenario.
- A plan that meets the selected scenarios says nothing about scenarios that were not selected.

## Solver

- The search covers each unlocked position at 5% steps (21 levels) and refines at 1% just below the winning levels. The result is the minimum gross exposure cut within that grid, not over every possible order size.
- `NO_FEASIBLE_PLAN_FOUND` means no plan in the searched grid met the policy. A finer grid, different locks or a smaller buffer may still find one.
- The search stops at 20,000 candidates or 5 seconds and records why it stopped. The plan says whether the grid was searched exhaustively.
- Pro-rata is searched at 1% steps with the same evaluator. When pro-rata finds no feasible trim, the comparison is labelled as such and no saving is claimed.
- Up to 4 scenarios and 16 locked symbols per request.

## Live accounts

- Only the cross-margin subaccount at index 0 is read. Isolated subaccounts are not planned.
- Planning uses the account snapshot, the market configs, latest mark prices and the top 24 book levels read at inspection time. Data older than 120 seconds is refused as `STALE_DATA`, and a plan expires 120 seconds after it is created.
- The live stress preset is the smallest adverse move, in 1% steps up to 90%, that puts the account below maintenance margin. Every held market moves against the position by the same percentage; correlated or uneven moves need the stress editor.
- The live planner supports at most three positions; larger accounts are reported as unsupported.
- Trader-specific taker fee overrides from the account are applied. Positions in markets the SDK cannot price are reported as unsupported.

## Reproducibility

- The Phoenix binaries are not stored in this repository. `pnpm programs:fetch` dumps them from mainnet, and the sandbox refuses to start unless each matches the sha256 pinned in `fixtures/phoenix-programs.json`. If Phoenix upgrades a program after the pinned slot, a fresh dump will not match, and the lab and receipt replay stop with a pin mismatch instead of running different code.
- Receipts are integrity-checked by canonical hashes and by replay. They are not signed with a key.
- Timings in the README come from one machine (Apple M5, Node 24.14.1) and one pass against the deployment.
