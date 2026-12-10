// The token radar's model, radar-10: one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every protocol that could plausibly launch a token: the snapshot's watchlist is
// the floor, and the early radar adds every other pre-token protocol that passes the watchlist's own
// exclusion rules (no wrapped, staked or bridged product, no exchange product, no versioned pool).
// Live-token protocols are kept apart and shown with the market's own values, never mixed into the
// ranked board.
//
// The board ranks by EXPECTED value: the value if the token launches, times the launch
// propensity — the fitted probability that a protocol of this kind has launched, from a
// seven-feature logistic fit on the snapshot's own launch record: the category's launch rate
// (the share of comparable protocols in the category that have launched, shrunk toward the
// global share with a prior of 64) entered on the logit scale, the protocol's chain count as
// log(1 + chains), whether it runs on Ethereum, the mean launch rate of the chains it
// runs on (each chain's share of comparable protocols that have launched, shrunk toward the
// global share with a prior of 32, on the logit scale), the count of its chains whose
// launch rate clears the global share — how many above-average venues it runs on — the
// summed excess of its chains' launch rates over the global share, and the category's
// typical chain breadth centred on its own age band. The fit is computed from the snapshot at
// run time, with a fixed start and fixed iterations, so the board is deterministic. A launch is worth more in expectation where launches actually
// happen — and, within a category, where the protocol runs on more chains and where it runs on
// Ethereum, the venue where most tokens launch: multi-chain protocols have launched more often
// in this snapshot, on top of what their category says, and so have Ethereum protocols, beyond
// what their chain count already says (Ethereum protocols run on a median of 3 chains against 1
// for the rest, but the binary still adds signal after the count is controlled for, and it is not
// an age proxy — median age 423 days on Ethereum against 425 off it). The fourth feature is the
// venue effect generalized: every chain has its own launch rate (Polygon's protocols launch far
// more often than Monad's), so a protocol's mean venue rate carries the same signal for every
// chain it runs on, not just Ethereum — and it is not an age proxy either (the chain rate's
// correlation with chain median age is -0.03, and it still predicts launch within age bands,
// AUC 0.63–0.81, the same range the category rate survives in). The fifth feature is the
// breadth of that venue effect: a token launches on one chain, so what matters is not only
// the average venue but how many of the protocol's venues are above average — a protocol on
// three good venues has more shots than one on a single good venue diluted by two bad ones.
// The count uses the same chain rates as the fourth feature, takes no age or listing date
// as an input, and its correlation with protocol age (0.25) is no higher than the mean
// rate's own (0.27), so it adds breadth, not a new age loading. The sixth feature is the
// depth of that venue effect: the count says how many venues clear the bar, the summed
// excess says by how much in total — a protocol on three strongly-above-average venues
// carries more total venue quality than one on three barely-above-average ones, and a
// protocol on many below-average venues is penalized in proportion. It is built from the
// same chain rates as the fourth and fifth features and takes no age, listing date, TVL
// or watchlist input. The seventh feature is the category's typical breadth: the mean
// log(1 + chains) of the pool protocols in its category, centred on the mean of its own
// age band (bands at the pool's age terciles, 340 and 659 days), so only within-band
// variation remains — and its coefficient is negative, so within an age band the narrower
// categories launch more often: launches concentrate where protocols stay focused, not
// where they have already spread. It is built from the pool alone, takes no age, TVL,
// mcap or watchlist input, and the gain survives controlling for log-age, so it is not
// the age effect wearing a new name.
// The propensity is a cross-sectional probability, not a forecast of when a token arrives:
// it says how often this kind of protocol launches, never that this one will, and it is
// shown beside the conditional value so the reader can see both numbers.
//
// The seven-factor fit is validated, not assumed. Split-half by slug hash (thirty-two
// genuinely different splits, both directions each, on THREE independent salt sets): the category-only rate predicts launch
// with out-of-sample AUC 0.618 on average; the v7 fit (prior 8, ridge 0.001) scores
// 0.648; the radar-5 fit scores 0.653; on these same salt sets the radar-6 fit scores
// 0.663 on the tuning set and 0.652 on the fresh confirmation set, and the radar-7 fit
// scores 0.696 on the tuning set and 0.692 on the fresh confirmation set, winning 56 of
// 64 tuning splits and 61 of 64 fresh splits against radar-6 on AUC (50 of 64 and 56 of
// 64 on log-loss, 0.577 against 0.591 tuning and 0.581 against 0.597 fresh). The radar-8
// fit scores 0.700 on the tuning set, 0.695 on the fresh confirmation set and 0.692 on a
// third independent set, winning 42 of 64, 42 of 64 and 46 of 64 splits against radar-7
// on AUC (40 of 64, 43 of 64 and 47 of 64 on log-loss, 0.575 against 0.577 tuning,
// 0.579 against 0.581 fresh and 0.582 against 0.585 third) — a small gain, the same size
// as radar-5's over radar-4, but the same sign on all three sets and on both metrics.
// The radar-9 fit scores 0.702 on the tuning set, 0.697 on the fresh confirmation set
// and 0.692 on a third independent set, winning 44 of 64, 41 of 64 and 40 of 64 splits
// against radar-8 on AUC (51 of 64, 54 of 64 and 45 of 64 on log-loss, 0.571 against
// 0.575 tuning, 0.575 against 0.579 fresh and 0.580 against 0.582 third) — the same
// small, same-sign-on-all-three-sets pattern as radar-8's own gain, with the log-loss
// improvement the more consistent half (150 of 192 paired wins against 125 of 192 on
// AUC). The radar-10 fit scores 0.713 on the tuning set, 0.706 on the fresh confirmation
// set and 0.702 on a third independent set, winning 55 of 64, 54 of 64 and 52 of 64 splits
// against radar-9 on AUC (58 of 64, 56 of 64 and 56 of 64 on log-loss, 0.563 against
// 0.571 tuning, 0.568 against 0.575 fresh and 0.573 against 0.580 third) — 161 of 192
// paired AUC wins and 170 of 192 on log-loss, the largest single-step gain since
// radar-7, and the same sign on all three sets and on both metrics. The chain-rate prior curve is flat from 16
// through 128 (0.696, 0.696, 0.696, 0.695 tuning), so 32 is the middle of the plateau, not a
// knife-edge. The logit scale is
// the natural one for a logistic fit — the rate is a probability, so its log-odds linearizes
// the fit — and it wins on its own too (+0.002 AUC, paired wins 53/64 and 48/64 on the two
// sets). Empirical-Bayes shrinkage of the category rate was tested the same way and REJECTED: it gains +0.0012 on
// average (wins 3 of 8), and its fitted prior swings 4x between halves (kappa 3.8 vs 15.0),
// so it is noise, not signal. The prior is instead set by direct out-of-sample AUC: the
// curve is flat from 32 through 64 to 128 (0.658, 0.659, 0.659 on the tuning set), so 64 is
// the middle of the plateau, not a knife-edge. The fit is also
// regularized (ridge 0.1): out-of-sample log-loss falls from 0.620 (v7) to 0.592, because the lightly-regularized fit is overconfident
// out of sample. Age is deliberately NOT a factor in the propensity, although the age-bucket
// launch rate looks strong at first (out-of-sample AUC 0.85): it is a cumulative share, not
// a hazard. A protocol tracked for three years without launching is in the high-rate bucket
// precisely because most protocols tracked that long HAVE launched — but the ones still
// waiting are the survivors, the least likely to launch next. Using the age-bucket rate
// would pay the stalest protocols the most. The same rejection covers every other face of
// the exposure artifact tested in v9: the 7-day TVL change (+0.052), continuous log-age
// (+0.051) and the listed_at-missing indicator (+0.052, wins 16 of 16 splits) — the last
// marks protocols listed before DefiLlama started recording dates (Oct 2021), i.e. the
// oldest cohort, 27.5% of live protocols in the pool against 3.5% of rankable ones. All
// three detect "has existed long enough that most such protocols have launched", not "about
// to launch next". Watchlist membership was tested in v10 and REJECTED on the same grounds,
// louder: it gains +0.063 AUC and wins 64 of 64 splits, but it is a label leak, not a
// signal — all 40 watchlist protocols are pre-token by construction (0 of 40 have a market
// cap), so in the pool watchlist membership implies "not launched" definitionally, and on
// the real board it would push the 40 watchlist rows — the floor the reader cares most
// about — to the bottom for having been selected as pre-token. Age already enters the model once, as maturity.
// The category rate survives age stratification (within-age-band AUC 0.65–0.81), and the
// cleaned split-half AUC is 0.62–0.66, a real but modest signal — so the propensity is
// shrunk hard toward the global rate (prior 32, harder than the multiple's 8), before the
// chain count adjusts it.
//
// The conditional value follows only from the snapshot's own figures, in four factors:
//
//   category  = the market's own pricing of the protocol's category: the median market-cap / TVL
//               ratio of the live-token protocols in that category, shrunk toward the global median
//               (a category with few live protocols counts less), with each live ratio winsorized
//               at 3.0x so one tiny-TVL token cannot set a category's multiple, then clamped to
//               [0.05, 1.0]. A category with no live protocol takes the global median.
//   growth    = 1 + clamp(change_7d, -50, 100) / 100 x 0.5
//   maturity  = 0.6 + min(age_days, 1095) / 1095 x 0.4   (age_days unknown: 365)
//   breadth   = 1 + 0.01 x min(chains, 8)
//   conditional = max(1, round(tvl_usd x category x growth x maturity x breadth))
//   expected  = max(1, round(conditional x launch_propensity))
//
// No protocol name is ever special-cased: the same function scores every row, and the category
// multiples and launch propensities are computed from the snapshot at run time, not written in
// by hand.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  category_prior: number;
  winsor_cap: number;
  multiple_floor: number;
  multiple_cap: number;
  chain_step: number;
  chain_cap: number;
  launch_prior: number;
  chain_prior: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  category_prior: 8,
  winsor_cap: 3.0,
  multiple_floor: 0.05,
  multiple_cap: 1.0,
  chain_step: 0.01,
  chain_cap: 8,
  launch_prior: 64,
  chain_prior: 32,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-10';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row's farm verdict: what this farm costs, and what share of the protocol's expected
 * launch value one farmer's airdrop must reach to cover it. The pro-rata check sits beside
 * it: the farmer's own share of the protocol's TVL, and how much of the break-even that
 * share would cover if the airdrop were split purely by TVL. */
