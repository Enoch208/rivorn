# Reproduce the demo

Every number in the README comes from one of the commands below. Requires Node 24 and pnpm 10.

## 1. Install and fetch the Phoenix programs

```bash
pnpm install
```

```bash
pnpm programs:fetch
```

The second command reads the four Phoenix programs from Solana mainnet over public RPC (read-only) into `.phoenix-programs/`. Every later step checks them against the sha256 pins in `fixtures/phoenix-programs.json`.

## 2. Plan the recovery lab

```bash
pnpm lab:plan
```

Expected: status `FEASIBLE`; risk-off before -$1,293.59, ETH squeeze before $785.40; actions sell 40000 SOL lots (400 SOL) and sell 600 BTC lots (0.06 BTC); Rivorn reduced $26,471.30; pro-rata trim 3000 bps reduced $43,302.00; full close $144,340.00; snapshot `0b2da4204211dc16984baf3083430c4396697158e5a8399a358d8535dfb6801b`.

```bash
pnpm lab:plan SOL
```

Expected: `FEASIBLE`, sell 8160 BTC lots and buy 1600 ETH lots ($40,697.20 cut); pro-rata infeasible.

```bash
pnpm lab:plan SOL BTC
```

Expected: `NO_FEASIBLE_PLAN_FOUND` with `NO_FEASIBLE_PLAN_IN_SEARCHED_GRID` and `CLOSING_EVERY_UNLOCKED_POSITION_STILL_FAILS`.

## 3. Execute on the Phoenix binaries and write a receipt

```bash
pnpm lab:run --out=receipts/my-receipt.json
```

Expected: execution `COMPLETED`; SOL avg 5911 ticks and fee 8275984 atoms, BTC avg 47059 ticks and fee 988239 atoms, each equal to the expected value; observed risk-off $2,209.58 and ETH squeeze $2,007.96, both meeting the policy.

```bash
pnpm lab:run --market=TOP_OF_BOOK_PULLED --out=receipts/adverse-receipt.json
```

Expected: execution `PARTIAL` with `ORDER_2_BTC_REJECTED_OrderIocMinimumNotMet`; observed risk-off $1,951.96 and ETH squeeze $1,945.51, both below the buffer.

## 4. Verify a receipt

```bash
pnpm receipt:verify receipts/demo-receipt.json
```

Expected: 13 `PASS` lines and `VERIFIED: 13/13`. Edit any number in a copy of the receipt and run it again to see which checks fail.

## 5. Sweep policies and time the pipeline

```bash
pnpm lab:sweep
```

Plans 36 policies and writes `benchmarks/policy-sweep.json`.

```bash
pnpm benchmark --runs=10
```

Times exchange build, planning, execution and replay and writes `benchmarks/timings.json`. Timings depend on the machine.

## 6. Run the app and the browser tests

```bash
pnpm dev
```

Open http://localhost:5230 and follow the judge path in the README.

```bash
pnpm e2e
```

Runs the three Playwright tests against the local app, starting it if needed. The first run may need `pnpm exec playwright install chromium`.

```bash
RIVORN_E2E_URL=https://rivorn.vercel.app pnpm e2e
```

Runs the same tests against the deployment.

## 7. Full gate

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```
