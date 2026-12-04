[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/CerCat/tiny-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/CerCat/tiny-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Radar

A token launch radar for the [make.fun bounty](https://make.fun/bounty/token-radar-01)
"Build the best token launch radar". It reads a sealed DefiLlama snapshot
(758 protocols, 40 on the watchlist), ranks every pre-token protocol by the
implied value its TVL would carry at the market's own multiple for its
category, and hands in a static dashboard with a farm plan for each one.

## The board

- **198 ranked protocols**: the 40 on the watchlist, plus 158 early finds
  that qualify under the watchlist's own rules below the $50M TVL floor.
  Live-token protocols (24) are set aside on their own tab, priced by the
  market, never by the model.
- **Implied value** follows only from the snapshot's own figures:

  `implied = TVL x category multiple x growth x maturity x breadth`

  - *category multiple*: the median market-cap / TVL ratio of the
    live-token protocols in the category, winsorized at 3.0x, shrunk toward
    the global median with a prior of 8, clamped to [0.05, 1.0]. A category
    with no live protocol takes the global median.
  - *growth*: `1 + clamp(change_7d, -50, 100) / 100 x 0.5`
  - *maturity*: `0.6 + min(age_days, 1095) / 1095 x 0.4` (age unknown: 365)
  - *breadth*: `1 + 0.01 x min(chains, 8)`

  No protocol name is ever special-cased: the same function scores every
  row, and the category multiples are computed from the snapshot at run
  time.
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

## The dashboard

A static page, no framework and no network: `dashboard/index.html`,
`dashboard/app.css` and `dashboard/app.js` read `data.js`, written from the
same board. It sorts and filters the board, opens a detail view per
protocol, and recomputes each protocol's implied value and farm plan from
its own record, so the page and the board can be checked against each
other. The model panel shows the derivation: every category's live count,
median ratio and multiple used.

## Usage

Node 22 or later, standard library only. Outside the grader's container,
`MAKEFUN_OUTPUT_DIR` stands in for `/output`:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>

The program writes `board.json`, `data.js`, the dashboard, the screenshots
and `dossier.json` (via the vendored `makefun-board.ts`) into the output
directory.

## License

MIT