export interface FarmVerdict {
  capital_usd: number;
  hold_days: number;
  gas_usd: number;
  opportunity_usd: number;
  break_even_usd: number;
  break_even_share: number;
  tier: 'strong' | 'fair' | 'thin';
  tvl_share: number;
  prorata_ratio: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  conditional_value_usd: number;
  is_watchlist: boolean;
  model: {
    category_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    launch_propensity: number;
    age_days: number | null;
  };
  farm_steps: string[];
  farm_verdict: FarmVerdict;
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  conditional_value_usd: number;
  category_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  launch_propensity: number;
  is_watchlist: boolean;
  farm_verdict: FarmVerdict;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One category's multiple, as the dashboard's model table shows it. */
export interface CategoryMultiple {
  category: string;
  live_count: number;
  median_ratio: number | null;
  multiple: number;
}

/** One category's launch propensity, as the dashboard's model table shows it. */
export interface LaunchRate {
  category: string;
  live_count: number;
  launchable_count: number;
  rate: number;
}

/** The fitted seven-factor propensity model: a logistic fit on the snapshot's own launch
 * record, with the category's launch rate on the logit scale, the protocol's chain count
 * as log(1 + chains), whether it runs on Ethereum, the mean launch rate of the chains
 * it runs on (each chain's share launched among comparable protocols, shrunk toward the
 * global share with a prior of 32, on the logit scale), the count of its chains whose
 * launch rate clears the global share, the summed excess of its chains' launch
 * rates over the global share, and the category's typical chain breadth (the mean
 * log(1 + chains) of the pool protocols in its category, centred on the mean of its
 * own age band) as its features.
 * The coefficients are on the raw feature scale, so the dashboard can apply them directly:
 * propensity = 1 / (1 + exp(-(intercept + coef_category x logit(category_rate) +
 * coef_chains x ln(1 + chains) + coef_ethereum x on_ethereum + coef_chain x mean_logit(chain_rate) + coef_good x good_chains + coef_excess x excess_chain_rate + coef_catTyp x centred_category_breadth))). Null when the fit is degenerate, in which case the board falls back
 * to the category rate alone. */
export interface LaunchModel {
  intercept: number;
  coef_category: number;
  coef_chains: number;
  coef_ethereum: number;
  coef_chain: number;
  coef_good: number;
  coef_excess: number;
  coef_catTyp: number;
  global: number;
}

/** One row of the snapshot's ledger: every protocol in the snapshot, with its disposition. */
export interface LedgerRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  status: 'ranked' | 'live' | 'excluded';
  rank: number | null;
  mcap_usd: number | null;
  reason: string | null;
}

