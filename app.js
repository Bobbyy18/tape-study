/* Tape daily three: home -> chart 1 -> 2 -> 3 -> day done with streak bonuses and a share line. STUDY ONLY.
   Pinned to pipeline day 2026-12-07 (v3). The sealed part of each chart is loaded only when the player makes the call. */
(function () {
const PUB = window.TAPE_PUBLIC, CH = PUB.charts, N = CH.length;
const qs = new URLSearchParams(location.search), TICK = +qs.get('tick') || 110;
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fx = (n, d) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd = n => Math.abs(n).toLocaleString('en-US');
const money = n => n > 0 ? '+$' + usd(n) : n < 0 ? '−$' + usd(n) : '$0';   // player-facing amounts are USD; minus is −
const two = n => String(n).padStart(2, '0');
const COARSE = matchMedia('(pointer: coarse)').matches;
const ICON = {
  rect: '<svg width="16" height="14" viewBox="0 0 16 14"><rect x="1.5" y="2.5" width="13" height="9" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  trend: '<svg width="16" height="14" viewBox="0 0 16 14"><line x1="2" y1="12" x2="14" y2="2" stroke="currentColor" stroke-width="1.3"/><circle cx="2.5" cy="11.5" r="1.8" fill="#f3eee6" stroke="currentColor"/><circle cx="13.5" cy="2.5" r="1.8" fill="#f3eee6" stroke="currentColor"/></svg>',
  arrow: '<svg width="16" height="14" viewBox="0 0 16 14"><line x1="2" y1="12" x2="12.5" y2="3" stroke="currentColor" stroke-width="1.3"/><path d="M8.5 2.2 L14 1.5 L13.2 7 Z" fill="currentColor"/></svg>',
  hline: '<svg width="16" height="14" viewBox="0 0 16 14"><line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2"/></svg>'
};
const TOOLS = [['rect', 'Rectangle'], ['trend', 'Trendline'], ['arrow', 'Arrow'], ['hline', 'Horizontal line']];
ICON.rm = '<svg width="16" height="14" viewBox="0 0 16 14"><path d="M3.5 3 L12.5 11 M12.5 3 L3.5 11" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
ICON.clr = '<svg width="16" height="14" viewBox="0 0 16 14"><path d="M2.5 3.5h11M6 3.5V2h4v1.5M4 3.5l.6 8h6.8l.6-8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const HINT = COARSE
  ? { rect: 'Tap two corners', trend: 'Tap start, then end', arrow: 'Tap tail, then point', hline: 'Tap a level' }
  : { rect: 'Drag a box', trend: 'Drag a line', arrow: 'Drag a tail to a point', hline: 'Click a level' };
const FIELD = window.TAPE_FIELD, COUNTRIES_FIELD = FIELD.countries.map(c => c[0]).sort();
const STUDY_DAY = '2026-12-07';        // pinned study day (UTC); the week and the season are computed from it

// ---- rules (pure, unit-tested) ----
function resolve(call, callClose, runClose) {      // one chart: last close of the run against the close at the call
  const dir = runClose > callClose ? 'up' : runClose < callClose ? 'down' : 'tie';
  return { dir, outcome: dir === 'tie' ? 'T' : call === dir ? 'W' : 'L' };
}
function dayScore(outcomes) {                      // streak = consecutive wins; loss resets; tie scores 0 and keeps the streak
  let streak = 0, total = 0, wins = 0; const rows = [];
  for (const o of outcomes) {
    let amt = 0, bonus = 0;
    if (o === 'W') { streak++; wins++; bonus = streak === 1 ? 0 : streak === 2 ? 50 : 100; amt = 1000 + bonus; }
    else if (o === 'L') { streak = 0; amt = -500; }
    total += amt; rows.push({ o, amt, bonus, base: o === 'W' ? 1000 : amt, streak, total, wins });
  }
  return { rows, total, wins };
}
const shareLine = (wins, total, country, rank) => `${wins}/${N} · ${money(total)} · #${rank} ${country}`;   // rank = place on the confirmed country's weekly board

// ---- state ----
const S = { view: 'home', k: 0, phase: 'analyse', call: null, calls: [], outcomes: [], results: [], snaps: [], sealed: null, country: 'Malaysia', confirmed: false, changing: false, boardTab: 'country', you: {}, token: 0, bar: 0, open: null, tf: null };
let chart = null, P = null;

function symHtml(t) { return t.startsWith('^') ? '<span class="caret">^</span>' + t.slice(1) : t; }
function tzText(tz, daily) { return daily ? '' : tz === 'UTC' ? ', UTC' : tz === 'Asia/Hong_Kong' ? ', Hong Kong time' : tz === 'America/New_York' ? ', New York time' : tz === 'Asia/Tokyo' ? ', Tokyo time' : tz === 'Asia/Kuala_Lumpur' ? ', Kuala Lumpur time' : ''; }

// ---- home ----
function nextBell(now) { const d = new Date(now); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); }
function tick() {}   // no countdown on any screen any more (the next bell now lives in the help sheet)

// ---- chart screen ----
$('tools').innerHTML = TOOLS.map(([k, n]) => `<button type="button" class="tool" data-tool="${k}" aria-pressed="false" aria-label="${n}" title="${n}">${ICON[k]}</button>`).join('') +
  `<button type="button" class="tool aux" id="rm" aria-label="Remove selected" title="Remove selected">${ICON.rm}</button><button type="button" class="tool aux" id="clr" aria-label="Clear all" title="Clear all">${ICON.clr}</button>`;
function sync() {
  if (!chart || !chart.drawings) return;
  document.querySelectorAll('.tool').forEach(b => { const on = chart.tool === b.dataset.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('tools').classList.toggle('locked', chart.locked);
  $('rm').disabled = chart.locked || chart.sel == null; $('clr').disabled = chart.locked || !chart.drawings.length;
  if (S.phase === 'analyse') {
    $('hint').className = 'hint';
    $('hint').textContent = chart.pending ? 'Now the second point' : chart.tool ? HINT[chart.tool] : '';       // silent unless you are mid-mark
  }
}
// ---- timeframe trio (analysis only; the call and the run always resolve on the base timeframe) ----
const TFS = k => window.TAPE_TF.charts[k + 1].tfs;
const tfShort = t => t.tf;
function tfCfg(t) {
  if (t.base) return { bars: P.bars, left: P.left, vis: P.vis, callIdx: P.call_index, tz: P.tz, daily: P.daily, tfMin: P.tf_minutes, label: P.timeframe_label };
  return { bars: t.bars, left: t.left, vis: t.vis, callIdx: t.bars.length - 1, tz: t.tz, daily: t.daily, tfMin: t.tf_minutes, label: t.label };
}
function mountChart(t, drawings) {
  if (chart) chart.destroy();
  const c = tfCfg(t);
  chart = new TapeChart($('ch'), { bars: c.bars, left: c.left, vis: c.vis, run: P.run, callIdx: c.callIdx, tz: c.tz, daily: c.daily, tfMin: c.tfMin, dec: P.dec, onChange: sync });
  if (drawings) chart.importDrawings(drawings);
  S.tf = t.tf; $('tf').textContent = c.label; renderTfTabs();
}
function renderTfTabs() {
  const L = TFS(S.k), base = L.find(t => t.base), lock = S.phase !== 'analyse', off = L.filter(t => !t.available);
  $('tftabs').innerHTML = L.map(t => `<button type="button" role="tab" class="tft${t.tf === S.tf ? ' on' : ''}${t.base ? ' base' : ''}" data-tf="${t.tf}" aria-selected="${t.tf === S.tf}"${!t.available || lock ? ' disabled' : ''}${t.available ? '' : ` title="${t.why}" aria-disabled="true"`}>${tfShort(t)}</button>`).join('');
  $('tbar').classList.toggle('locked', lock);
}
function setTf(tf) {
  if (S.phase !== 'analyse' || tf === S.tf) return false;
  const t = TFS(S.k).find(x => x.tf === tf); if (!t || !t.available) return false;
  mountChart(t, chart.exportDrawings()); sync(); return true;
}
function startChart(k) {
  S.k = k; S.phase = 'analyse'; S.call = null; S.sealed = null; S.bar = 0; S.token++;
  $('rstory').textContent = ''; $('rcrowd').textContent = '';          // nothing of the last reveal stays in the page while the next chart is analysed
  P = CH[k];
  mountChart(TFS(k).find(t => t.base), null);
  $('gmid').textContent = `Chart ${two(k + 1)} of ${two(N)}`;
  document.title = 'Tape'; setView('game'); view(); sync(); pips(); window.scrollTo(0, 0);
  if (k === 0) firstVisitHelp();
}
function setView(v) { S.view = v; document.body.dataset.view = v; }
const ticks = k => Array.from({ length: P.run }, (_, i) => `<i class="${i < k ? 'f' : ''}"></i>`).join('');
function view() {
  document.body.dataset.phase = S.phase;
  const up = S.call === 'up';
  if (S.phase === 'analyse') {                     // zero lines of copy: the chart, the tabs, Up and Down. The rules sit behind the ? button.
    $('title').textContent = 'Call the next move.'; $('sub').textContent = '';
    $('rcell').innerHTML = '';
    ['btnUp', 'btnDown'].forEach(i => { $(i).disabled = false; $(i).className = 'btn ' + (i === 'btnUp' ? 'ink' : 'wineb'); });
  } else if (S.phase === 'running') {
    $('title').textContent = 'The chart is running.'; $('sub').textContent = `Called ${S.call}. Bar ${S.bar} of ${P.run}.`;
    $('rcell').innerHTML = ticks(chart.shown);
    $('btnUp').disabled = $('btnDown').disabled = true;
    $('btnUp').className = 'btn ' + (up ? 'ink' : 'wineb dim'); $('btnDown').className = 'btn ' + (!up ? 'wine-fill' : 'wineb dim');
    $('hint').className = 'hint'; $('hint').textContent = '';
  }
}
// progress squares in the header: ring = this chart, filled = how it went (brass right, wine wrong, faint level)
function pips() {
  document.querySelectorAll('#pips i').forEach((el, i) => { const o = S.outcomes[i]; el.className = o ? o : (S.view === 'game' && S.k === i ? 'cur' : ''); });
}
function loadSealed(k) {
  return new Promise((res, rej) => {
    const have = () => window.TAPE_SEALED && window.TAPE_SEALED[k + 1];
    if (have()) return res(have());
    const s = document.createElement('script'); s.src = `sealed_${k + 1}.js`; s.onload = () => res(have()); s.onerror = () => rej(new Error('sealed load failed')); document.head.appendChild(s);
  });
}
function streakText(r, prevStreak) {
  if (r.o === 'W') return r.streak === 1 ? ['none yet', 'first right'] : [`+$${r.bonus}`, r.streak === 2 ? 'two in a row' : 'three in a row'];
  if (r.o === 'L') return ['none', 'streak reset'];
  return ['none', prevStreak ? `level, streak kept at ${prevStreak}` : 'level, no streak yet'];
}
const RARE_BELOW = 30;                                   // right while fewer than 30% of the test players were: a rare read
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const srcLink = R => `<a class="srcl" href="${esc(R.source_url)}" target="_blank" rel="noopener noreferrer">${esc(R.source_name)}</a>`;
const crowdNote = c => c ? `${c.pct}% of ${c.n.toLocaleString('en-US')} test players. Simulated, not real people.` : '';
function showResult() {
  const k = S.k, sealed = S.sealed, R = sealed.reveal, r = S.results[k], row = dayScore(S.outcomes).rows[k], prev = k ? dayScore(S.outcomes.slice(0, k)).rows.slice(-1)[0].streak : 0;
  const pct = (sealed.run_close / P.call_close - 1) * 100;
  S.phase = 'result'; view(); pips();
  const hi = r.dir === 'up' ? 'higher' : 'lower';
  $('title').textContent = r.dir === 'tie' ? 'Level. It closed where you called.' : `${r.outcome === 'W' ? 'Right' : 'Wrong'}. It closed ${hi}.`;   // read out by screen readers; the tile and the dollars carry it on screen
  $('sub').textContent = '';
  const t = $('rtile'); t.className = 'rtile ' + r.outcome; t.textContent = r.dir === 'tie' ? '=' : S.call === 'up' ? '↑' : '↓';
  $('rwho').innerHTML = `<b class="sym">${symHtml(R.ticker)}</b><span class="sep"> · </span>${R.timeframe_label.toLowerCase()}`;
  $('rstory').textContent = R.story;                                       // one real, sourced line on what drove the move (the source link lives in the details)
  const cw = R.crowd, cwShow = r.dir !== 'tie' && cw && cw.n > 0, rare = cwShow && r.outcome === 'W' && cw.pct < RARE_BELOW;
  $('rcrowd').innerHTML = cwShow ? `<span class="num">${cw.pct}%</span> called it right${rare ? ' <span class="rare">Rare read</span>' : ''}` : '';
  $('rdet').hidden = true; $('rinfo').setAttribute('aria-expanded', 'false');
  $('ledger').innerHTML = `<tr><td class="l">Name</td><td>${R.name}</td></tr>
   <tr><td class="l">Timeframe</td><td>${R.timeframe_label}${tzText(P.tz, P.daily)}</td></tr>
   <tr><td class="l">Day of the call</td><td>${R.call_day}</td></tr>
   <tr><td class="l">Dates</td><td>${R.dates}</td></tr>
   <tr><td class="l">The run</td><td class="num">${P.run} bars · ${fx(P.call_close, P.decx)} → ${fx(sealed.run_close, P.decx)} · ${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%</td></tr>
   <tr><td class="l">Source</td><td>${srcLink(R)}</td></tr>
   <tr><td class="l">Crowd</td><td>${crowdNote(R.crowd)}</td></tr>`;
  $('bucks').textContent = money(row.amt);
  $('score').classList.toggle('loss', row.amt < 0);
  $('why').textContent = r.dir === 'tie' ? `You called ${S.call}. Close of bar ${P.run} equals the call close.` : `You called ${S.call}. Close of bar ${P.run} against the close at the call.`;
  const [bonus, note] = streakText(row, prev);
  $('sb').innerHTML = `<tr><td class="l">Streak bonus</td><td class="r num"><b>${bonus}</b> · ${note}</td></tr>
   <tr><td class="l">Day so far</td><td class="r num"><b>${money(row.total)}</b> · ${row.wins} of ${k + 1} right</td></tr>`;
  $('next').textContent = k + 1 < N ? 'Next' : 'Results';
  document.title = 'Tape · ' + $('title').textContent;
}
async function startRun(call) {
  if (S.phase !== 'analyse' || S.view !== 'game') return;
  const baseTf = TFS(S.k).find(t => t.base).tf; if (S.tf !== baseTf) setTf(baseTf);   // the run replays on the base timeframe, with the marks carried over
  const my = ++S.token, k = S.k; S.phase = 'running'; S.call = call; S.bar = 1; chart.lock(); view(); renderTfTabs();
  let sealed; try { sealed = await loadSealed(k); } catch (e) { S.phase = 'analyse'; chart.locked = false; view(); return; }
  if (my !== S.token) return; S.sealed = sealed;
  chart.appendRun(sealed.run_bars); chart.beginRun(call === 'up' ? 'Up' : 'Down'); view(); sync();
  for (let i = 0; i < P.run; i++) {
    const [, o, h, l, c] = sealed.run_bars[i], seq = c >= o ? [o, l, h, c] : [o, h, l, c];
    S.bar = i + 1; view(); let hi = o, lo = o;
    for (let s = 0; s < 4; s++) { hi = Math.max(hi, seq[s]); lo = Math.min(lo, seq[s]); chart.setPartial({ o, hi, lo, c: seq[s] }); await sleep(TICK); if (my !== S.token) return; }
    chart.completeBar();
  }
  S.bar = P.run; view(); chart.endRun();
  const runClose = sealed.run_bars[P.run - 1][4], res = resolve(call, P.call_close, runClose);
  S.calls[k] = call; S.outcomes[k] = res.outcome; S.results[k] = { ...res, call, runClose };
  await sleep(250); if (my !== S.token) return; showResult();
}
function next() {
  if (S.phase !== 'result') return;
  S.snaps[S.k] = chart.snapshot();
  if (S.k + 1 < N) startChart(S.k + 1); else showDone();
}

// ---- day done ----
function showDone() {
  const D = dayScore(S.outcomes); S.token++;
  const SEALED = window.TAPE_SEALED;
  setView('done'); $('gmid').textContent = 'The Day'; document.title = 'Tape · The day'; window.scrollTo(0, 0); pips();
  const big = $('dtot'); big.textContent = money(D.total); big.classList.toggle('loss', D.total < 0);
  $('dof').textContent = `${D.wins} of ${N} right`;
  S.open = null;
  const verdictOf = o => o === 'W' ? 'Right' : o === 'L' ? 'Wrong' : 'Level';
  // the day as three tiles, Wordle style: brass = right, wine = wrong, faint = level. Colour only — no arrows — so a screenshot cannot give away the day's direction.
  $('drows').innerHTML = D.rows.map((r, i) => {
    const R = SEALED[i + 1].reveal, res = S.results[i];
    return `<div class="dtc" role="listitem"><button type="button" class="dt ${r.o}" id="dh${i}" data-i="${i}" aria-haspopup="dialog" aria-label="Chart ${i + 1}: ${R.name}, called ${res.call}, ${verdictOf(r.o).toLowerCase()}, ${money(r.amt)}. Open the detail."></button><span class="da num${r.amt < 0 ? ' l' : ''}">${money(r.amt)}</span></div>`;
  }).join('');
  S.you[STUDY_DAY] = S.outcomes.join('');          // You = only what was actually played in this study; replaced if the day is replayed
  updateShare(); autoShare();
}
// one chart's detail opens in the sheet; its settled picture (base timeframe, with the player's marks) exists in the page only while open
function openDetail(i) {
  const D = dayScore(S.outcomes), r = D.rows[i], R = window.TAPE_SEALED[i + 1].reveal, res = S.results[i], c = CH[i], sealed = window.TAPE_SEALED[i + 1];
  const verdict = r.o === 'W' ? 'right' : r.o === 'L' ? 'wrong' : 'level';
  const extra = r.o === 'W' ? (r.bonus ? `+$${r.bonus}, ${r.streak === 2 ? 'two' : 'three'} in a row` : 'first right') : r.o === 'L' ? 'streak reset' : 'streak kept';
  const day = R.call_day.replace(/^(\w{3})\w*, (\d+) (\w{3})\w* (\d{4})$/, '$1 $2 $3 $4'), pct = (sealed.run_close / c.call_close - 1) * 100;
  S.open = i;
  openSheet(`<h2 class="hs-t"><span class="sym">${symHtml(R.ticker)}</span> · ${R.name}</h2>
    <p class="hs-d">${R.timeframe_label.toLowerCase()} · ${day}</p>
    <p class="hs-d num">Called ${res.call}, ${verdict} · ${fx(c.call_close, c.decx)} → ${fx(sealed.run_close, c.decx)} · ${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}% · ${extra}</p>
    <p class="hs-d">${esc(R.story)}</p>
    <p class="hs-f">Source: ${srcLink(R)} · Crowd: ${crowdNote(R.crowd)}</p>
    <div class="pframe">${(S.snaps[i] || '').replace(/ width="\d+" height="\d+"/, '')}</div>`, `Chart ${i + 1} detail`, () => { S.open = null; });
}
function rankNow() { return TapeRank.compute({ field: FIELD, youDays: S.you, country: S.country, studyDay: STUDY_DAY, dayScore }); }
const rk = r => (r.tied ? '=' : '') + r.rank.toLocaleString('en-US');
function updateShare() {
  const D = dayScore(S.outcomes), R = rankNow(), rank = R.youCountry.rank;
  $('sline').textContent = shareLine(D.wins, D.total, S.country, rank);
  $('rkbadge').textContent = '#' + rank;
}
function setCountry(c) { S.country = c; S.confirmed = true; S.changing = false; S.boardTab = 'country'; updateShare(); if (S.view === 'board') renderBoard(); }
// Share: the popup (share.js) registers window.TAPE_SHARE_HOOK. The payload carries only things that are safe to put on a public card:
// result, amounts, rank, week marks. Never tickers, timeframes, directions or chart dates.
const DAYMS = 86400000, wdLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function weekMarks() {                                   // Mon..Sun of the study week; only days actually played in this session count as played
  const t = Date.parse(STUDY_DAY + 'T00:00:00Z'), dow = (new Date(t).getUTCDay() + 6) % 7, ws = t - dow * DAYMS, iso = ms => new Date(ms).toISOString().slice(0, 10);
  const days = wdLabels.map((l, i) => { const d = iso(ws + i * DAYMS), today = d === STUDY_DAY, played = !!S.you[d]; return { d, label: l, today, state: played ? 'played' : d < STUDY_DAY ? 'missed' : today ? 'today' : 'upcoming' }; });
  let total = 0; days.forEach(x => { if (x.state === 'played') total += dayScore(S.you[x.d].split('')).total; });
  let streak = 0; for (let i = dow; i >= 0 && days[i].state === 'played'; i--) streak++;
  return { days, total, totalStr: money(total), streak };
}
function sharePayload() {
  const D = dayScore(S.outcomes), R = rankNow(), dt = new Date(STUDY_DAY + 'T00:00:00Z'), mon = dt.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  return { line: $('sline').textContent, wins: D.wins, charts: N, total: D.total, totalStr: money(D.total), country: S.country, rank: R.youCountry.rank,
    outcomes: D.rows.map(r => ({ o: r.o, amt: r.amt, amtStr: money(r.amt) })), day: STUDY_DAY, dateStr: `${two(dt.getUTCDate())} ${mon} ${dt.getUTCFullYear()}`, dateShort: `${two(dt.getUTCDate())} ${mon}`,
    week: weekMarks(), spot: $('sharespot') };
}
async function openShare() {
  const payload = sharePayload();
  if (typeof window.TAPE_SHARE_HOOK === 'function') { window.TAPE_SHARE_HOOK(payload); return; }
  const txt = $('sline').textContent; let ok = false;           // fallback if share.js is missing: copy the line
  try { await navigator.clipboard.writeText(txt); ok = true; } catch (_) {
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (_) {} ta.remove();
  }
  const b = $('share'); b.textContent = ok ? 'Copied' : 'Copy failed'; b.classList.toggle('done', ok);
  if (!ok) { $('sline').classList.remove('sr'); }
  clearTimeout(openShare.t); openShare.t = setTimeout(() => { b.textContent = 'Share'; b.classList.remove('done'); }, 1800);
}
// Auto-open: once per day, a beat after the day-done page appears after the third chart. Remembered in localStorage, so a reload does not reopen it.
const AUTO_KEY = 'tape.share.auto.' + STUDY_DAY, AUTO_BEAT = 1100;
function autoShare() {
  try { if (localStorage.getItem(AUTO_KEY)) return; } catch (_) {}
  const tok = S.token;
  setTimeout(() => {
    if (S.view !== 'done' || tok !== S.token || typeof window.TAPE_SHARE_HOOK !== 'function' || $('sharespot').dataset.open === '1' || $('helpspot').dataset.open === '1') return;
    try { localStorage.setItem(AUTO_KEY, '1'); } catch (_) {}
    window.TAPE_SHARE_HOOK(Object.assign(sharePayload(), { auto: true }));
  }, AUTO_BEAT);
}
$('share').addEventListener('click', openShare);
$('drows').addEventListener('click', e => { const h = e.target.closest('.dt'); if (h) openDetail(+h.dataset.i); });

// ---- the board (reached from day done) ----
function boardRows(list) {
  const yi = list.findIndex(r => r.e.you), top = list.slice(0, 5), row = r => {
    const e = r.e;
    return `<div class="br${e.you ? ' you' : ''}"><span class="r">${rk(r)}</span><span class="n">${e.handle}</span><span class="b num">${money(e.week)}</span></div>`;
  };
  let h = top.map(row).join('');
  if (yi >= 5) { if (yi > 5) h += '<div class="br gap">· · ·</div>'; h += row(list[yi]); }
  return h;
}
function worldRows(R) {
  const row = r => `<div class="br nation${r.e.you ? ' you' : ''}"><span class="r">${rk(r)}</span><span class="n">${r.e.name}</span><span class="b num">${money(Math.round(r.e.avg))}</span></div>`;
  let h = R.worldCountries.map(row).join('');
  if (R.worldUnranked.length) {
    h += `<div class="unrk"><div class="k">Unranked</div>${R.worldUnranked.map(e => `<div class="ur"><span>${e.name}</span><span class="num">${e.played}</span></div>`).join('')}</div>`;
  }
  return h;
}
function renderBoard() {
  const R = rankNow(), W = R.W, world = S.boardTab === 'world', pick = S.changing;
  const f = (d, o) => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(d + 'T00:00:00Z'));
  $('tabCountryName').textContent = S.country;
  $('tabWorld').classList.toggle('on', world && !pick);
  $('tabCountry').classList.toggle('on', !world || pick);
  $('tabWorld').setAttribute('aria-selected', world && !pick ? 'true' : 'false');
  $('tabCountry').setAttribute('aria-selected', !world || pick ? 'true' : 'false');
  $('tabCountry').setAttribute('aria-expanded', pick ? 'true' : 'false');
  $('bcol').textContent = world ? 'Average · USD' : 'Total · USD';
  $('blist').innerHTML = world ? worldRows(R) : boardRows(R.country);
  $('blist').hidden = pick; $('bcol').parentElement.hidden = pick;
  const box = $('bpick'); box.hidden = !pick;
  if (pick) {
    box.innerHTML = `<div class="ph"><div class="k">Country</div><button type="button" class="lnk" id="bpickclose">Close</button></div>
      <div class="plist" role="listbox" aria-label="Country">${COUNTRIES_FIELD.map(c => `<button type="button" role="option" data-country="${c}" class="${c === S.country ? 'on' : ''}" aria-selected="${c === S.country}">${c}</button>`).join('')}</div>`;
    $('bpickclose').addEventListener('click', () => { S.changing = false; S.boardTab = 'country'; renderBoard(); });
    box.querySelectorAll('[data-country]').forEach(b => b.addEventListener('click', () => setCountry(b.dataset.country)));
  }
  $('bctry').hidden = pick || world;
  $('bctry').innerHTML = (pick || world) ? '' : (S.confirmed ? '' : `${S.country}?<button type="button" id="bconfirm">Confirm</button>`);
  const cf = $('bconfirm'); if (cf) cf.addEventListener('click', () => { S.confirmed = true; updateShare(); renderBoard(); });
}
function openBoardInfo() {
  const W = rankNow().W, f = (d, o) => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(d + 'T00:00:00Z'));
  const mn = new Date(Date.UTC(W.month.y, W.month.m, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  openSheet(`<h2 class="hs-t">Rankings</h2>
    <p class="hs-d">${f(W.week.start, { day: 'numeric', month: 'short' })} to ${f(W.week.last, { day: 'numeric', month: 'short' })}. Clears at Monday’s bell.</p>
    <p class="hs-d">Your country board ranks this week’s dollars. The World board ranks each country by its average per player. A country needs 20 players.</p>
    <p class="hs-d">Season: ${mn} ${W.month.y}, day ${W.month.dayNo} of ${W.month.days}. Trophy at month end.</p>
    <p class="hs-f">Study. Names and ranks are examples, not live. You are only the day you played here.</p>`, 'About the rankings');
}
function showBoard(pick) { S.changing = pick === true; S.boardTab = 'country'; setView('board'); $('gmid').textContent = 'The Board'; document.title = 'Tape · The board'; renderBoard(); window.scrollTo(0, 0); }
function backToDay() { S.changing = false; setView('done'); $('gmid').textContent = 'The Day'; document.title = 'Tape · The day'; updateShare(); window.scrollTo(0, 0); }
$('tabWorld').addEventListener('click', () => { S.boardTab = 'world'; S.changing = false; renderBoard(); });
$('tabCountry').addEventListener('click', () => {
  if (S.boardTab === 'country' && !S.changing) S.changing = true;          // already on the country board: open the picker
  else { S.boardTab = 'country'; S.changing = false; }                     // arriving from The World: show that country, picker closed
  renderBoard();
});
$('seeboard').addEventListener('click', () => showBoard()); $('bback').addEventListener('click', backToDay);

// ---- reset ----
function playAgain() {
  S.token++; if (chart) { chart.destroy(); chart = null; } P = null;
  S.k = 0; S.phase = 'analyse'; S.call = null; S.calls = []; S.outcomes = []; S.results = []; S.snaps = []; S.sealed = null; S.you = {}; try { localStorage.removeItem(AUTO_KEY); } catch (_) {}      // the study day is cleared (a replay is a fresh day, so the popup may auto-open again): You has played nothing until the next finish
  delete window.TAPE_SEALED; document.querySelectorAll('script[src^="sealed_"]').forEach(s => s.remove());
  document.title = 'Tape'; setView('home'); $('gmid').textContent = 'Home'; document.body.dataset.phase = 'analyse'; pips(); window.scrollTo(0, 0);
}

// ---- sheet: the one quiet place for rules, extra detail and the small print ----
const HELP_KEY = 'tape.help.seen', spotH = $('helpspot'); let sheetClose = null, sheetFocus = null;
const XSVG = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3 L15 15 M15 3 L3 15" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>';
function openSheet(html, label, onClose) {
  if (spotH.dataset.open === '1') closeSheet(true);
  spotH.innerHTML = `<div class="sp-sheet hs" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1"><button class="sp-x" type="button" id="hx" aria-label="Close">${XSVG}</button><div class="hs-body">${html}</div></div>`;
  sheetClose = onClose || null; sheetFocus = document.activeElement;
  spotH.hidden = false; spotH.dataset.open = '1'; document.body.classList.add('sp-lock'); void spotH.offsetWidth; spotH.classList.add('on');
  spotH.querySelector('.sp-sheet').focus({ preventScroll: true });
  document.addEventListener('keydown', onSheetKey, true);
  const rp = spotH.querySelector('#replay'); if (rp) rp.addEventListener('click', () => { closeSheet(); playAgain(); });
}
function closeSheet(now) {
  if (spotH.dataset.open !== '1') return;
  spotH.dataset.open = '0'; spotH.classList.remove('on'); document.body.classList.remove('sp-lock'); document.removeEventListener('keydown', onSheetKey, true);
  const cb = sheetClose; sheetClose = null; if (cb) cb();
  const hide = () => { if (spotH.dataset.open !== '1') { spotH.hidden = true; spotH.innerHTML = ''; } };
  if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) hide(); else setTimeout(hide, 300);
  if (sheetFocus && sheetFocus.focus && document.contains(sheetFocus)) sheetFocus.focus({ preventScroll: true });
}
function onSheetKey(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSheet(); }
  else if (e.key === 'Tab') { const f = [...spotH.querySelectorAll('button:not([disabled]),a[href]')]; if (!f.length) return; const a = document.activeElement, first = f[0], last = f[f.length - 1]; if (e.shiftKey && (a === first || !spotH.contains(a))) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); } }
}
spotH.addEventListener('click', e => { if (e.target === spotH || e.target.closest('#hx')) closeSheet(); });
function openHelp() {
  try { localStorage.setItem(HELP_KEY, '1'); } catch (_) {}
  const again = S.view === 'done' || S.view === 'board' ? '<p class="hs-a"><button class="lnk" id="replay" type="button">Play again</button></p>' : '';
  openSheet(`<h2 class="hs-t">How to play</h2>
    <ol class="hs-l">
      <li>Three charts a day. The name stays hidden until you call it.</li>
      <li>Read the chart. Mark it with the tools if you like. The tabs change the timeframe.</li>
      <li>Call the next move: <b>Up</b> or <b>Down</b>. Your call and the run use the timeframe with the dot.</li>
      <li>Right <b class="num">+$1,000</b>. Wrong <b class="num">−$500</b>. Level <b class="num">$0</b>.</li>
      <li>Two right in a row <b class="num">+$50</b>. Three <b class="num">+$100</b>.</li>
    </ol>
    <p class="hs-f">New charts every day at 09:00 KST. Study build, not live.<br>Study: crowd numbers come from test players.</p>${again}`, 'How to play');
}
function firstVisitHelp() {                       // the rules open by themselves once, on the very first chart, then never again
  try { if (localStorage.getItem(HELP_KEY)) return; } catch (_) {}
  const tok = S.token;
  setTimeout(() => { if (S.view === 'game' && tok === S.token && spotH.dataset.open !== '1') openHelp(); }, 450);
}

// ---- wiring ----
document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => chart && chart.setTool(b.dataset.tool)));
$('tftabs').addEventListener('click', e => { const b = e.target.closest('.tft'); if (b && !b.disabled) setTf(b.dataset.tf); });
$('rm').addEventListener('click', () => chart && chart.removeSelected()); $('clr').addEventListener('click', () => chart && chart.clearAll());
$('helpbtn').addEventListener('click', openHelp); $('binfo').addEventListener('click', openBoardInfo);
$('rinfo').addEventListener('click', () => { const d = $('rdet'); d.hidden = !d.hidden; $('rinfo').setAttribute('aria-expanded', d.hidden ? 'false' : 'true'); });
$('btnUp').addEventListener('click', () => startRun('up')); $('btnDown').addEventListener('click', () => startRun('down'));
$('next').addEventListener('click', next);
$('enter').addEventListener('click', () => startChart(0));
window.__tape = { S, openHelp, closeSheet, setTf, TFS, resolve, dayScore, shareLine, rankNow, FIELD, startChart, startRun, PUB, get chart() { return chart; }, get P() { return P; } };
})();
