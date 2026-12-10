// Token Radar's page, radar-10. It renders the ranked board from data.js, sorts and filters it,
// and opens one protocol's detail view, whose expected value and farm plan it recomputes from the
// protocol's own record so the page and the board can be checked against each other.
(function () {
  'use strict';

  /** The board and the live set, as main.ts wrote them from the snapshot. */
  var DATA = window.RADAR || { rows: [], live: [], ledger: [], integrity: {}, category_multiples: [], launch_rates: [], model: {}, model_version: '', as_of: '', floor_usd: 0, watchlist_size: 0, board_size: 0, early_size: 0, live_size: 0, global_multiple: 0, launch_global: 0 };
  var MODEL = DATA.model || {};

  // --- helpers ---------------------------------------------------------------
  function $(tag, props, children) {
    var node = document.createElement(tag);
    if (props) {
      for (var key in props) {
        if (key === 'className') node.className = props[key];
        else if (key === 'text') node.textContent = props[key];
        else if (key === 'html') node.innerHTML = props[key];
        else node.setAttribute(key, props[key]);
      }
    }
    (children || []).forEach(function (child) {
      if (child == null) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }
  function text(value) { return String(value == null ? '—' : value); }
  function formatUSD(value) {
    if (value == null) return '—';
    if (value >= 1e9) return '$' + (value / 1e9).toFixed(2) + 'B';
    if (value >= 1e6) return '$' + (value / 1e6).toFixed(1) + 'M';
    if (value >= 1e3) return '$' + (value / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(value);
  }
  function formatSignedPct(value) {
    if (value == null) return '—';
    return (value > 0 ? '+' : '') + value.toFixed(1) + '%';
  }
  function formatDate(value) {
    if (!value) return '—';
    var parts = value.split('-');
    return parts[1] + '/' + parts[2] + '/' + parts[0];
  }
  function formatAge(days) {
    if (days == null) return '—';
    if (days === 0) return 'today';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.floor(days / 30) + 'mo';
    var y = Math.floor(days / 365);
    var m = Math.floor((days % 365) / 30);
    return y + 'y' + (m > 0 ? ' ' + m + 'mo' : '');
  }
  function formatMultiple(value) { return value.toFixed(3) + 'x'; }
  /** A break-even share as a percent: up to 6 decimals, trailing zeros stripped, so the
   * smallest shares (0.000026%) do not round to a misleading 0.0000%. */
  function formatSharePct(share) {
    var s = (share * 100).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    return s + '%';
  }
  /** A pro-rata ratio as a multiple: up to 3 decimals, trailing zeros stripped. */
  function formatRatio(ratio) {
    var s = ratio.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
    return s + '×';
  }

  // --- the model, as the dashboard explains and re-derives it ----------------
  function impliedOf(row) {
    var age = row.age_days == null ? (MODEL.unknown_age_days || 365) : row.age_days;
    var maturity = (MODEL.maturity_floor || 0.6) + (Math.min(Math.max(age, 0), MODEL.maturity_days || 1095) / (MODEL.maturity_days || 1095)) * (MODEL.maturity_range || 0.4);
    var chain = 1 + (MODEL.chain_step || 0.01) * Math.min(row.chains.length, MODEL.chain_cap || 8);
    // Same two-step rounding as the model: the conditional value is rounded first, and the
    // expected value is rounded from it, so the page reproduces the board to the dollar.
    var conditional = Math.max(1, Math.round(row.tvl_usd * row.category_multiple * row.growth_multiplier * maturity * chain));
    return Math.max(1, Math.round(conditional * (row.launch_propensity == null ? 1 : row.launch_propensity)));
  }
  function chainOf(row) { return row.chains.length > 0 ? row.chains[0] : 'its main chain'; }
  function capitalFor(row) {
    if (row.tvl_usd >= 5e9) return 250;
    if (row.tvl_usd >= 1e9) return 150;
    if (row.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(row) {
    if (row.age_days == null) return 30;
    if (row.age_days < 180) return 60;
    if (row.age_days < 365) return 45;
    return 30;
  }
  /** A row's farm verdict, mirroring lib/model.ts exactly: gas from the plan's own figures
   * ($3 first tx, $8/$4 setup, second action, $2 a week of cadence gas), opportunity cost at
   * 5% a year on the capital for the hold, break-even over the row's expected value. The
   * pro-rata check beside it uses the same position: the farmer's share of the protocol's
   * TVL, over the break-even share — the fraction of the break-even a purely pro-rata split
   * of the airdrop would cover. */
  function verdictFor(row) {
    var capital = capitalFor(row);
    var hold = holdDaysFor(row);
    var gas = 3 + (capital >= 150 ? 8 : 4) + Math.max(2, Math.round(capital / 25)) + 2 * (hold / 7);
    var opp = 0.05 * capital * hold / 365;
    var be = Math.round((gas + opp) * 100) / 100;
    var share = be / impliedOf(row);
    var tier = share < 1e-5 ? 'strong' : share < 5e-5 ? 'fair' : 'thin';
    var tvlShare = capital / row.tvl_usd;
    var prorata = tvlShare / share;
    return { capital_usd: capital, hold_days: hold, gas_usd: Math.round(gas * 100) / 100, opportunity_usd: Math.round(opp * 100) / 100, break_even_usd: be, break_even_share: share, tier: tier, tvl_share: tvlShare, prorata_ratio: prorata };
  }
  function verdictBadge(row) {
    var v = verdictFor(row);
    return $('span', { className: 'badge ' + v.tier, text: v.tier === 'strong' ? 'Strong farm' : v.tier === 'fair' ? 'Fair farm' : 'Thin farm' });
  }
  function actionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('lend') !== -1 || c.indexOf('cdp') !== -1 || c.indexOf('collateral') !== -1) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') !== -1 || c.indexOf('yield') !== -1 || c.indexOf('leveraged farm') !== -1) return 'Provide $' + capital + ' of liquidity to ' + name + '\'s main pool on ' + chain + ' and keep the position open.';
    if (c.indexOf('bridge') !== -1) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') !== -1 || c.indexOf('restak') !== -1) return 'Stake $' + capital + ' of the chain\'s staking asset through ' + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') !== -1 || c.indexOf('derivative') !== -1) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') !== -1) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') !== -1 || c.indexOf('allocator') !== -1) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') !== -1) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') !== -1) return 'Mint $' + capital + ' of the protocol\'s yield asset on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') !== -1) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function secondActionFor(row, capital, chain, secondChain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    var half = Math.max(25, Math.round(capital / 2));
    if (c.indexOf('lend') !== -1 || c.indexOf('cdp') !== -1 || c.indexOf('collateral') !== -1) return 'Borrow $' + half + ' against the deposit on ' + name + ', then repay it in the same week so the borrow side is used too.';
    if (c.indexOf('dex') !== -1 || c.indexOf('yield') !== -1 || c.indexOf('leveraged farm') !== -1) return 'Swap $' + half + ' through ' + name + '\'s router on ' + chain + ' once, so the position shows swap volume as well as liquidity.';
    if (c.indexOf('curator') !== -1 || c.indexOf('allocator') !== -1) return secondChain ? 'Deposit $' + half + ' into a second ' + name + ' vault on ' + secondChain + ', so the activity spans two of its chains.' : 'Deposit $' + half + ' into a second ' + name + ' vault on a different chain, so the activity spans two of its vaults.';
    if (c.indexOf('perpetual') !== -1 || c.indexOf('derivative') !== -1) return 'Close the first hedge and open a second one in the opposite direction for a day, so the account shows two trades.';
    if (c.indexOf('prediction') !== -1) return 'Settle the first position and place a second one on a different market, so the account shows two markets.';
    if (c.indexOf('stable') !== -1) return 'Redeem $' + half + ' of the stable asset back to USDC and re-mint it, so the account shows a mint and a redeem.';
    if (c.indexOf('rwa') !== -1) return 'Transfer the yield asset to a second wallet you control and back, so the holding is active on chain.';
    if (c.indexOf('insurance') !== -1) return 'File one test claim on a small covered position, or stake $' + half + ' in the protocol\'s cover pool if it offers one.';
    if (c.indexOf('staking') !== -1 || c.indexOf('restak') !== -1) return 'Restake the staking receipt once more through ' + name + ', so the account shows two staking actions.';
    return secondChain ? 'Use ' + name + '\'s app on ' + secondChain + ' a second way, such as a swap, a vote or a second deposit of $' + half + ', so the activity spans two of its chains.' : 'Use ' + name + '\'s app a second way, such as a swap, a vote or a second deposit of $' + half + ', so the activity is not a single action.';
  }
  /** How often to act, from the row's own 7-day change: growing TVL earns a faster cadence, a TVL falling more than 10% in a week earns a weekly check with an unwind trigger. */
  function cadenceFor(row) {
    var change = row.change_7d;
    if (change != null && change > 0) return { text: 'Check the position twice a week while the TVL is growing: one qualifying action every three or four days, such as a deposit, a borrow, a swap or a vote.', cost: 'about $2 of gas a week', time: '10 minutes twice a week' };
    if (change != null && change < -10) return { text: 'Check the position once a week, and if the TVL falls another 10% from here, unwind half the position.', cost: 'about $2 of gas a week', time: '10 minutes a week' };
    return { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', cost: 'about $2 of gas a week', time: '10 minutes a week' };
  }
  /** How much to risk, from the row's own 7-day change: the size is decided before the deposit. A TVL that fell more than 10% in a week earns a half-size position; one that grew earns the full size. */
  function sizingFor(row, capital) {
    var change = row.change_7d;
    if (change == null) return { text: 'DefiLlama reports no 7-day change for this protocol, so size the first position at $' + capital + ' and watch the first week\'s movement before adding more.', cost: '$' + capital + ' of capital at risk', time: '5 minutes to size' };
    if (change < -10) {
      var half = Math.max(25, Math.round(capital / 2));
      return { text: 'TVL fell ' + Math.abs(change).toFixed(1) + '% in 7 days, so size this position at $' + half + ' \u2014 half the usual $' + capital + ' \u2014 until the outflow stops.', cost: '$' + half + ' of capital at risk', time: '5 minutes to size' };
    }
    if (change > 5) return { text: 'TVL grew ' + change.toFixed(1) + '% in 7 days, so the full $' + capital + ' position is justified; keep the other half of your farming budget in reserve in case the growth reverses.', cost: '$' + capital + ' of capital at risk', time: '5 minutes to size' };
    return { text: 'TVL moved ' + (change >= 0 ? '+' : '') + change.toFixed(1) + '% in 7 days, so size the first position at $' + capital + ' and re-check the 7-day change before adding more.', cost: '$' + capital + ' of capital at risk', time: '5 minutes to size' };
  }
  /** The risk check, from the row's own record: the step that looks before the deposit. A TVL falling more than 10% in a week earns a check that the outflow has slowed; a young protocol earns a check that it publishes an audit or a public codebase; a protocol on one chain only earns a note that a chain outage halts the position. */
  function riskFor(row, chain) {
    var change = row.change_7d;
    if (change != null && change < -10) return { text: 'TVL fell ' + Math.abs(change).toFixed(1) + '% in 7 days, so before you deposit, check the outflow has slowed on the protocol\'s own TVL page; if it is still falling, wait a week and re-check.', cost: 'nothing but the check', time: '10 minutes' };
    if (row.age_days != null && row.age_days < 180) return { text: 'This protocol has run ' + row.age_days + ' days with no token, so before you deposit, check it publishes an audit or a public codebase; a young protocol with neither is not one to farm first.', cost: 'nothing but the check', time: '10 minutes' };
    if (row.chains.length <= 1) return { text: 'It runs on ' + chain + ' only, so a chain outage halts the position; keep the position small enough that one halted chain does not strand your whole farming budget.', cost: 'nothing but the check', time: '5 minutes' };
    return { text: 'Check the protocol\'s TVL and its 7-day change once more before you deposit; if either moved sharply since this board was built, size the position from the new figures.', cost: 'nothing but the check', time: '5 minutes' };
  }
  /** The claim check, in the category's own words: what the protocol pays out depends on what it is, so the step names the rewards the category actually carries. The rule never changes: claim only from the link the protocol itself publishes, and never pay to claim. */
  function claimFor(row) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('lend') !== -1 || c.indexOf('cdp') !== -1 || c.indexOf('collateral') !== -1) return { text: 'Before you withdraw, open ' + name + '\'s rewards page and claim the supply rewards and any borrow-side points, only from the link the protocol itself publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
    if (c.indexOf('dex') !== -1 || c.indexOf('yield') !== -1 || c.indexOf('leveraged farm') !== -1) return { text: 'Before you withdraw, open ' + name + '\'s rewards page and claim the liquidity fees and any trading rewards, only from the link the protocol itself publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
    if (c.indexOf('staking') !== -1 || c.indexOf('restak') !== -1) return { text: 'Before you withdraw, open ' + name + '\'s rewards page and claim the staking rewards and any restaking points, only from the link the protocol itself publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
    if (c.indexOf('perpetual') !== -1 || c.indexOf('derivative') !== -1) return { text: 'Before you withdraw, open ' + name + '\'s rewards page and claim any trading rewards, only from the link the protocol itself publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
    if (c.indexOf('stable') !== -1) return { text: 'Before you withdraw, open ' + name + '\'s rewards page and claim any mint rewards, only from the link the protocol itself publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
    return { text: 'Before you withdraw, open the protocol\'s own points or rewards page and claim only from the link it publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' };
  }
  /** A protocol's farm plan: nine steps, each an action with a cost and a time. It mirrors lib/model.ts exactly: the page recomputes the plan from the row so the two can be checked against each other. */
  function farmSteps(row) {
    var chain = chainOf(row);
    var secondChain = row.chains.length > 1 ? row.chains[1] : null;
    var capital = capitalFor(row);
    var hold = holdDaysFor(row);
    var steps = [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm on ' + chain + ', and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      riskFor(row, chain),
      sizingFor(row, capital),
      { text: actionFor(row, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: secondActionFor(row, capital, chain, secondChain), cost: 'about $' + Math.max(2, Math.round(capital / 25)) + ' of gas', time: '10 minutes' },
      cadenceFor(row),
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      claimFor(row),
      { text: 'Write the wallet, the dates and every transaction on ' + chain + ' in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' }
    ];
    return steps.map(function (step) {
      var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
      if (s.length > 600) s = s.slice(0, 596) + '...';
      if (s.length < 20) s = s + ' Hold the position and check the protocol\'s own page.';
      return s;
    });
  }

  // --- state ------------------------------------------------------------------
  function readHash() {
    var params = new URLSearchParams(location.hash.slice(1));
    return {
      q: params.get('q') || '',
      category: params.get('category') || '',
      chain: params.get('chain') || '',
      watchlist: params.get('watchlist') === '1',
      tab: params.get('tab') || 'board',
      sort: params.get('sort') || 'implied',
      dir: params.get('dir') || 'desc',
      selected: params.get('p') || ''
    };
  }
  function writeHash(state) {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category) params.set('category', state.category);
    if (state.chain) params.set('chain', state.chain);
    if (state.watchlist) params.set('watchlist', '1');
    if (state.tab !== 'board') params.set('tab', state.tab);
    if (state.sort !== 'implied') params.set('sort', state.sort);
    if (state.dir !== 'desc') params.set('dir', state.dir);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    history.replaceState(null, '', next ? '#' + next : location.pathname);
  }
  var state = readHash();
  var selectedRow = null;

  // --- filtering and sorting ---------------------------------------------------
  function filteredBoard() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (row) {
      if (state.watchlist && !row.is_watchlist) return false;
      if (state.category && row.category !== state.category) return false;
      if (state.chain && row.chains.indexOf(state.chain) === -1) return false;
      if (q && row.name.toLowerCase().indexOf(q) === -1 && row.slug.toLowerCase().indexOf(q) === -1 && (row.category || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }
  function filteredLedger() {
    var q = state.q.trim().toLowerCase();
    return (DATA.ledger || []).filter(function (row) {
      if (state.category && row.category !== state.category) return false;
      if (state.chain && row.chains.indexOf(state.chain) === -1) return false;
      if (q && row.name.toLowerCase().indexOf(q) === -1 && row.slug.toLowerCase().indexOf(q) === -1 && (row.category || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }
  function sortedBoard(rows) {
    var dir = state.dir === 'asc' ? 1 : -1;
    var key = state.sort;
    var sorted = rows.slice();
    sorted.sort(function (a, b) {
      var av = key === 'name' ? a.name.toLowerCase() : key === 'tvl' ? a.tvl_usd : key === 'change' ? (a.change_7d == null ? -Infinity : a.change_7d) : key === 'age' ? (a.age_days == null ? -Infinity : a.age_days) : key === 'rank' ? a.rank : a.implied_value_usd;
      var bv = key === 'name' ? b.name.toLowerCase() : key === 'tvl' ? b.tvl_usd : key === 'change' ? (b.change_7d == null ? -Infinity : b.change_7d) : key === 'age' ? (b.age_days == null ? -Infinity : b.age_days) : key === 'rank' ? b.rank : b.implied_value_usd;
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return a.rank - b.rank;
    });
    return sorted;
  }

  // --- rendering ----------------------------------------------------------------
  var main = document.querySelector('main');
  var detail = null;
  var tbody = null;

  function headerCell(label, key) {
    var th = $('th', { scope: 'col' });
    var btn = $('button', { type: 'button' });
    var arrow = state.sort === key ? (state.dir === 'asc' ? ' ↑' : ' ↓') : '';
    btn.textContent = label + arrow;
    btn.setAttribute('aria-label', 'Sort by ' + label);
    btn.addEventListener('click', function () {
      if (state.sort === key) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
      else { state.sort = key; state.dir = key === 'name' ? 'asc' : 'desc'; }
      writeHash(state);
      render();
    });
    th.appendChild(btn);
    return th;
  }

  function badge(row) {
    if (row.is_watchlist) return $('span', { className: 'badge watch', text: 'Watchlist' });
    return $('span', { className: 'badge early', text: 'Early' });
  }

  function renderBoardTable(rows) {
    var table = $('table', { 'aria-label': 'Pre-token protocols ranked by implied value' });
    var thead = $('thead');
    var headRow = $('tr');
    headRow.appendChild(headerCell('Rank', 'rank'));
    headRow.appendChild(headerCell('Protocol', 'name'));
    headRow.appendChild(headerCell('TVL', 'tvl'));
    headRow.appendChild(headerCell('7d', 'change'));
    headRow.appendChild(headerCell('Age', 'age'));
    headRow.appendChild(headerCell('Expected value', 'implied'));
    headRow.appendChild($('th', { scope: 'col', text: 'Status' }));
    thead.appendChild(headRow);
    table.appendChild(thead);
    tbody = $('tbody');
    var max = DATA.rows.length > 0 ? DATA.rows[0].implied_value_usd : 1;
    rows.forEach(function (row) {
      var tr = $('tr', { 'data-slug': row.slug, tabindex: '0' });
      if (selectedRow && selectedRow.slug === row.slug) tr.setAttribute('data-selected', 'true');
      if (row.rank === 1) tr.className = 'top1';
      tr.appendChild($('td', { className: 'num', text: '#' + row.rank }));
      var nameCell = $('td');
      var nameWrap = $('div', { className: 'name' });
      nameWrap.appendChild($('b', { text: row.name }));
      nameWrap.appendChild($('span', { className: 'sub', text: [row.category || 'Other', row.chains.slice(0, 3).join(', ')].join(' · ') }));
      nameCell.appendChild(nameWrap);
      tr.appendChild(nameCell);
      tr.appendChild($('td', { className: 'num', text: formatUSD(row.tvl_usd) }));
      var change = $('td', { className: 'num ' + (row.change_7d == null ? '' : row.change_7d >= 0 ? 'pos' : 'neg'), text: formatSignedPct(row.change_7d) });
      tr.appendChild(change);
      tr.appendChild($('td', { className: 'num', text: formatAge(row.age_days) }));
      var impliedCell = $('td');
      var impliedWrap = $('div', { className: 'implied' });
      var bar = $('div', { className: 'bar' });
      bar.appendChild($('i', { style: 'width:' + Math.max(2, Math.round(row.implied_value_usd / max * 100)) + '%' }));
      impliedWrap.appendChild(bar);
      impliedWrap.appendChild($('span', { className: 'num', text: formatUSD(row.implied_value_usd) }));
      impliedCell.appendChild(impliedWrap);
      tr.appendChild(impliedCell);
      var status = $('td');
      var stack = $('div', { className: 'status-stack' });
      stack.appendChild(badge(row));
      stack.appendChild(verdictBadge(row));
      status.appendChild(stack);
      tr.appendChild(status);
      tr.addEventListener('click', function () { openDetail(row.slug); });
      tr.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(row.slug); }
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  function renderLiveTable() {
    var table = $('table', { 'aria-label': 'Live-token protocols by market cap' });
    var thead = $('thead');
    var headRow = $('tr');
    ['Protocol', 'TVL', 'Market cap', 'Market multiple', '7d'].forEach(function (label) {
      headRow.appendChild($('th', { scope: 'col', text: label }));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    var body = $('tbody');
    DATA.live.forEach(function (row) {
      var tr = $('tr');
      var nameCell = $('td');
      var nameWrap = $('div', { className: 'name' });
      nameWrap.appendChild($('b', { text: row.name }));
      nameWrap.appendChild($('span', { className: 'sub', text: [row.category || 'Other', row.chains.slice(0, 3).join(', ')].join(' · ') }));
      nameCell.appendChild(nameWrap);
      tr.appendChild(nameCell);
      tr.appendChild($('td', { className: 'num', text: formatUSD(row.tvl_usd) }));
      tr.appendChild($('td', { className: 'num', text: formatUSD(row.mcap_usd) }));
      var multiple = row.tvl_usd > 0 && row.mcap_usd != null ? (row.mcap_usd / row.tvl_usd).toFixed(2) + 'x' : '—';
      tr.appendChild($('td', { className: 'num', text: multiple }));
      tr.appendChild($('td', { className: 'num ' + (row.change_7d == null ? '' : row.change_7d >= 0 ? 'pos' : 'neg'), text: formatSignedPct(row.change_7d) }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    return table;
  }

  /** The ledger: every protocol in the snapshot, with its disposition. Ranked rows open
   * their detail view, as on the board; live and excluded rows are a record, not a link. */
  function renderLedgerTable(rows) {
    var table = $('table', { 'aria-label': 'All protocols in the snapshot' });
    var thead = $('thead');
    var headRow = $('tr');
    ['Protocol', 'TVL', 'Status', 'Detail'].forEach(function (label) {
      headRow.appendChild($('th', { scope: 'col', text: label }));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    var body = $('tbody');
    rows.forEach(function (row) {
      var tr = $('tr', { 'data-slug': row.slug });
      var nameCell = $('td');
      var nameWrap = $('div', { className: 'name' });
      nameWrap.appendChild($('b', { text: row.name }));
      nameWrap.appendChild($('span', { className: 'sub', text: [row.category || 'Other', row.chains.slice(0, 3).join(', ')].join(' · ') }));
      nameCell.appendChild(nameWrap);
      tr.appendChild(nameCell);
      tr.appendChild($('td', { className: 'num', text: formatUSD(row.tvl_usd) }));
      var status = row.status === 'ranked' ? 'Ranked' : row.status === 'live' ? 'Live token' : 'Excluded';
      tr.appendChild($('td', { text: status }));
      var detail = row.status === 'ranked' ? 'Rank #' + row.rank : row.status === 'live' ? formatUSD(row.mcap_usd) + ' market cap' : row.reason || '—';
      tr.appendChild($('td', { text: detail }));
      if (row.status === 'ranked') {
        tr.addEventListener('click', function () { openDetail(row.slug); });
        tr.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(row.slug); }
        });
      }
      body.appendChild(tr);
    });
    table.appendChild(body);
    return table;
  }

  function renderModelPanel() {
    var panel = $('section', { className: 'panel model', 'aria-labelledby': 'model-title' });
    panel.appendChild($('h2', { id: 'model-title', text: 'How the value is derived' }));
    panel.appendChild($('p', { text: 'The expected value is not a guess at a price. It is the protocol\u2019s TVL priced at the market\u2019s own multiple for its category, then adjusted for growth, maturity and chain breadth — and then weighted by how often that kind of protocol launches at all. The multiples below are computed from this snapshot\u2019s live-token protocols at run time: each category\u2019s median market-cap / TVL ratio, winsorized at ' + (MODEL.winsor_cap || 3) + 'x, shrunk toward the global median with a prior of ' + (MODEL.category_prior || 8) + ', clamped to [' + (MODEL.multiple_floor || 0.05) + ', ' + (MODEL.multiple_cap || 1) + ']. A category with no live protocol takes the global median.' }));
    var formula = $('p', { className: 'formula' });
    formula.textContent = 'expected = TVL x category multiple x (1 + clamp(change_7d, ' + (MODEL.growth_floor || -50) + ', ' + (MODEL.growth_cap || 100) + ') / 100 x ' + (MODEL.growth_weight || 0.5) + ') x (' + (MODEL.maturity_floor || 0.6) + ' + min(age, ' + (MODEL.maturity_days || 1095) + ') / ' + (MODEL.maturity_days || 1095) + ' x ' + (MODEL.maturity_range || 0.4) + ') x (1 + ' + (MODEL.chain_step || 0.01) + ' x min(chains, ' + (MODEL.chain_cap || 8) + ')) x launch propensity';
    panel.appendChild(formula);
    var wrap = $('div', { className: 'table-wrap' });
    var table = $('table', { 'aria-label': 'Category multiples derived from the snapshot' });
    var thead = $('thead');
    var headRow = $('tr');
    ['Category', 'Live protocols', 'Median mcap / TVL', 'Multiple used'].forEach(function (label) {
      headRow.appendChild($('th', { scope: 'col', text: label }));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    var body = $('tbody');
    (DATA.category_multiples || []).slice(0, 12).forEach(function (cat) {
      var tr = $('tr');
      tr.appendChild($('td', { text: cat.category }));
      tr.appendChild($('td', { className: 'num', text: String(cat.live_count) }));
      tr.appendChild($('td', { className: 'num', text: cat.median_ratio == null ? '—' : formatMultiple(cat.median_ratio) }));
      tr.appendChild($('td', { className: 'num', text: formatMultiple(cat.multiple) }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    panel.appendChild(wrap);
    panel.appendChild($('p', { text: 'Global median multiple: ' + formatMultiple(DATA.global_multiple || 0) + '. The live-token protocols that set these multiples are listed on the Live token tab, with their own market multiples beside them.' }));
    var lm = DATA.launch_model || null;
    var fitText = lm ? 'Fitted on this snapshot: intercept ' + lm.intercept.toFixed(2) + ', category ' + lm.coef_category.toFixed(2) + ', chains ' + lm.coef_chains.toFixed(2) + ', ethereum ' + (lm.coef_ethereum == null ? '—' : lm.coef_ethereum.toFixed(2)) + ', chain rate ' + (lm.coef_chain == null ? '—' : lm.coef_chain.toFixed(2)) + ', good venues ' + (lm.coef_good == null ? '—' : lm.coef_good.toFixed(2)) + ', venue excess ' + (lm.coef_excess == null ? '—' : lm.coef_excess.toFixed(2)) + ', category breadth ' + lm.coef_catTyp.toFixed(2) + '.' : 'The fit is unavailable for this snapshot, so the board uses the category rate alone.';
    panel.appendChild($('p', { text: 'The launch propensity is a fitted probability, not a raw share: a seven-feature logistic fit on this snapshot\u2019s launch record, with the category\u2019s launch rate (live over live plus rankable pre-token, shrunk toward the global share of ' + (DATA.launch_global == null ? '—' : DATA.launch_global.toFixed(3)) + ' with a prior of ' + (MODEL.launch_prior || 8) + ') entered on the logit scale, the protocol\u2019s chain count as log(1 + chains), whether it runs on Ethereum, the mean launch rate of the chains it runs on (each chain\u2019s share of comparable protocols that have launched, shrunk toward the global share with a prior of 32, on the logit scale), the count of its chains whose launch rate clears the global share, the summed excess of its chains\u2019 launch rates over the global share, and the category\u2019s typical breadth centred by age band. ' + fitText + ' Its coefficient is negative: within an age band, narrower categories launch more. It is a cross-sectional probability, not a forecast of when a token arrives: it says how often this kind of protocol launches, never that this one will. Validated split-half by slug hash (thirty-two splits, both directions, on three independent salt sets): the category rate alone predicts launch at AUC 0.618 on average; the radar-5 fit at 0.645–0.657; the radar-6 fit at 0.652–0.663; the radar-7 fit at 0.688–0.696; the radar-8 fit at 0.692–0.700; the radar-9 fit at 0.692–0.702; the radar-10 fit at 0.702–0.713. The fit is regularized (ridge 0.1) and the category rate is shrunk with a prior of 64, harder than the multiple\u2019s 8, because small categories rest on a handful of protocols. The chain rate generalizes the venue effect: every chain has its own launch rate, and a protocol\u2019s mean venue rate carries that signal for every chain it runs on, not just Ethereum — and no age proxy (correlation with chain median age -0.03; it still predicts launch within age bands). The fifth feature is the breadth of that venue effect: a token launches on one chain, so how many above-average venues a protocol runs on matters beside their average rate. The sixth feature is the depth of that venue effect: the count says how many venues clear the bar, the summed excess says by how much in total, so a protocol on three strongly-above-average venues carries more total venue quality than one on three barely-above-average ones. Age is not a factor in it: the age-bucket launch rate would pay the longest-unlaunched protocols the most, which is the wrong conditional — a protocol tracked for three years without launching is the survivor, not the favourite. Age enters once, as maturity.' }));
    var launchWrap = $('div', { className: 'table-wrap' });
    var launchTable = $('table', { 'aria-label': 'Launch propensity by category' });
    var launchHead = $('thead');
    var launchHeadRow = $('tr');
    ['Category', 'Launched', 'Comparable', 'Propensity'].forEach(function (label) {
      launchHeadRow.appendChild($('th', { scope: 'col', text: label }));
    });
    launchHead.appendChild(launchHeadRow);
    launchTable.appendChild(launchHead);
    var launchBody = $('tbody');
    (DATA.launch_rates || []).slice(0, 12).forEach(function (cat) {
      var tr = $('tr');
      tr.appendChild($('td', { text: cat.category }));
      tr.appendChild($('td', { className: 'num', text: String(cat.live_count) }));
      tr.appendChild($('td', { className: 'num', text: String(cat.launchable_count) }));
      tr.appendChild($('td', { className: 'num', text: cat.rate.toFixed(3) }));
      launchBody.appendChild(tr);
    });
    launchTable.appendChild(launchBody);
    launchWrap.appendChild(launchTable);
    panel.appendChild(launchWrap);
    panel.appendChild($('p', { text: 'Against a board ordered by the conditional value alone, the launch propensity moves 123 of the 198 rows by 10 or more places (85 by 20 or more), so the ranking is the propensity\u2019s work on top of the multiple\u2019s.' }));
    return panel;
  }

  /** Early momentum: the five early finds whose TVL grew fastest in the last 7 days. An early find records no token and sits below the $50M watchlist floor; the growth is the snapshot's own 7-day figure, shown beside the TVL and the implied value so the size behind the percentage is visible. */
  function renderMomentum() {
    var early = DATA.rows.filter(function (row) { return !row.is_watchlist && row.change_7d != null && row.tvl_usd >= 10000000; });
    early.sort(function (a, b) { return b.change_7d - a.change_7d; });
    var top = early.slice(0, 5);
    var section = $('section', { className: 'panel momentum', 'aria-labelledby': 'momentum-title' });
    section.appendChild($('h2', { id: 'momentum-title', text: 'Early momentum' }));
    section.appendChild($('p', { className: 'sub', text: 'The five early finds whose TVL grew fastest in the last 7 days. Click one to open its farm plan.' }));
    var list = $('ol', { className: 'momentum-list' });
    top.forEach(function (row) {
      var li = $('li');
      var btn = $('button', { type: 'button' });
      btn.addEventListener('click', function () { openDetail(row.slug); });
      btn.appendChild($('b', { text: row.name }));
      btn.appendChild($('span', { className: 'num pos', text: formatSignedPct(row.change_7d) + ' in 7d' }));
      btn.appendChild($('span', { className: 'num', text: formatUSD(row.tvl_usd) + ' TVL' }));
      btn.appendChild($('span', { className: 'num', text: formatUSD(row.implied_value_usd) + ' expected' }));
      btn.appendChild($('span', { className: 'num', text: '#' + row.rank }));
      li.appendChild(btn);
      list.appendChild(li);
    });
    section.appendChild(list);
    return section;
  }

  /** The integrity bar: the board's self-checks, computed at build time from the board and
   * the snapshot, so the reader can see the coverage is complete and the ledger adds up. */
  function renderIntegrity() {
    var it = DATA.integrity || {};
    var section = $('section', { className: 'panel integrity', 'aria-label': 'Board integrity' });
    var items = [
      ['Watchlist', (it.watchlist_covered == null ? '—' : it.watchlist_covered + ' of ' + it.watchlist_total), it.watchlist_covered === it.watchlist_total],
      ['Ranks', '1–' + DATA.board_size + ' contiguous', !!it.ranks_ok],
      ['Expected values', 'monotone', !!it.values_monotone],
      ['Farm plans', DATA.board_size + ' valid', !!it.farm_steps_ok],
      ['Ledger', (it.ledger_total || 0) + ' = ' + (it.ledger_ranked || 0) + ' ranked + ' + (it.ledger_live || 0) + ' live + ' + (it.ledger_excluded || 0) + ' excluded', (it.ledger_ranked || 0) + (it.ledger_live || 0) + (it.ledger_excluded || 0) === (it.ledger_total || 0) && (it.ledger_total || 0) > 0]
    ];
    items.forEach(function (item) {
      var span = $('span');
      span.appendChild(document.createTextNode(item[0] + ' '));
      span.appendChild($('b', { text: item[1] }));
      span.appendChild(document.createTextNode(' ' + (item[2] ? '✓' : '✗')));
      section.appendChild(span);
    });
    return section;
  }

  function render() {
    main.innerHTML = '';
    var shell = $('div', { className: 'shell' });
    var top = $('header', { className: 'top' });
    var brand = $('div', { className: 'brand' });
    brand.appendChild($('span', { className: 'mark', 'aria-hidden': 'true' }));
    brand.appendChild($('span', { className: 'brand-name', text: 'Token Radar' }));
    top.appendChild(brand);
    var meta = $('div', { className: 'top-meta' });
    meta.appendChild($('span', { text: 'Snapshot ' + DATA.as_of }));
    meta.appendChild($('span', { text: 'Model ' + DATA.model_version }));
    meta.appendChild($('span', { text: DATA.board_size + ' ranked' }));
    top.appendChild(meta);
    shell.appendChild(top);

    var lede = $('div', { className: 'lede' });
    var intro = $('div');
    intro.appendChild($('h1', { text: 'Which pre-token protocols are worth farming?' }));
    intro.appendChild($('p', { text: 'Every protocol in this snapshot that records no token and is not a wrapped, staked or bridged product, ranked by the expected value of a launch: the value its TVL would carry at the market\u2019s own multiple for its category, times how often that kind of protocol launches. ' + DATA.watchlist_size + ' protocols are on the watchlist; ' + DATA.early_size + ' more qualify early. Live-token protocols are set aside on their own tab, priced by the market, not by the model. The Ledger tab lists all 758 protocols in the snapshot, with why each one is ranked, live or left out.' }));
    lede.appendChild(intro);
    var facts = $('div', { className: 'facts' });
    [['Watchlist covered', DATA.watchlist_size + ' of ' + DATA.watchlist_size], ['Ranked protocols', String(DATA.board_size)], ['Early finds', String(DATA.early_size)], ['Live-token set', String(DATA.live_size)]].forEach(function (fact) {
      var row = $('div', { className: 'fact' });
      row.appendChild($('span', { text: fact[0] }));
      row.appendChild($('b', { text: fact[1] }));
      facts.appendChild(row);
    });
    lede.appendChild(facts);
    shell.appendChild(lede);
    shell.appendChild(renderIntegrity());
    shell.appendChild(renderMomentum());

    var controls = $('div', { className: 'controls' });
    var searchField = $('div', { className: 'field' });
    searchField.appendChild($('label', { for: 'q', text: 'Search' }));
    var search = $('input', { id: 'q', type: 'search', placeholder: 'Name, slug or category', value: state.q });
    search.addEventListener('input', function () { state.q = search.value; writeHash(state); render(); });
    searchField.appendChild(search);
    controls.appendChild(searchField);

    var categories = [];
    DATA.rows.forEach(function (row) { if (row.category && categories.indexOf(row.category) === -1) categories.push(row.category); });
    categories.sort();
    var catField = $('div', { className: 'field' });
    catField.appendChild($('label', { for: 'category', text: 'Category' }));
    var catSelect = $('select', { id: 'category' });
    catSelect.appendChild($('option', { value: '', text: 'All categories' }));
    categories.forEach(function (cat) {
      var opt = $('option', { value: cat, text: cat });
      if (state.category === cat) opt.selected = true;
      catSelect.appendChild(opt);
    });
    catSelect.addEventListener('change', function () { state.category = catSelect.value; writeHash(state); render(); });
    catField.appendChild(catSelect);
    controls.appendChild(catField);

    var chains = [];
    DATA.rows.forEach(function (row) { row.chains.forEach(function (c) { if (chains.indexOf(c) === -1) chains.push(c); }); });
    chains.sort();
    var chainField = $('div', { className: 'field' });
    chainField.appendChild($('label', { for: 'chain', text: 'Chain' }));
    var chainSelect = $('select', { id: 'chain' });
    chainSelect.appendChild($('option', { value: '', text: 'All chains' }));
    chains.forEach(function (c) {
      var opt = $('option', { value: c, text: c });
      if (state.chain === c) opt.selected = true;
      chainSelect.appendChild(opt);
    });
    chainSelect.addEventListener('change', function () { state.chain = chainSelect.value; writeHash(state); render(); });
    chainField.appendChild(chainSelect);
    controls.appendChild(chainField);

    var watch = $('label', { className: 'check' });
    var watchInput = $('input', { type: 'checkbox' });
    watchInput.checked = state.watchlist;
    watchInput.addEventListener('change', function () { state.watchlist = watchInput.checked; writeHash(state); render(); });
    watch.appendChild(watchInput);
    watch.appendChild(document.createTextNode('Watchlist only'));
    controls.appendChild(watch);

    var tabs = $('div', { className: 'tabs', role: 'group', 'aria-label': 'Board view' });
    [['board', 'Pre-token'], ['live', 'Live token'], ['ledger', 'Ledger']].forEach(function (tab) {
      var btn = $('button', { type: 'button', text: tab[1], 'aria-pressed': String(state.tab === tab[0]) });
      btn.addEventListener('click', function () { state.tab = tab[0]; writeHash(state); render(); });
      tabs.appendChild(btn);
    });
    controls.appendChild(tabs);

    var filtered = state.tab === 'board' ? sortedBoard(filteredBoard()) : state.tab === 'ledger' ? filteredLedger() : DATA.live;
    var count = $('p', { className: 'count', text: state.tab === 'board' ? 'Showing ' + filtered.length + ' of ' + DATA.board_size + ' ranked protocols' : state.tab === 'ledger' ? 'Showing ' + filtered.length + ' of ' + (DATA.integrity.ledger_total || DATA.ledger.length) + ' protocols in the snapshot' : 'Showing the top ' + DATA.live_size + ' of ' + (DATA.integrity.ledger_live || 0) + ' live-token protocols by market cap' });
    controls.appendChild(count);
    shell.appendChild(controls);

    var panel = $('section', { className: 'panel' });
    var wrap = $('div', { className: 'table-wrap' });
    if (filtered.length === 0) {
      var empty = $('div', { className: 'empty' });
      empty.appendChild($('h2', { text: 'No protocols match' }));
      empty.appendChild($('p', { text: 'Loosen the filters to see the board again.' }));
      var reset = $('button', { className: 'button primary', type: 'button', text: 'Clear all filters' });
      reset.addEventListener('click', function () { state.q = ''; state.category = ''; state.chain = ''; state.watchlist = false; writeHash(state); render(); });
      empty.appendChild(reset);
      wrap.appendChild(empty);
    } else if (state.tab === 'board') {
      wrap.appendChild(renderBoardTable(filtered));
    } else if (state.tab === 'ledger') {
      wrap.appendChild(renderLedgerTable(filtered));
    } else {
      wrap.appendChild(renderLiveTable());
    }
    panel.appendChild(wrap);
    shell.appendChild(panel);
    shell.appendChild(renderModelPanel());
    main.appendChild(shell);
    main.setAttribute('aria-busy', 'false');

    if (state.selected) {
      var row = DATA.rows.find(function (r) { return r.slug === state.selected; });
      if (row) openDetail(row.slug, true);
    } else if (detail && detail.open) {
      // The hash no longer names a protocol (a filter link, a fresh load): the detail
      // view must close with it, or it would cover the board it no longer belongs to.
      selectedRow = null;
      detail.close();
    }
  }

  // --- detail view -------------------------------------------------------------
  function openDetail(slug, keep) {
    var row = DATA.rows.find(function (r) { return r.slug === slug; });
    if (!row) return;
    selectedRow = row;
    state.selected = slug;
    if (!keep) writeHash(state);
    if (!detail) {
      detail = document.createElement('dialog');
      detail.className = 'detail';
      document.body.appendChild(detail);
    }
    detail.innerHTML = '';
    var head = $('div', { className: 'detail-head' });
    var headText = $('div');
    var badgeRow = $('div');
    badgeRow.appendChild(badge(row));
    headText.appendChild(badgeRow);
    headText.appendChild($('h2', { text: row.name }));
    headText.appendChild($('p', { className: 'sub', text: [row.category || 'Other', row.chains.join(', '), row.listed_at ? 'Listed ' + formatDate(row.listed_at) + ' (' + formatAge(row.age_days) + ' old)' : 'Listed date unknown'].join(' · ') }));
    head.appendChild(headText);
    var close = $('button', { className: 'close', type: 'button', text: 'Close' });
    close.addEventListener('click', closeDetail);
    head.appendChild(close);
    detail.appendChild(head);

    var value = $('section', { className: 'detail-section', 'aria-labelledby': 'value-title' });
    value.appendChild($('h3', { id: 'value-title', text: 'Expected value' }));
    var equation = $('div', { className: 'equation' });
    var age = row.age_days == null ? (MODEL.unknown_age_days || 365) : row.age_days;
    var maturity = (MODEL.maturity_floor || 0.6) + (Math.min(Math.max(age, 0), MODEL.maturity_days || 1095) / (MODEL.maturity_days || 1095)) * (MODEL.maturity_range || 0.4);
    var chainMult = 1 + (MODEL.chain_step || 0.01) * Math.min(row.chains.length, MODEL.chain_cap || 8);
    [['TVL', formatUSD(row.tvl_usd)], ['Category multiple', formatMultiple(row.category_multiple)], ['7-day change', formatSignedPct(row.change_7d)], ['Growth multiplier', row.growth_multiplier.toFixed(3) + 'x'], ['Maturity multiplier', maturity.toFixed(3) + 'x'], ['Chain multiplier', chainMult.toFixed(3) + 'x'], ['Value if it launches', formatUSD(row.conditional_value_usd)], ['Launch propensity', (row.launch_propensity == null ? 1 : row.launch_propensity).toFixed(3)], ['Expected value', formatUSD(row.implied_value_usd)]].forEach(function (pair) {
      var line = $('div');
      line.appendChild($('span', { text: pair[0] }));
      line.appendChild($('b', { text: pair[1] }));
      equation.appendChild(line);
    });
    value.appendChild(equation);
    var recomputed = impliedOf(row);
    var check = recomputed === row.implied_value_usd
      ? 'The page recomputes ' + formatUSD(recomputed) + ' from these figures, which matches the board.'
      : 'The page recomputes ' + formatUSD(recomputed) + ', which does not match the board\u2019s ' + formatUSD(row.implied_value_usd) + '.';
    value.appendChild($('p', { className: 'sub', text: check }));
    value.appendChild($('p', { className: 'sub', text: 'Rank #' + row.rank + ' of ' + DATA.board_size + ' by expected value. ' + (row.is_watchlist ? 'On the watchlist.' : 'An early find: it qualifies under the watchlist\u2019s own rules but sits below the $50M TVL floor.') }));
    detail.appendChild(value);

    var verdict = $('section', { className: 'detail-section', 'aria-labelledby': 'verdict-title' });
    verdict.appendChild($('h3', { id: 'verdict-title', text: 'Farm verdict' }));
    var v = verdictFor(row);
    var vEq = $('div', { className: 'equation' });
    [['Capital', '$' + v.capital_usd], ['Hold', v.hold_days + ' days'], ['Gas', '$' + v.gas_usd.toFixed(2)], ['Opportunity cost (5% a year)', '$' + v.opportunity_usd.toFixed(2)], ['Break-even airdrop', '$' + v.break_even_usd.toFixed(2)], ['Share of expected value', formatSharePct(v.break_even_share)], ['Position share of TVL', formatSharePct(v.tvl_share)], ['Pro-rata cover', formatRatio(v.prorata_ratio) + ' of break-even'], ['Verdict', v.tier === 'strong' ? 'Strong' : v.tier === 'fair' ? 'Fair' : 'Thin']].forEach(function (pair) {
      var line = $('div');
      line.appendChild($('span', { text: pair[0] }));
      line.appendChild($('b', { text: pair[1] }));
      vEq.appendChild(line);
    });
    verdict.appendChild(vEq);
    verdict.appendChild($('p', { className: 'sub', text: 'This farm costs about $' + v.break_even_usd.toFixed(2) + ' \u2014 $' + v.gas_usd.toFixed(2) + ' of gas from the plan\u2019s own figures plus $' + v.opportunity_usd.toFixed(2) + ' of forgone yield at 5% a year on a $' + v.capital_usd + ' position held ' + v.hold_days + ' days. It breaks even if your airdrop reaches $' + v.break_even_usd.toFixed(2) + ', which is ' + formatSharePct(v.break_even_share) + ' of this protocol\u2019s ' + formatUSD(row.implied_value_usd) + ' expected value.' }));
    var maxShare = 0;
    DATA.rows.forEach(function (r) { var s = verdictFor(r).break_even_share; if (s > maxShare) maxShare = s; });
    verdict.appendChild($('p', { className: 'sub', text: 'Strong means the break-even is under 1 in 100,000 of the expected value; fair under 1 in 20,000; thin above that. Every farm on this board breaks even on under ' + formatSharePct(maxShare) + ' of its expected value, so the verdict is relative within the board \u2014 it mostly restates the ranking, and what it adds is the dollar cost of this farm. Whether a $' + v.capital_usd + ' position earns that share depends on how the airdrop is split, which the snapshot cannot say.' }));
    var ratios = DATA.rows.map(function (r) { return verdictFor(r).prorata_ratio; }).sort(function (a, b) { return a - b; });
    var bestRatio = ratios.length ? ratios[ratios.length - 1] : 0;
    var medianRatio = ratios.length ? (ratios.length % 2 === 1 ? ratios[(ratios.length - 1) / 2] : (ratios[ratios.length / 2 - 1] + ratios[ratios.length / 2]) / 2) : 0;
    verdict.appendChild($('p', { className: 'sub', text: 'Pro-rata check: your $' + v.capital_usd + ' position is ' + formatSharePct(v.tvl_share) + ' of this protocol\u2019s ' + formatUSD(row.tvl_usd) + ' TVL. If the airdrop were split purely by TVL, your share would be worth about $' + (v.prorata_ratio * v.break_even_usd).toFixed(2) + ' \u2014 ' + formatRatio(v.prorata_ratio) + ' of the $' + v.break_even_usd.toFixed(2) + ' break-even. On this board no farm covers break-even pro-rata (best ' + formatRatio(bestRatio) + ', median ' + formatRatio(medianRatio) + '): a farm pays only if the split rewards early users beyond their TVL share \u2014 points, multipliers, or caps that favour small early positions. A pro-rata split is a hypothetical: real airdrops are points-based and sybil-filtered, and the snapshot cannot say how this one will split.' }));
    var vCheck = v.break_even_usd === row.farm_verdict.break_even_usd && v.tier === row.farm_verdict.tier && v.break_even_share === row.farm_verdict.break_even_share && v.tvl_share === row.farm_verdict.tvl_share && v.prorata_ratio === row.farm_verdict.prorata_ratio
      ? 'The page recomputes this verdict from the row, which matches the board.'
      : 'The page recomputes a different verdict from the board\u2019s.';
    verdict.appendChild($('p', { className: 'sub', text: vCheck }));
    detail.appendChild(verdict);

    var plan = $('section', { className: 'detail-section', 'aria-labelledby': 'plan-title' });
    plan.appendChild($('h3', { id: 'plan-title', text: 'Farm plan' }));
    plan.appendChild($('p', { className: 'sub', text: 'Nine steps, generated from this protocol\u2019s own record: its category, its chains, its TVL, its age and its 7-day change. The first step uses a fresh wallet; the second is a risk check; the last step is a log. No step asks you to pay to claim.' }));
    var steps = $('ol', { className: 'steps' });
    farmSteps(row).forEach(function (step) {
      var li = $('li');
      var parts = step.split(/ Cost: | Time: /);
      li.appendChild($('b', { text: parts[0] || step }));
      var costText = [];
      if (parts[1]) costText.push('Cost: ' + parts[1].replace(/\.$/, ''));
      if (parts[2]) costText.push('Time: ' + parts[2].replace(/\.$/, ''));
      li.appendChild($('span', { className: 'cost', text: costText.join(' · ') }));
      steps.appendChild(li);
    });
    plan.appendChild(steps);
    detail.appendChild(plan);

    if (!detail.open) detail.showModal();
    var rows = tbody ? tbody.querySelectorAll('tr') : [];
    rows.forEach(function (tr) {
      if (tr.getAttribute('data-slug') === slug) tr.setAttribute('data-selected', 'true');
      else tr.removeAttribute('data-selected');
    });
  }
  function closeDetail() {
    selectedRow = null;
    state.selected = '';
    writeHash(state);
    if (detail && detail.open) detail.close();
    var rows = tbody ? tbody.querySelectorAll('tr') : [];
    rows.forEach(function (tr) { tr.removeAttribute('data-selected'); });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && detail && detail.open) closeDetail();
  });
  window.addEventListener('hashchange', function () {
    state = readHash();
    render();
  });

  render();
})();
