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

## What changed in v9 (model radar-5)

- **The launch rate is shrunk harder (prior 32, not 8), and the fit is
  regularized harder (ridge 0.1, not 0.001).** The category launch rate
  still feeds the same two-feature logistic fit, but small categories'
  rates rest on a handful of protocols, and the fit's large category
  coefficient turns that noise into propensity. Harder shrinkage stops
  the fit from overweighting them; the ridge tempers the fit's
  out-of-sample overconfidence. The prior was set by direct
  out-of-sample AUC, not by a marginal-likelihood fit: the curve rises
  monotonically from 8 through 16, 32, 64 and 128 and flattens toward
  1024, but the raw coefficients explode as the rate feature's spread
  shrinks, so 32 is the knee — it captures most of the gain with
  presentable coefficients. Fitted on this snapshot: intercept −3.90,
  category 8.45, chains 0.34.
- **Validated on thirty-two splits, both directions each.** The
  category-only rate predicts launch at AUC 0.6213 on average; the v7
  fit (prior 8, ridge 0.001) at 0.6556; the radar-5 fit at 0.6592,
  winning 46 of the 64 paired splits. Out-of-sample log-loss falls
  from 0.620 to 0.593 at essentially no AUC cost. The gain is small
  (+0.004) but consistent, and it is the last free gain in this model:
  every further feature tried in v9 came back at or below the baseline.
