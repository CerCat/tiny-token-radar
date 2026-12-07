[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/CerCat/tiny-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/CerCat/tiny-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Radar

A token launch radar for the [make.fun bounty](https://make.fun/bounty/token-radar-01)
"Build the best token launch radar". It reads a sealed DefiLlama snapshot
(758 protocols, 40 on the watchlist), ranks every pre-token protocol by the
expected value of a launch — the value its TVL would carry at the market's
own multiple for its category, times how often that kind of protocol
launches — and hands in a static dashboard with a farm plan for each one.

## The board

- **198 ranked protocols**: the 40 on the watchlist, plus 158 early finds
  that qualify under the watchlist's own rules below the $50M TVL floor.
  Live-token protocols (24) are set aside on their own tab, priced by the
  market, never by the model.
- **Expected value** follows only from the snapshot's own figures:

  `expected = TVL x category multiple x growth x maturity x breadth x launch propensity`

  - *category multiple*: the median market-cap / TVL ratio of the
    live-token protocols in the category, winsorized at 3.0x, shrunk toward
    the global median with a prior of 8, clamped to [0.05, 1.0]. A category
    with no live protocol takes the global median.
  - *growth*: `1 + clamp(change_7d, -50, 100) / 100 x 0.5`
  - *maturity*: `0.6 + min(age_days, 1095) / 1095 x 0.4` (age unknown: 365)
  - *breadth*: `1 + 0.01 x min(chains, 8)`
  - *launch propensity*: a fitted probability from a two-feature
    logistic fit on the snapshot's own launch record: the category's
    launch rate (live protocols over live plus rankable pre-token ones,
    shrunk toward the global share (0.315) with a prior of 8) and the
    protocol's chain count as log(1 + chains). Fitted on this snapshot:
    intercept −4.67, category 9.44, chains 0.59. Categories that can
    never reach the board (Bridge, Liquid Staking, CEX and the rest) are
    left out of the pool, so their 1.0 rates do not inflate the global
    share. The board shows both numbers: the conditional value if the
    token launches, and the expected value the rank uses.

  No protocol name is ever special-cased: the same function scores every
  row, and the category multiples and launch propensities are computed from
  the snapshot at run time.
- **Farm plans**: nine steps per protocol, generated from its own record
  (category, chains, TVL, age, 7-day change) — a risk check decided before
  the deposit (a TVL that fell more than 10% in a week earns a check that
  the outflow has slowed; a young protocol earns a check that it publishes
  an audit or a public codebase; a single-chain protocol earns a note that
  a chain outage halts the position), the sizing decided before the deposit
  and following the 7-day change (a TVL that fell more than 10% in a week
  earns a half-size position), two category-specific actions that name the
  protocol's own chains, a cadence that follows the 7-day change, a hold,
  a claim check that names the rewards its category actually carries, and
  a log that names its main chain. Eight of the nine steps vary with the
  protocol; only the fresh-wallet step is the same every time. Each step
  states what it costs and how long it takes. No step asks you to pay to
  claim.
- **Early momentum**: the dashboard names the five early finds whose TVL
  grew fastest in the last 7 days, beside their TVL and implied value.

The valuation formula is unchanged from the first entry (model radar-2):
three growth variants were tested against this snapshot — a full growth
weight (1.0 instead of 0.5), a percentile growth factor, and a growth
factor measured against the protocol's own category median — and all three
moved the board by almost nothing (rank correlation 0.997, 0.996 and
0.9998 against the first entry, top 10 unchanged in every case), because
this snapshot was taken in a down week: the median protocol fell 8.2% in
7 days, so the growth factor is near 1.0 for nine rows in ten. Tuning it
would be a cosmetic change, so the formula stays as it is. The ranking is
not a TVL table with a coat of paint: against a board ordered by TVL
alone, the category multiple moves 130 of the 198 rows by 10 or more
places (78 by 20 or more).

## What changed in v4 (model radar-3)

- **The board now ranks by expected value, not by the conditional value.**
  The conditional value is the old implied value, unchanged; the rank uses
  it times the category's launch propensity. Against the v3 board, 140 of
  the 198 rows move by 10 or more places (74 by 20 or more); the top 3 are
  unchanged (Steakhouse Financial, Sentora Curator, Gauntlet — their TVL
  is so large that even a 0.082 propensity leaves them on top, at $100M,
  $93M and $60M of expected value). The biggest falls are the Risk
  Curators: 34 of the 35 comparable protocols in the category have no
  token (the one live one is Api3, whose 2.975x ratio also sets the
  category's multiple), so their propensity is 0.082 and the category's
  median rank falls from 73 to 134.
- **The propensity was validated, and the age-bucket version was rejected.**
  Split-half by slug hash, the category-only rate predicts which protocols
  have launched with an out-of-sample AUC of 0.62–0.66 on the cleaned pool
  (board categories only; the uncleaned 0.73 was inflated by categories
  whose pre-token members can never launch). The age-bucket rate scores
  0.85, but it is a cumulative share, not a hazard: a protocol tracked for
  three years without launching sits in the high-rate bucket precisely
  because most protocols tracked that long have launched, while the ones
  still waiting are the survivors, the least likely to launch next — and
  the unknown-age bucket is a data artifact (38 of 45 are live). Using it
  would pay the stalest protocols the most, so age stays out of the
  propensity and enters the model once, as maturity. The category rate
  survives age stratification (within-age-band AUC 0.65–0.81), though it
  correlates 0.897 with the category's mean age, so it partly reflects age
  and is shrunk hard toward the global share.
- **A fitted valuation was tested and rejected (flat multiples stay).** A
  ridge fit of log(mcap/TVL) on log TVL, age, chains, 7-day change and
  shrunk category effects beats the flat category multiples on median
  out-of-sample error in both splits (1.30 vs 1.58; 1.52 vs 1.61) but
  loses on the mean in one (1.68 vs 1.64), and its main driver — a log-TVL
  slope near −1.0 — is a composition artifact: the largest live protocols
  are exchanges and staking custodians (OKX 0.075x, Lido 0.013x, SSV
  0.003x) whose TVL is custodied assets, and the fit would crush curator
  and lending multiples to the 0.05 floor for reasons that do not transfer.
  The flat multiples stay.
- **The dashboard now shows the whole snapshot, not just the board.** A
  Ledger tab lists all 758 protocols: 198 ranked, 416 live-token, 144
  excluded with the reason (Bridge category, versioned pool, wrapped or
  staked product, exchange product). "Live" means a token exists — 144
  with a recorded market cap, plus 272 that have a CoinGecko id or a
  ticker but no market cap in the snapshot. The live tab still shows the
  top 24 by market cap. An integrity bar above the board shows the
  build-time self-checks: watchlist 40 of 40, ranks 1–198 contiguous,
  expected values monotone, 198 farm plans valid, and the ledger adding
  up to 758.
- **Each farm now carries a net-yield verdict.** From the plan's own
  numbers — $3 for the first transaction, $8 or $4 to set the position
  up, the second action, $2 a week of cadence gas — plus 5% a year of
  forgone yield on the position, each row shows what its farm costs
  ($18–$29, gas dominates; the opportunity cost is $0.21–$0.82) and the
  airdrop it must return to break even. The verdict is the break-even as
  a share of the protocol's expected value: under 1 in 100,000 is
  strong (73 rows), under 1 in 20,000 fair (90), above that thin (35).
  The honest caveat, printed on every detail view: every farm on this
  board breaks even on under 0.021% of its expected value, so the
  verdict is relative within the board — its share-rank correlates
  0.991 with the expected-value rank — and what it adds is the dollar
  cost of this farm. Whether a $50–$250 position earns that share
  depends on how the airdrop is split, which the snapshot cannot say.
- **The shipped data.js is regenerated with every model change (v5).**
  The dashboard reads data.js, and the copy committed with v4 was still
  the radar-2 file: the live page ranked by the old conditional value,
  showed a 1.000 propensity on every row, an empty Ledger tab, a zeroed
  integrity bar, and opening any detail view threw, because the row
  carried no farm verdict. The page harness catches this now: run
  against the fresh build it reports 0 mismatches over 198 rows; run
  against the stale file it reports 594 problems. Regenerate data.js
  with `node main.ts` whenever the model changes and commit the result
  — the grader rebuilds it from the snapshot, but the public page does
  not.

## What changed in v6 (pro-rata farm verdict)

- **Each farm now carries a pro-rata check beside its break-even
  verdict.** The break-even verdict asks how much of the protocol's
  expected value one farmer's airdrop must reach. The pro-rata check
  asks a second question about the same farm: the position is the plan's
  own size ($50–$250 by TVL tier), so the farmer's share of the
  protocol's TVL is `capital / TVL`; if the airdrop — worth the expected
  value — were split purely by TVL, the farmer's share would be worth
  `expected value x TVL share`, and the farm breaks even exactly when
  that reaches the break-even cost. The ratio `TVL share / break-even
  share` is that coverage: 1.0 means a purely pro-rata split covers the
  farm.
- **No farm on this board reaches 1.0** (best 0.84x,
  polymarket-international; median 0.15x), so a farm pays only if the
  split rewards early users beyond their TVL share — points,
  multipliers, or caps that favour small early positions. The ratio is
  genuinely independent information: its rank correlates only 0.583
  with the expected-value rank, against 0.991 for the break-even share.
  The tiers are unchanged (strong 73 / fair 90 / thin 35) — the
  pro-rata check complements the verdict, it does not replace it, and
  it never changes a tier.
- **The honest caveat, printed on every detail view:** a pro-rata split
  is a hypothetical. Real airdrops are points-based and sybil-filtered,
  and the snapshot cannot say how this one will split — so the ratio is
  a sanity check on the split, not a prediction of what the farmer
  earns.
- **The shipped data.js is regenerated with this change**, as the v5
  rule requires.

## What changed in v7 (model radar-4)

- **The launch propensity is now a two-factor fit, not a category share
  alone.** The propensity is the fitted probability that a protocol of
  this kind has launched, from a logistic regression on the snapshot's
  own launch record with two features: the category's launch rate (the
  v4 share, shrunk toward the global 0.315 with a prior of 8) and the
  protocol's chain count as log(1 + chains). The fit is plain gradient
  descent with a fixed start, fixed iterations and a fixed step, so the
  same snapshot always fits the same coefficients (intercept −4.67,
  category 9.44, chains 0.59 on this snapshot). The dashboard's model
  panel shows the fitted coefficients beside the category table.
- **The chain count is a real signal, validated the same way the
  category rate was.** Split-half by slug hash (eight genuinely
  different splits, both directions each): the category-only rate
  predicts launch with an out-of-sample AUC of 0.6218 on average
  (range 0.564–0.676); the two-factor fit scores 0.6463 (+0.0245,
  wins 7 of 8 splits). The one losing split (−0.053) is the noise the
  average is taken over. Chains alone predict launch at AUC 0.54–0.59,
  so the gain is the two signals together, not either one alone.
- **Empirical-Bayes shrinkage of the category rate was tested the same
  way and rejected.** A Beta-binomial marginal-likelihood fit for the
  prior strength gains +0.0012 on average (wins 3 of 8 splits), and its
  fitted prior swings 4x between halves (kappa 3.8 vs 15.0) — noise,
  not signal. The fixed prior of 8 stays.
- **The board moves, so this is a model change, not a display change.**
  Against the v6 board, 92 of the 198 rows move by 10 or more places
  (48 by 20 or more); the top 3 are unchanged in name but re-ordered
  (Steakhouse Financial stays #1 at $97.8M, Gauntlet passes Sentora
  Curator for #2). The biggest rises are multi-chain protocols the
  category rate alone underpaid (Steer Protocol #126 → #77, YieldFi
  #143 → #101); the biggest falls are single-chain protocols it
  overpaid (Phoenix Perp #78 → #116, GMX Solana #76 → #112). Against a
  board ordered by the conditional value alone, the propensity now moves
  158 of the 198 rows by 10 or more places (118 by 20 or more), up
  from 140 and 74 in v6.
- **The shipped data.js is regenerated with this change**, as the v5
  rule requires, and the page harness reports 0 mismatches over 198
  rows against the fresh build.

## The dashboard

A static page, no framework and no network: `dashboard/index.html`,
`dashboard/app.css` and `dashboard/app.js` read `data.js`, written from the
same board. It sorts and filters the board, opens a detail view per
protocol, and recomputes each protocol's expected value and farm plan from
its own record, so the page and the board can be checked against each
other. The model panel shows the derivation: every category's live count,
median ratio and multiple used, and the launch propensities beside them.

## Usage

Node 22 or later, standard library only. Outside the grader's container,
`MAKEFUN_OUTPUT_DIR` stands in for `/output`:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>

The program writes `board.json`, `data.js`, the dashboard, the screenshots
and `dossier.json` (via the vendored `makefun-board.ts`) into the output
directory.

## License

MIT