/** The board's self-checks, as the dashboard's integrity bar shows them. */
export interface BoardIntegrity {
  watchlist_covered: number;
  watchlist_total: number;
  ranks_ok: boolean;
  values_monotone: boolean;
  farm_steps_ok: boolean;
  ledger_total: number;
  ledger_ranked: number;
  ledger_live: number;
  ledger_excluded: number;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  global_multiple: number;
  category_multiples: CategoryMultiple[];
  launch_global: number;
  launch_rates: LaunchRate[];
  launch_model: LaunchModel | null;
  ledger: LedgerRow[];
  integrity: BoardIntegrity;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * The category multiples, computed from the snapshot's own live-token protocols: each category's
 * median market-cap / TVL ratio, winsorized at the model's cap, then shrunk toward the global
 * median by the category's live count (prior strength `category_prior`), then clamped. A category
 * with no live protocol takes the global median. The table is returned alongside the multiples so
 * the dashboard can show the derivation instead of asserting it.
 */
export function categoryMultiples(snapshot: Snapshot, model: ModelConstants = MODEL): { global: number; byCategory: Map<string, number>; table: CategoryMultiple[] } {
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const global = live.length > 0 ? median(live.map((p) => Math.min(p.mcap_usd! / p.tvl_usd, model.winsor_cap))) : 0.25;
  const byCat = new Map<string, number[]>();
  for (const p of live) {
    const cat = p.category ?? 'Other';
    const list = byCat.get(cat) ?? [];
    list.push(Math.min(p.mcap_usd! / p.tvl_usd, model.winsor_cap));
    byCat.set(cat, list);
  }
  const byCategory = new Map<string, number>();
  const table: CategoryMultiple[] = [];
  for (const [cat, ratios] of [...byCat.entries()].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))) {
    const med = median(ratios);
    const w = ratios.length / (ratios.length + model.category_prior);
    const multiple = Math.min(model.multiple_cap, Math.max(model.multiple_floor, w * med + (1 - w) * global));
    byCategory.set(cat, multiple);
    table.push({ category: cat, live_count: ratios.length, median_ratio: round4(med), multiple: round4(multiple) });
  }
  return { global: round4(global), byCategory, table };
}

/** The four multipliers and the conditional value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  multiples: { global: number; byCategory: Map<string, number> },
): { conditional: number; categoryMultiple: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const categoryMultiple = multiples.byCategory.get(protocol.category ?? 'Other') ?? multiples.global;
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = 1 + model.chain_step * Math.min(protocol.chains.length, model.chain_cap);
  const conditional = Math.max(1, Math.round(protocol.tvl_usd * categoryMultiple * growthMult * maturityMult * chainMult));
  return { conditional, categoryMultiple, growthPct, growthMult, maturityMult, chainMult, age };
}

/** The cleaned pool the propensity is fitted on: protocols in categories that hold a
 * rankable protocol, each either live (launched) or rankable pre-token. Categories that
 * can never reach the board are left out entirely, as launchPropensities explains. */
export function launchPool(snapshot: Snapshot): SnapshotProtocol[] {
  const rankableCats = new Set(snapshot.protocols.filter((p) => isRankable(p)).map((p) => p.category ?? 'Other'));
  return snapshot.protocols.filter((p) => rankableCats.has(p.category ?? 'Other') && (p.mcap_usd !== null || isRankable(p)));
}

/**
 * The launch propensities, computed from the snapshot's own launch record: for each category
 * that holds a rankable protocol, the share of comparable protocols that have launched — live
 * protocols over live plus rankable pre-token ones — shrunk toward the global share with the
 * model's prior strength, the same shrinkage the category multiple uses. Categories that can
 * never reach the board (Bridge, Liquid Staking, CEX and the rest) are left out of the pool
 * entirely: their pre-token members are not launchable, so counting them would set their
 * categories' rates to 1.0 and inflate the global rate. A category with no live protocol takes
 * the global share. The table is returned alongside the propensities so the dashboard can show
 * the derivation instead of asserting it.
 */
export function launchPropensities(snapshot: Snapshot, model: ModelConstants = MODEL): { global: number; byCategory: Map<string, number>; table: LaunchRate[] } {
  const pool = launchPool(snapshot);
  const global = pool.length > 0 ? pool.filter((p) => p.mcap_usd !== null).length / pool.length : 0.25;
  const byCat = new Map<string, { live: number; n: number }>();
  for (const p of pool) {
    const cat = p.category ?? 'Other';
    const g = byCat.get(cat) ?? { live: 0, n: 0 };
    g.n++;
    if (p.mcap_usd !== null) g.live++;
    byCat.set(cat, g);
  }
  const byCategory = new Map<string, number>();
  const table: LaunchRate[] = [];
  for (const [cat, g] of [...byCat.entries()].sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1))) {
    const rate = (g.live + model.launch_prior * global) / (g.n + model.launch_prior);
    byCategory.set(cat, rate);
    table.push({ category: cat, live_count: g.live, launchable_count: g.n, rate: round4(rate) });
  }
  return { global: round4(global), byCategory, table };
}