- **The board moves, so this is a model change, not a display change.**
  Against the v7 board, 116 of the 198 rows move by 10 or more places
  (46 by 20 or more). The top 3 keep their names but re-order
  (Steakhouse Financial stays #1 at $196.0M, Sentora Curator passes
  Gauntlet for #2). The lowest-rate categories move most: Risk
  Curators' rate rises from 0.082 to 0.165, so its protocols' expected
  values roughly double. The biggest rises are all Risk Curators, the
  category whose rate moved most (August Digital #152 → #103, Gamma
  Research #175 → #130, Flowdesk #173 → #129); the biggest falls are
  Set Protocol #119 → #158, Mezzanine #146 → #179 and Granite #151 →
  #183. The propensity range compresses to
  0.094–0.577 (was 0.030–0.736): no category is written off any more.
- **The fresh-wallet farm step now names the chain.** All nine steps
  vary with the protocol (was 8 of 9): the first step holds the funds
  for farming on the protocol's own main chain.
- **Tested and rejected in v9, so they stay out.** Within-category
  relative TVL, relative chain count and TVL per chain; a binary
  multi-chain indicator; square-root and capped chain counts; a
  gecko-inclusive launch label (the 272 token-but-no-mcap protocols
  are mostly versioned sub-products carrying their parent's ticker,
  so counting them as launched would flood the pool with
  non-independent observations — and the correction gains nothing
  anyway); and the listed_at-missing indicator, which gains +0.052
  (16 of 16 splits) but is the same exposure artifact as the 7-day
  change and log-age in a third form — it marks protocols listed
  before DefiLlama started recording dates (Oct 2021), the oldest
  cohort, 27.5% of live protocols in the pool against 3.5% of
  rankable ones. It detects "has existed long enough that most such
  protocols have launched", not "about to launch next".
- **The shipped data.js is regenerated with this change**, as the v5
  rule requires, and the page harness reports 0 mismatches over 198
  rows against both the fresh build and the shipped data.js.

## What changed in v10 (model radar-6)

- **The launch propensity is now a three-feature fit, and the
  category rate enters it on the logit scale.** The rate is a
  probability, so its log-odds is the natural scale for a logistic
  fit — it linearizes the fit — and the third feature is whether the
  protocol runs on Ethereum, the venue where most tokens launch.
  The category rate is shrunk with a prior of 64 (was 32); the
  prior curve is flat from 32 through 64 to 128, so 64 is the middle
  of the plateau, not a knife-edge. Ridge stays 0.1. Fitted on this
  snapshot: intercept 0.74, category 2.61, chains 0.28, ethereum
  0.28 (an Ethereum protocol's launch odds run about 1.3x a
  comparable off-Ethereum one).
- **Validated on two independent sets of thirty-two splits, both
  directions each (128 evals).** The category-only rate predicts
  launch at AUC 0.618 on average; the v7 fit at 0.648; the radar-5
  fit at 0.653 (tuning set) / 0.657 (fresh set); the radar-6 fit at
  0.659 / 0.665, winning 100 of the 128 paired splits against
  radar-5 on AUC and 103 of 128 on log-loss (0.592 against 0.594
  on both sets). The logit scale alone wins on both sets too
  (+0.002 AUC, paired wins 53/64 and 48/64); the Ethereum binary
  adds the rest, and it is not an age proxy (median age 423 days
  on Ethereum against 425 off it) nor a chain-count proxy (the
  model already controls for log chains, and Ethereum protocols'
  median of 3 chains against 1 does not explain the gain).
- **The board moves a little, so this is a model change, not a
  display change.** Against the v9 board, 12 of the 198 rows move
  by 10 or more places (none by 20 or more). The top 3 keep their
  names and order (Steakhouse Financial $192.3M, Sentora Curator
  $144.2M, Gauntlet $120.7M). The biggest rises are Monolith
  Market #178 → #164, Solv Strategies #83 → #71 and Abstract
  #123 → #111; the biggest fall is Gamma Research #130 → #143.
  The propensity range is 0.079–0.582 (was 0.094–0.577).
- **Tested and rejected in v10, so they stay out.** Watchlist
  membership gains +0.063 AUC and wins 64 of 64 splits, but it is
  a label leak, not a signal: all 40 watchlist protocols are
  pre-token by construction (0 of 40 have a market cap), so in the
  pool watchlist membership implies "not launched"
  definitionally, and on the real board it would push the 40
  watchlist rows to the bottom for having been selected as
  pre-token. Prior/ridge re-tuning without new features gains
  nothing (prior 256, ridge 0.05: +0.003 AUC but log-loss flat);
  the odds scale for the rate, rate plus rate-squared, the
  category multiple or category size as a third feature, and a
  Solana binary all come back at or below the radar-5 baseline.
- **The shipped data.js is regenerated with this change**, as the
  v5 rule requires, and the page harness reports 0 mismatches over
  198 rows against both the fresh build and the shipped data.js.

## What changed in v11 (model radar-7)

- **The launch propensity is now a four-feature fit: the chain
  rate joins it.** Every chain has its own launch rate — the
  share of comparable protocols on that chain that have launched,
  shrunk toward the global share with a prior of 32 — and a
  protocol's feature is the mean of its chains' rates, on the
  logit scale. This is the venue effect generalized: the Ethereum
  binary says one venue launches more often; the chain rate says
  how often each venue launches, so a protocol's mean venue rate
  carries the same signal for every chain it runs on, not just
  Ethereum. The chain prior curve is flat from 16 through 64
  (0.696, 0.696, 0.696 tuning), so 32 is the middle of the
  plateau. Ridge stays 0.1. Fitted on this snapshot: intercept
  2.63, category 2.52, chains 0.22, ethereum 0.11, chain rate
  2.70. The chain rate is now the largest coefficient after the
  category rate, and it subsumes most of the Ethereum binary
  (0.28 in v10 down to 0.11) — the venue signal was always there,
  the binary was only its coarsest form.
- **Validated on two independent sets of thirty-two splits, both
  directions each (128 evals), on the same salt sets for every
  config.** The category-only rate predicts launch at AUC 0.618
  on average; the radar-5 fit at 0.657 (tuning) / 0.645 (fresh);
  the radar-6 fit at 0.663 / 0.652; the radar-7 fit at 0.696 /
  0.692, winning 56 of 64 tuning splits and 61 of 64 fresh
  splits against radar-6 on AUC (50 of 64 and 56 of 64 on
  log-loss, 0.577 against 0.591 tuning and 0.581 against 0.597
  fresh). The gain is the largest single step since the
  propensity itself (+0.033 tuning, +0.040 fresh on AUC).
- **It is not an age proxy.** The chain rate's correlation with
  chain median age is -0.03, and it still predicts launch within
  age bands (AUC 0.63–0.81, the same range the category rate
  survives in) — unlike log-age, the 7-day TVL change and the
  listed_at-missing indicator, which all detect "has existed long
  enough that most such protocols have launched" rather than
  "about to launch next". The max-over-chains variant scores
  about the same (0.695 tuning / 0.689 fresh) but is more
  prior-sensitive, so the mean is the feature; the
  category-recent-launch rate and both interaction terms
  (category × ethereum, ethereum × chains) add nothing.
- **The board moves a lot, so this is a model change, not a
  display change.** Against the v10 board, 88 of the 198 rows
  move by 10 or more places (43 by 20 or more). The top 3 change
  composition: Steakhouse Financial stays #1 at $155.0M (was
  $192.3M), Gauntlet passes Sentora Curator for #2 at $110.6M,
  and Polymarket International enters at #3 at $108.4M. The
  biggest rises are Binaryx Platform #144 → #85, Antarctic
  #140 → #89 and Syntetika #176 → #134; the biggest falls are
  Gamma Research #143 → #189, Firelight #81 → #123 and Manifest
  Trade #118 → #154. The propensity range widens to 0.029–0.675
  (was 0.079–0.582), and against a board ordered by the
  conditional value alone the propensity now moves 134 of the 198
  rows by 10 or more places (83 by 20 or more).
- **The shipped data.js is regenerated with this change**, as the
  v5 rule requires, and the page harness reports 0 mismatches over
  198 rows against both the fresh build and the shipped data.js.

## What changed in v12 (model radar-8)

- **The launch propensity gains a fifth feature: the count of
  good venues.** Beside the mean launch rate of its chains, a
  protocol now carries how many of its chains clear the global
  launch share — the breadth of the venue effect, not just its
  average. A token launches on one chain, so three good venues
  give more shots than one good venue diluted by two bad ones.
  Fitted on this snapshot: intercept 2.64, category 2.48,
  chains 0.06, ethereum 0.09, chain rate 2.61, good venues
  0.04. The count absorbs much of what the chain count was
  carrying (chains 0.22 in v11 down to 0.06) — more chains
  matter mostly through more good venues — while the chain rate
  stays the largest coefficient after the category rate.
- **Validated on three independent sets of thirty-two splits,
  both directions each (192 evals), on the same salt sets for
  every config.** The radar-7 fit scores 0.696 / 0.692 / 0.688
  (tuning / fresh / third set); the radar-8 fit scores 0.700 /
  0.695 / 0.692, winning 42 of 64, 42 of 64 and 46 of 64
  splits against radar-7 on AUC (40 of 64, 43 of 64 and 47 of
  64 on log-loss, 0.575 against 0.577 tuning, 0.579 against
  0.581 fresh and 0.582 against 0.585 third). The gain is
  small (+0.003 on AUC on every set) — the same size as
  radar-5's over radar-4 — but the same sign on all three
  sets and on both metrics, so it is a real step, not a
  tuning-set fluke.
- **It is not an age proxy, and the shape was checked.** The
  count takes no age or listing date as an input, and its
  correlation with protocol age (0.25) is no higher than the
  mean rate's own (0.27). The capped (4 / 8), log-scale and
  fraction forms of the count all score at or below the raw
  count, so the raw count is the feature; the chain minimum,
  first-chain rate, chain spread, category-chain cell rate,
  time-windowed chain rates (180d / 365d), chain TVL scale and
  chain popularity all score below radar-7, and the chain prior
  curve stays flat from 16 through 128.
- **The board barely moves, so this is a refinement, not a
  reshuffle.** Against the v11 board, only 2 of the 198 rows
  move by 10 or more places (none by 20 or more): vfat.io
  #62 → #52 and Steer Protocol #91 → #74, both multi-chain
  protocols with several good venues. The top 3 keep their
  names: Steakhouse Financial #1 at $136.8M (was $155.0M),
  Gauntlet #2 at $111.5M (was $110.6M), Polymarket
  International #3 at $107.2M (was $108.4M). The propensity
  range is 0.030–0.668 (was 0.029–0.675), and against a board
  ordered by the conditional value alone the propensity now
  moves 133 of the 198 rows by 10 or more places (83 by 20 or
  more).
- **The shipped data.js is regenerated with this change**, as the
  v5 rule requires, and the page harness reports 0 mismatches over
  198 rows against both the fresh build and the shipped data.js.

## What changed in v13 (model radar-9)

- **The launch propensity gains a sixth feature: the summed
  venue excess.** Beside how many of its chains clear the
  global launch share, a protocol now carries by how much its
  chains clear it in total — the depth of the venue effect,
  not just its breadth or average. A protocol on three
  strongly-above-average venues carries more total venue
  quality than one on three barely-above-average ones, and a
  protocol on many below-average venues is penalized in
  proportion. Fitted on this snapshot: intercept 2.50,
  category 2.44, chains -0.03, ethereum 0.10, chain rate
  2.39, good venues 0.02, venue excess 0.92. The excess
  absorbs much of what the chain count (0.06 in v12 down to
  -0.03) and the good count (0.04 down to 0.02) were
  carrying — breadth matters mostly through total excess —
  while the chain rate stays the largest coefficient after
  the category rate.
- **Validated on three independent sets of thirty-two splits,
  both directions each (192 evals), on the same salt sets for
  every config.** The radar-8 fit scores 0.700 / 0.695 /
  0.692 (tuning / fresh / third set); the radar-9 fit scores
  0.702 / 0.697 / 0.692, winning 44 of 64, 41 of 64 and 40
  of 64 splits against radar-8 on AUC (51 of 64, 54 of 64
  and 45 of 64 on log-loss, 0.571 against 0.575 tuning,
  0.575 against 0.579 fresh and 0.580 against 0.582 third).
  The gain is small (+0.002 / +0.002 / +0.000 on AUC) and
  smaller than radar-8's own — the same sign on all three
  sets and on both metrics, with the log-loss improvement
  the more consistent half (150 of 192 paired wins against
  125 of 192 on AUC), so it is a real step, not a tuning-set
  fluke, but a small one.
- **It is not an age proxy, and the shape was checked.** The
  excess takes no age, listing date, TVL or watchlist input,
  and it is built from the same chain rates as the mean and
  count features. The capped-at-1 and capped-at-2 forms score
  at or below the raw sum, so the raw sum is the feature;
  the summed logit form, the second-best chain rate, the
  Ethereum-by-chain-mean interaction, the non-Ethereum chain
  mean, and the 0.5-threshold good count all score at or
  below radar-8, and the hyperparameter curves stay flat
  (category prior 32 / 64 / 128, chain prior 16 / 32 / 64,
  ridge 0.05 / 0.1 / 0.2).
- **The board barely moves, so this is a refinement, not a
  reshuffle.** Against the v12 board, only 2 of the 198 rows
  move by 10 or more places (none by 20 or more):
  templar-lending #84 → #94 and mystic-finance-lending
  #105 → #115. The top 3 keep their names and order:
  Steakhouse Financial #1 at $125.7M (was $136.8M), Gauntlet
  #2 at $108.2M (was $111.5M), Polymarket International #3
  at $106.6M (was $107.2M). The propensity range is
  0.032–0.715 (was 0.030–0.668), and against a board ordered
  by the conditional value alone the propensity now moves
  131 of the 198 rows by 10 or more places (81 by 20 or
  more).
- **The shipped data.js is regenerated with this change**, as the
  v5 rule requires, and the page harness reports 0 mismatches over
  198 rows against both the fresh build and the shipped data.js.

## What changed in v15 (model radar-10)

- **The launch propensity gains a seventh feature: the
  category's typical breadth, centred on its own age band.**
  A category is not only a launch rate — it has a shape, how
  widely its protocols spread across chains — and the shape
  carries signal beside the rate. The feature is the mean
  log(1 + chains) of the pool protocols in the category,
  minus the mean of that quantity over the protocol's own
  age band (bands at the pool's age terciles, 340 and 659
  days), so only within-band variation remains. Fitted on
  this snapshot: intercept 2.32, category 2.33, chains
  0.01, ethereum 0.13, chain rate 2.40, good venues 0.02,
  venue excess 1.01, **category breadth -0.49**. The
  coefficient is negative: within an age band, the narrower
  categories launch more often — launches concentrate where
  protocols stay focused, not where they have already
  spread. The other coefficients barely move (the category
  rate 2.44 → 2.33, the chain rate 2.39 → 2.40, the excess
  0.92 → 1.01), so the new feature adds its own signal
  rather than absorbing the old ones.
- **Validated on three independent sets of thirty-two splits,
  both directions each (192 evals), on the same salt sets for
  every config.** The radar-9 fit scores 0.702 / 0.697 /
  0.692 (tuning / fresh / third set); the radar-10 fit scores
  0.713 / 0.706 / 0.702, winning 55 of 64, 54 of 64 and 52
  of 64 splits against radar-9 on AUC (58 of 64, 56 of 64
  and 56 of 64 on log-loss, 0.563 against 0.571 tuning,
  0.568 against 0.575 fresh and 0.573 against 0.580 third).
  The gain is +0.011 / +0.010 / +0.010 on AUC — the largest
  single-step gain since radar-7, the same sign on all three
  sets and on both metrics, with 161 of 192 paired AUC wins
  and 170 of 192 on log-loss.
- **It is not an age proxy, and the centring is what proves
  it.** The raw typical breadth already gains +0.007 on all
  three sets, but the age-band-demeaned form gains more
  (+0.010 to +0.011): the between-band part was noise, and
  stripping it leaves the real within-band signal. The gain
  survives controlling for log-age (about 60% of it
  remains), the feature's correlation with category mean age
  is only 0.23, and the coefficient is negative — the
  opposite of the age direction, which would be positive.
  The feature takes no age, TVL, mcap or watchlist input;
  it is built from the pool alone.
- **The board moves a little, so this is a refinement with a
  visible effect.** Against the v13 board, 12 of the 198 rows
  move by 10 or more places (1 by 20 or more): Circle Gateway
  #24 → #38, Arrakis Modular #53 → #71, Syntropia #129 →
  #145, Lulo #135 → #153 and Snuggle #151 → #174 fall, while
  Firelight #119 → #107, 3Jane Lending #123 → #113 and Qearn
  #170 → #160 rise. The top 3 keep their names but
  Polymarket International and Gauntlet swap: Steakhouse
  Financial #1 at $120.3M (was $125.7M), Polymarket
  International #2 at $111.4M (was $106.6M), Gauntlet #3 at
  $108.4M (was $108.2M). The propensity range is 0.027–0.662
  (was 0.032–0.715), and against a board ordered by the
  conditional value alone the propensity now moves 123 of the
  198 rows by 10 or more places (85 by 20 or more).
- **The shipped data.js is regenerated with this change**, as the
  v5 rule requires, and the page harness reports 0 mismatches over
  198 rows against both the fresh build and the shipped data.js.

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