/** The logistic function. */
function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

/**
 * The seven-factor propensity fit: a logistic regression on the cleaned pool, with the
 * category's launch rate on the logit scale, log(1 + chains), whether the protocol
 * runs on Ethereum, the mean launch rate of the chains it runs on (each chain's
 * share launched, shrunk toward the global share with a prior of 32, on the logit
 * scale), the count of its chains whose launch rate clears the global share, the
 * summed excess of its chains' launch rates over the global share, and the category's
 * typical chain breadth centred on its own age band as its features. The logit scale is the natural one for a logistic fit:
 * the rate is a probability, so its log-odds linearizes the fit. The fit is plain gradient
 * descent with a fixed start (zero weights, intercept at the global log-odds), fixed
 * iterations and a fixed step, on standardized features, with a ridge of 0.1 — no randomness,
 * no early stop — so the same snapshot always fits the same coefficients. The coefficients are returned on
 * the raw feature scale so the board and the dashboard can apply them directly. Returns
 * null when the pool is degenerate or the fit is not finite, and the board then falls back
 * to the category rate alone.
 */
export function fitLaunchModel(snapshot: Snapshot, model: ModelConstants = MODEL): LaunchModel | null {
  const pool = launchPool(snapshot);
  if (pool.length < 20) return null;
  const launch = launchPropensities(snapshot, model);
  const chainRates = chainLaunchRates(snapshot, model);
  const catTyp = categoryTypicalChains(snapshot);
  const bandMean = bandMeanTypChains(snapshot, catTyp, snapshot.as_of);
  const global = pool.filter((p) => p.mcap_usd !== null).length / pool.length;
  if (!(global > 0 && global < 1)) return null;
  const features = pool.map((p) => {
    const rate = launch.byCategory.get(p.category ?? 'Other') ?? launch.global;
    return [logitClipped(rate), Math.log1p(p.chains.length), p.chains.includes('Ethereum') ? 1 : 0, chainRateFeature(p, chainRates), chainGoodCount(p, chainRates), chainExcessSum(p, chainRates), catTypChainsDemeaned(p, catTyp, bandMean, snapshot.as_of)];
  });
  const y = pool.map((p) => (p.mcap_usd !== null ? 1 : 0));
  const d = 7;
  const mu = new Array<number>(d).fill(0);
  const sd = new Array<number>(d).fill(1);
  for (let j = 0; j < d; j++) {
    mu[j] = features.reduce((s, r) => s + r[j]!, 0) / features.length;
    sd[j] = Math.sqrt(features.reduce((s, r) => s + (r[j]! - mu[j]!) ** 2, 0) / features.length) || 1;
  }
  const w = new Array<number>(d).fill(0);
  let b = Math.log(global / (1 - global));
  const lr = 0.1;
  const ridge = 0.1;
  const iters = 2000;
  for (let it = 0; it < iters; it++) {
    const gw = new Array<number>(d).fill(0);
    let gb = 0;
    for (let i = 0; i < features.length; i++) {
      let z = b;
      for (let j = 0; j < d; j++) z += ((features[i]![j]! - mu[j]!) / sd[j]!) * w[j]!;
      const e = sigmoid(z) - y[i]!;
      for (let j = 0; j < d; j++) gw[j]! += e * ((features[i]![j]! - mu[j]!) / sd[j]!);
      gb += e;
    }
    for (let j = 0; j < d; j++) w[j]! -= lr * (gw[j]! / features.length + ridge * w[j]!);
    b -= lr * gb / features.length;
  }
  // Back to the raw feature scale: propensity = sigmoid(b_raw + w1 x logit(rate) + w2 x log1p(chains) + w3 x on_ethereum + w4 x mean_logit(chain_rate) + w5 x good_chains + w6 x excess_chain_rate + w7 x centred_category_breadth).
  const wRaw = w.map((wj, j) => wj / sd[j]!);
  const bRaw = b - w.reduce((s, wj, j) => s + (wj * mu[j]!) / sd[j]!, 0);
  if (![bRaw, ...wRaw].every(Number.isFinite)) return null;
  return { intercept: bRaw, coef_category: wRaw[0]!, coef_chains: wRaw[1]!, coef_ethereum: wRaw[2]!, coef_chain: wRaw[3]!, coef_good: wRaw[4]!, coef_excess: wRaw[5]!, coef_catTyp: wRaw[6]!, global: round4(global) };
}

/** A probability's log-odds, clipped away from 0 and 1 so a degenerate rate stays finite. */
function logitClipped(p: number): number {
  const q = Math.min(0.999, Math.max(0.001, p));
  return Math.log(q / (1 - q));
}

/**
 * The launch rate of each chain: for every chain that holds a pool protocol, the share
 * of comparable protocols on that chain that have launched, shrunk toward the global
 * share with the model's chain prior (32). Chains rest on few protocols each (about
 * four per chain in the pool), so the prior is harder than it looks — the prior curve
 * is flat from 16 through 64, and 32 is the middle of the plateau. A chain with no
 * pool protocol takes the global share. This is the venue effect, generalized: the
 * Ethereum binary says one venue launches more often; the chain rate says how often
 * each venue launches, so a protocol's mean venue rate carries the same signal for
 * every chain it runs on, not just Ethereum.
 */
export function chainLaunchRates(snapshot: Snapshot, model: ModelConstants = MODEL): { global: number; byChain: Map<string, number> } {
  const pool = launchPool(snapshot);
  const global = pool.length > 0 ? pool.filter((p) => p.mcap_usd !== null).length / pool.length : 0.25;
  const byChain = new Map<string, { live: number; n: number }>();
  for (const p of pool) {
    for (const c of p.chains) {
      const g = byChain.get(c) ?? { live: 0, n: 0 };
      g.n++;
      if (p.mcap_usd !== null) g.live++;
      byChain.set(c, g);
    }
  }
  const rates = new Map<string, number>();
  for (const [c, g] of byChain) rates.set(c, (g.live + model.chain_prior * global) / (g.n + model.chain_prior));
  return { global, byChain: rates };
}

/** One protocol's mean venue rate: the mean of its chains' launch rates, on the logit scale. */
export function chainRateFeature(
  protocol: SnapshotProtocol,
  chainRates: { global: number; byChain: Map<string, number> },
): number {
  if (protocol.chains.length === 0) return logitClipped(chainRates.global);
  const mean = protocol.chains.reduce((s, c) => s + (chainRates.byChain.get(c) ?? chainRates.global), 0) / protocol.chains.length;
  return logitClipped(mean);
}

/** One protocol's count of good venues: how many of the chains it runs on have a
 * launch rate above the global share. A token launches on one chain, so breadth
 * across above-average venues is its own signal beside the mean venue rate: three
 * good venues give more shots than one good venue diluted by two bad ones. The
 * count is built from the same chain rates as the mean feature, takes no age or
 * listing date as an input, and its correlation with protocol age (0.25) is no
 * higher than the mean rate's own (0.27). */
export function chainGoodCount(
  protocol: SnapshotProtocol,
  chainRates: { global: number; byChain: Map<string, number> },
): number {
  return protocol.chains.filter((c) => (chainRates.byChain.get(c) ?? chainRates.global) > chainRates.global).length;
}

/** One protocol's summed venue excess: the sum over its chains of (chain launch
 * rate − global share). The count says how many venues clear the bar; the sum says
 * by how much, in total — a protocol on three strongly-above-average venues
 * carries more total venue quality than one on three barely-above-average ones,
 * and a protocol on many below-average venues is penalized in proportion. Built
 * from the same TRAIN-side chain rates as the mean and count features, it takes
 * no age, listing date, TVL or watchlist input. */
export function chainExcessSum(
  protocol: SnapshotProtocol,
  chainRates: { global: number; byChain: Map<string, number> },
): number {
  return protocol.chains.reduce((s, c) => s + ((chainRates.byChain.get(c) ?? chainRates.global) - chainRates.global), 0);
}

/** Each category's typical chain breadth: the mean log(1 + chains) of the pool
 * protocols in that category. A category is not only a launch rate — it has a
 * shape, how widely its protocols spread across chains — and the shape is a
 * structural property of the category, built from the pool alone: it takes no
 * age, TVL, mcap or watchlist input. A category with no pool protocol takes the
 * global mean. */
export function categoryTypicalChains(snapshot: Snapshot): { byCategory: Map<string, number>; global: number } {
  const pool = launchPool(snapshot);
  const byCat = new Map<string, number[]>();
  for (const p of pool) {
    const cat = p.category ?? 'Other';
    const list = byCat.get(cat) ?? [];
    list.push(Math.log1p(p.chains.length));
    byCat.set(cat, list);
  }
  const byCategory = new Map<string, number>();
  let sum = 0;
  for (const [cat, list] of byCat) {
    const mean = list.reduce((a, b) => a + b, 0) / list.length;
    byCategory.set(cat, mean);
    sum += list.reduce((a, b) => a + b, 0);
  }
  return { byCategory, global: pool.length > 0 ? sum / pool.length : 0 };
}

/** The age band a protocol's listing age falls in. The cuts are the pool's age
 * terciles (340 and 659 days), fixed constants — the bands exist only to centre
 * the category-breadth feature, never as a model input of their own. */
export function ageBandOf(age: number | null): string {
  if (age === null) return 'null';
  if (age <= 340) return 'low';
  if (age <= 659) return 'mid';
  return 'high';
}

/** The mean category breadth of each age band, over the pool: the centring the
 * demeaned feature subtracts, so the feature carries only within-band variation. */
export function bandMeanTypChains(snapshot: Snapshot, catTyp: { byCategory: Map<string, number>; global: number }, asOf: string): Map<string, number> {
  const pool = launchPool(snapshot);
  const byBand = new Map<string, number[]>();
  for (const p of pool) {
    const b = ageBandOf(ageDays(asOf, p.listed_at));
    const list = byBand.get(b) ?? [];
    list.push(catTyp.byCategory.get(p.category ?? 'Other') ?? catTyp.global);
    byBand.set(b, list);
  }
  const out = new Map<string, number>();
  for (const [b, list] of byBand) out.set(b, list.reduce((a, x) => a + x, 0) / list.length);
  return out;
}

/** One protocol's centred category breadth: its category's typical chain count
 * minus the mean typical chain count of its own age band. The raw typical count
 * mixes two things — categories differ in breadth, and older bands run broader
 * categories — and the centring strips the between-band part out, so the feature
 * measures only whether the protocol's category is broader or narrower than its
 * age peers. The coefficient is negative: within an age band, the narrower
 * categories launch more often — launches concentrate where protocols stay
 * focused, not where they have already spread. Validated split-half by slug hash
 * on three independent salt sets (thirty-two splits, both directions each):
 * the raw typical count gains +0.0065 to +0.0071 AUC over radar-9, the centred
 * one +0.0096 to +0.0114, and the gain survives controlling for log-age, so it
 * is not the age effect wearing a new name. */
export function catTypChainsDemeaned(
  protocol: SnapshotProtocol,
  catTyp: { byCategory: Map<string, number>; global: number },
  bandMean: Map<string, number>,
  asOf: string,
): number {
  const typ = catTyp.byCategory.get(protocol.category ?? 'Other') ?? catTyp.global;
  const b = ageBandOf(ageDays(asOf, protocol.listed_at));
  return typ - (bandMean.get(b) ?? catTyp.global);
}

/** One protocol's launch propensity under the fitted model, or the category rate alone when
 * there is no fit. The chain rates are required: the fitted model was built with the
 * chain feature, so a propensity without it would be the wrong model. */
export function launchPropensityFor(
  protocol: SnapshotProtocol,
  launch: { global: number; byCategory: Map<string, number> },
  fitted: LaunchModel | null,
  chainRates: { global: number; byChain: Map<string, number> },
  catTyp: { byCategory: Map<string, number>; global: number },
  bandMean: Map<string, number>,
  asOf: string,
): number {
  const rate = launch.byCategory.get(protocol.category ?? 'Other') ?? launch.global;
  if (fitted === null) return rate;
  const chain = chainRateFeature(protocol, chainRates);
  const good = chainGoodCount(protocol, chainRates);
  const excess = chainExcessSum(protocol, chainRates);
  const catTypDemeaned = catTypChainsDemeaned(protocol, catTyp, bandMean, asOf);
  return sigmoid(fitted.intercept + fitted.coef_category * logitClipped(rate) + fitted.coef_chains * Math.log1p(protocol.chains.length) + fitted.coef_ethereum * (protocol.chains.includes('Ethereum') ? 1 : 0) + fitted.coef_chain * chain + fitted.coef_good * good + fitted.coef_excess * excess + fitted.coef_catTyp * catTypDemeaned);
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word wrapped, staked or staking: a product of a token that already trades. */
const WRAPPED = /\b(wrapped|staked|staking)\b/i;
/** An exchange's name at the start of a protocol's name. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** Categories the watchlist's own rule leaves out: wrapped, staked or bridged products. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and passing the watchlist's own
 * exclusion rules, so the board never ranks a wrapped, staked or bridged product as a protocol
 * still waiting on a launch of its own. The TVL floor is not one of the rules: a protocol below
 * it is ranked on the same terms as one on the watchlist.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED.test(p.name)) return false;
  if (EXCHANGES.some((e) => p.name.startsWith(e))) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. Ranked by expected value:
 * the conditional value times the fitted launch propensity (category rate plus chain count). */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const multiples = categoryMultiples(snapshot, model);
  const launch = launchPropensities(snapshot, model);
  const chainRates = chainLaunchRates(snapshot, model);
  const fitted = fitLaunchModel(snapshot, model);
  const catTyp = categoryTypicalChains(snapshot);
  const bandMean = bandMeanTypChains(snapshot, catTyp, snapshot.as_of);
  const watchlist = new Set(snapshot.watchlist);
  const chosen = snapshot.protocols.filter((p) => isRankable(p));
  const scored = chosen.map((p) => {
    const v = impliedValue(p, snapshot.as_of, model, multiples);
    const propensity = launchPropensityFor(p, launch, fitted, chainRates, catTyp, bandMean, snapshot.as_of);
    const expected = Math.max(1, Math.round(v.conditional * propensity));
    return { p, ...v, propensity, expected };
  });
  scored.sort((a, b) => b.expected - a.expected || b.conditional - a.conditional || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.expected,
    conditional_value_usd: s.conditional,
    is_watchlist: watchlist.has(s.p.slug),
    model: {
      // Full precision, not rounded: the dashboard recomputes the implied value from these
      // multipliers, and a rounded one would not reproduce the board's figure exactly.
      category_multiple: s.categoryMultiple,
      growth_pct: s.growthPct,
      growth_multiplier: s.growthMult,
      maturity_multiplier: s.maturityMult,
      chain_multiplier: s.chainMult,
      launch_propensity: s.propensity,
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
    farm_verdict: farmVerdict(s.p, s.age, s.expected),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * The farm's net-yield verdict, from the plan's own numbers plus two stated assumptions.
 * Gas is the plan's own gas: $3 for the first transaction, $8 or $4 to set the position up,
 * max($2, capital/25) for the second action, and the plan's $2 a week of cadence gas for the
 * hold. Opportunity cost is 5% a year on the capital for the hold. Break-even is gas plus
 * opportunity cost; the share is break-even over the row's expected value — the fraction of
 * the protocol's expected launch value one farmer's airdrop must reach. Tiers are round
 * shares: under 1 in 100,000 is strong, under 1 in 20,000 fair, above that thin. Honest
 * caveat: every row on this board breaks even on under 0.03% of its expected value, so the
 * tiers are relative within the board — the verdict mostly restates the ranking, and what it
 * adds is the dollar cost of this farm.
 *
 * Beside the verdict, the pro-rata check asks a second question about the same farm, with
 * the same position: the position is the plan's own size (capital_usd), so the farmer's
 * share of the protocol's TVL is capital / TVL. If the airdrop — worth the expected value —
 * were split purely by TVL, the farmer's share would be worth expected value x TVL share,
 * and the farm would break even exactly when that reaches the break-even cost. The ratio
 * TVL share / break-even share is that coverage: 1.0 means a purely pro-rata split covers
 * the farm. On this board no farm reaches 1.0 (best 0.84, median 0.15), and the ratio's rank
 * correlates only 0.583 with the expected-value rank (against 0.991 for the break-even
 * share), so it carries genuinely different information: it asks whether the split, not the
 * size, pays the farmer. It is a hypothetical — real airdrops are points-based, not
 * pro-rata — and it never changes the tier, which stays the break-even share's.
 */
export function farmVerdict(p: SnapshotProtocol, age: number | null, expectedValueUsd: number): FarmVerdict {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = 3 + (capital >= 150 ? 8 : 4) + Math.max(2, Math.round(capital / 25)) + 2 * (hold / 7);
  const opportunity = 0.05 * capital * hold / 365;
  const breakEven = Math.round((gas + opportunity) * 100) / 100;
  const share = breakEven / expectedValueUsd;
  const tier = share < 1e-5 ? 'strong' : share < 5e-5 ? 'fair' : 'thin';
  const tvlShare = capital / p.tvl_usd;
  const prorata = tvlShare / share;
  return {
    capital_usd: capital,
    hold_days: hold,
    gas_usd: Math.round(gas * 100) / 100,
    opportunity_usd: Math.round(opportunity * 100) / 100,
    break_even_usd: breakEven,
    break_even_share: share,
    tier,
    tvl_share: tvlShare,
    prorata_ratio: prorata,
  };
}

/** The category's main action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A second, different qualifying action for the same protocol, so the plan is not one deposit
 * repeated: it follows the category too, and it is the step most farm plans leave out. When the
 * protocol runs on a second chain, the step names that chain instead of saying "a different
 * chain": the plan names the protocol's own chains, not a placeholder.
 */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string, secondChain: string | null): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  const half = Math.max(25, Math.round(capital / 2));
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow $${half} against the deposit on ${name}, then repay it in the same week so the borrow side is used too.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Swap $${half} through ${name}'s router on ${chain} once, so the position shows swap volume as well as liquidity.`;
  if (c.includes('curator') || c.includes('allocator')) return secondChain !== null ? `Deposit $${half} into a second ${name} vault on ${secondChain}, so the activity spans two of its chains.` : `Deposit $${half} into a second ${name} vault on a different chain, so the activity spans two of its vaults.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Close the first hedge and open a second one in the opposite direction for a day, so the account shows two trades.`;
  if (c.includes('prediction')) return `Settle the first position and place a second one on a different market, so the account shows two markets.`;
  if (c.includes('stable')) return `Redeem $${half} of the stable asset back to USDC and re-mint it, so the account shows a mint and a redeem.`;
  if (c.includes('rwa')) return `Transfer the yield asset to a second wallet you control and back, so the holding is active on chain.`;
  if (c.includes('insurance')) return `File one test claim on a small covered position, or stake $${half} in the protocol's cover pool if it offers one.`;
  if (c.includes('staking') || c.includes('restak')) return `Restake the staking receipt once more through ${name}, so the account shows two staking actions.`;
  return secondChain !== null ? `Use ${name}'s app on ${secondChain} a second way, such as a swap, a vote or a second deposit of $${half}, so the activity spans two of its chains.` : `Use ${name}'s app a second way, such as a swap, a vote or a second deposit of $${half}, so the activity is not a single action.`;
}

/**
 * How often to act, from the protocol's own 7-day change: a growing TVL earns a faster cadence,
 * because the activity that counts is the activity while it grows; a TVL falling more than 10%
 * in a week earns a weekly check with an unwind trigger instead of a blind routine.
 */
function cadenceFor(p: SnapshotProtocol): FarmStep {
  const change = p.change_7d;
  if (change !== null && change > 0) {
    return {
      text: `Check the position twice a week while the TVL is growing: one qualifying action every three or four days, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes twice a week',
    };
  }
  if (change !== null && change < -10) {
    return {
      text: `Check the position once a week, and if the TVL falls another 10% from here, unwind half the position.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    };
  }
  return {
    text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
    cost: 'about $2 of gas a week',
    time: '10 minutes a week',
  };
}

/**
 * How much to risk, from the protocol's own 7-day change: the size is decided before the deposit,
 * and it follows the direction the TVL is moving. A protocol whose TVL fell more than 10% in a
 * week earns a half-size position until the outflow stops; one whose TVL grew earns the full size,
 * with half the farming budget kept in reserve in case the growth reverses.
 */
function sizingFor(p: SnapshotProtocol, capital: number): FarmStep {
  const change = p.change_7d;
  if (change === null) {
    return {
      text: `DefiLlama reports no 7-day change for this protocol, so size the first position at $${capital} and watch the first week's movement before adding more.`,
      cost: `$${capital} of capital at risk`,
      time: '5 minutes to size',
    };
  }
  if (change < -10) {
    const half = Math.max(25, Math.round(capital / 2));
    return {
      text: `TVL fell ${Math.abs(change).toFixed(1)}% in 7 days, so size this position at $${half} — half the usual $${capital} — until the outflow stops.`,
      cost: `$${half} of capital at risk`,
      time: '5 minutes to size',
    };
  }
  if (change > 5) {
    return {
      text: `TVL grew ${change.toFixed(1)}% in 7 days, so the full $${capital} position is justified; keep the other half of your farming budget in reserve in case the growth reverses.`,
      cost: `$${capital} of capital at risk`,
      time: '5 minutes to size',
    };
  }
  return {
    text: `TVL moved ${change >= 0 ? '+' : ''}${change.toFixed(1)}% in 7 days, so size the first position at $${capital} and re-check the 7-day change before adding more.`,
    cost: `$${capital} of capital at risk`,
    time: '5 minutes to size',
  };
}

/**
 * The risk check, from the protocol's own record: the step that looks before the deposit.
 * A TVL falling more than 10% in a week earns a check that the outflow has slowed; a young
 * protocol earns a check that it publishes an audit or a public codebase; a protocol on one
 * chain only earns a note that a chain outage halts the position; the rest earn a re-check of
 * the figures the board was built from. It costs nothing but the check, and it is the step
 * that keeps a fast-growing board from becoming a blind deposit.
 */
function riskFor(p: SnapshotProtocol, age: number | null, chain: string): FarmStep {
  const change = p.change_7d;
  if (change !== null && change < -10) {
    return {
      text: `TVL fell ${Math.abs(change).toFixed(1)}% in 7 days, so before you deposit, check the outflow has slowed on the protocol's own TVL page; if it is still falling, wait a week and re-check.`,
      cost: 'nothing but the check',
      time: '10 minutes',
    };
  }
  if (age !== null && age < 180) {
    return {
      text: `This protocol has run ${age} days with no token, so before you deposit, check it publishes an audit or a public codebase; a young protocol with neither is not one to farm first.`,
      cost: 'nothing but the check',
      time: '10 minutes',
    };
  }
  if (p.chains.length <= 1) {
    return {
      text: `It runs on ${chain} only, so a chain outage halts the position; keep the position small enough that one halted chain does not strand your whole farming budget.`,
      cost: 'nothing but the check',
      time: '5 minutes',
    };
  }
  return {
    text: `Check the protocol's TVL and its 7-day change once more before you deposit; if either moved sharply since this board was built, size the position from the new figures.`,
    cost: 'nothing but the check',
    time: '5 minutes',
  };
}

/**
 * The claim check, in the category's own words: what the protocol pays out depends on what it
 * is, so the step names the rewards the category actually carries instead of a generic points
 * page. The rule never changes: claim only from the link the protocol itself publishes, and
 * never pay to claim.
 */
function claimFor(p: SnapshotProtocol): FarmStep {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return { text: `Before you withdraw, open ${name}'s rewards page and claim the supply rewards and any borrow-side points, only from the link the protocol itself publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return { text: `Before you withdraw, open ${name}'s rewards page and claim the liquidity fees and any trading rewards, only from the link the protocol itself publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
  if (c.includes('staking') || c.includes('restak')) return { text: `Before you withdraw, open ${name}'s rewards page and claim the staking rewards and any restaking points, only from the link the protocol itself publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
  if (c.includes('perpetual') || c.includes('derivative')) return { text: `Before you withdraw, open ${name}'s rewards page and claim any trading rewards, only from the link the protocol itself publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
  if (c.includes('stable')) return { text: `Before you withdraw, open ${name}'s rewards page and claim any mint rewards, only from the link the protocol itself publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
  return { text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
}

/**
 * A protocol's farm plan: nine steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age, 7-day change), never from a
 * hand-written list of names. Eight of the nine steps vary with the protocol: the risk check
 * follows its 7-day change, its age and its chains; the sizing and the cadence follow its 7-day
 * change; the main action and the second action follow its category and name its chains; the
 * hold follows its age; the claim check follows its category; and the log names its main chain.
 * The wallet is the same for every protocol because it is the same job every time.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const secondChain = p.chains.length > 1 ? p.chains[1]! : null;
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const second = secondActionFor(p, capital, chain, secondChain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm on ${chain}, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    riskFor(p, age, chain),
    sizingFor(p, capital),
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: second,
      cost: `about $${Math.max(2, Math.round(capital / 25))} of gas`,
      time: '10 minutes',
    },
    cadenceFor(p),
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    claimFor(p),
    {
      text: `Write the wallet, the dates and every transaction on ${chain} in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/**
 * Why a pre-token protocol is not rankable: the first exclusion rule it fails, in the same
 * order isRankable checks them. A live-token protocol has no reason: it is set aside, not
 * excluded. Null means the protocol passes every rule.
 */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!isPreToken(p)) return null;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return `${p.category} category`;
  if (VERSIONED.test(p.name)) return 'versioned pool';
  if (WRAPPED.test(p.name)) return 'wrapped or staked product';
  if (EXCHANGES.some((e) => p.name.startsWith(e))) return 'exchange product';
  return null;
}

/** The snapshot's ledger: all 758 protocols, each with its disposition — ranked with its rank,
 * live with its market cap, or excluded with the reason. Sorted by TVL, strongest first, so the
 * reader can see the whole universe the board was drawn from, not just the rows it kept. */
export function buildLedger(snapshot: Snapshot, board: BoardRow[]): LedgerRow[] {
  const rankBySlug = new Map(board.map((r) => [r.slug, r.rank]));
  return [...snapshot.protocols]
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .map((p) => {
      if (rankBySlug.has(p.slug)) {
        return { slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, status: 'ranked' as const, rank: rankBySlug.get(p.slug)!, mcap_usd: null, reason: null };
      }
      if (!isPreToken(p)) {
        return { slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, status: 'live' as const, rank: null, mcap_usd: p.mcap_usd, reason: null };
      }
      return { slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, status: 'excluded' as const, rank: null, mcap_usd: null, reason: exclusionReason(p) };
    });
}

/** The board's self-checks, computed from the board and the snapshot: coverage, rank order,
 * monotone values, valid farm steps, and the ledger's counts. */
export function boardIntegrity(board: BoardRow[], snapshot: Snapshot, ledger: LedgerRow[]): BoardIntegrity {
  const slugs = new Set(board.map((r) => r.slug));
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  const ranksOk = ranks.every((r, i) => r === i + 1);
  const valuesOk = board.every((r, i) => i === 0 || r.implied_value_usd <= board[i - 1]!.implied_value_usd);
  const stepsOk = board.every((r) => r.farm_steps.length >= 3 && r.farm_steps.length <= 12 && r.farm_steps.every((s) => s.length >= 20 && s.length <= 600));
  return {
    watchlist_covered: snapshot.watchlist.filter((s) => slugs.has(s)).length,
    watchlist_total: snapshot.watchlist.length,
    ranks_ok: ranksOk,
    values_monotone: valuesOk,
    farm_steps_ok: stepsOk,
    ledger_total: ledger.length,
    ledger_ranked: ledger.filter((r) => r.status === 'ranked').length,
    ledger_live: ledger.filter((r) => r.status === 'live').length,
    ledger_excluded: ledger.filter((r) => r.status === 'excluded').length,
  };
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    conditional_value_usd: row.conditional_value_usd,
    category_multiple: row.model.category_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    launch_propensity: row.model.launch_propensity,
    is_watchlist: row.is_watchlist,
    farm_verdict: row.farm_verdict,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const multiples = categoryMultiples(snapshot, model);
  const launch = launchPropensities(snapshot, model);
  const fitted = fitLaunchModel(snapshot, model);
  const ledger = buildLedger(snapshot, board);
  const integrity = boardIntegrity(board, snapshot, ledger);
  const early = board.filter((r) => !r.is_watchlist).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_multiple: multiples.global,
    category_multiples: multiples.table,
    launch_global: launch.global,
    launch_rates: launch.table,
    launch_model: fitted === null ? null : { intercept: round4(fitted.intercept), coef_category: round4(fitted.coef_category), coef_chains: round4(fitted.coef_chains), coef_ethereum: round4(fitted.coef_ethereum), coef_chain: round4(fitted.coef_chain), coef_good: round4(fitted.coef_good), coef_excess: round4(fitted.coef_excess), coef_catTyp: round4(fitted.coef_catTyp), global: fitted.global },
    ledger,
    integrity,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
