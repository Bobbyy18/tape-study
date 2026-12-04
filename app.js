/* Tape daily three: home -> chart 1 -> 2 -> 3 -> day done with streak bonuses and a share line. STUDY ONLY.
   Pinned to pipeline day 2026-12-02 (v2). The sealed part of each chart is loaded only when the player makes the call. */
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
const HINT = COARSE
  ? { rect: 'Rectangle: tap one corner, then the opposite corner.', trend: 'Trendline: tap the start, then the end.', arrow: 'Arrow: tap the tail, then the point.', hline: 'Horizontal line: tap where you want it.' }
  : { rect: 'Rectangle: drag from one corner to the other.', trend: 'Trendline: drag from the start to the end.', arrow: 'Arrow: drag from the tail to the point.', hline: 'Horizontal line: click where you want it.' };
const FIELD = window.TAPE_FIELD, COUNTRIES_FIELD = FIELD.countries.map(c => c[0]).sort();
const STUDY_DAY = '2026-12-02';        // pinned study day (UTC); the week and the season are computed from it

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
function tzText(tz, daily) { return daily ? '' : tz === 'UTC' ? ', UTC' : tz === 'Asia/Hong_Kong' ? ', Hong Kong time' : tz === 'America/New_York' ? ', New York time' : ''; }

// ---- home ----
function nextBell(now) { const d = new Date(now); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); }
function tick() {
  const now = Date.now(), nb = nextBell(now), ms = nb - now, h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  $('timer').textContent = `${pl(h, 'hour')} ${pl(m, 'minute')}`;
  const dn = $('dnext'); if (dn) dn.textContent = `Next charts in ${h}h ${m}m`;
  $('topbar').textContent = `Tape · 02 Dec 26 · ${h}h ${m}m to the bell`;
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', weekday: 'long', day: 'numeric', month: 'long' }).formatToParts(new Date(nb)), g = t => f.find(p => p.type === t).value;
  $('when').textContent = `Next bell · ${g('weekday')}, ${g('day')} ${g('month')} · 09:00 KST`;
}
setInterval(tick, 1000); tick();

// ---- chart screen ----
$('tools').innerHTML = TOOLS.map(([k, n]) => `<button type="button" class="tool" data-tool="${k}" aria-pressed="false">${ICON[k]}<span>${n}</span></button>`).join('');
function sync() {
  if (!chart || !chart.drawings) return;
  document.querySelectorAll('.tool').forEach(b => { const on = chart.tool === b.dataset.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('tools').classList.toggle('locked', chart.locked);
  $('rm').disabled = chart.locked || chart.sel == null; $('clr').disabled = chart.locked || !chart.drawings.length;
  if (S.phase === 'analyse') {
    $('hint').className = 'hint';
    $('hint').textContent = chart.pending ? 'Now tap the second point. Esc to cancel.' : chart.tool ? HINT[chart.tool] : chart.sel != null ? 'Drag a handle to change it. Remove deletes it.' : 'Drag the chart to look back. Pick a tool to mark it.';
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
  $('tftabs').innerHTML = L.map(t => `<button type="button" role="tab" class="tft${t.tf === S.tf ? ' on' : ''}${t.base ? ' base' : ''}" data-tf="${t.tf}" aria-selected="${t.tf === S.tf}"${!t.available || lock ? ' disabled' : ''}${t.available ? '' : ` title="${t.why}" aria-disabled="true"`}>${tfShort(t)}</button>`).join('<span class="dot" aria-hidden="true">·</span>');
  $('tfnote').textContent = `Call and run on ${base.tf}` + (off.length ? ` · ${off.map(t => t.tf).join(', ')} not available here` : '');
  $('tfrow').classList.toggle('locked', lock);
}
function setTf(tf) {
  if (S.phase !== 'analyse' || tf === S.tf) return false;
  const t = TFS(S.k).find(x => x.tf === tf); if (!t || !t.available) return false;
  mountChart(t, chart.exportDrawings()); sync(); return true;
}
function startChart(k) {
  S.k = k; S.phase = 'analyse'; S.call = null; S.sealed = null; S.bar = 0; S.token++;
  P = CH[k];
  mountChart(TFS(k).find(t => t.base), null);
  $('gmid').textContent = `Chart ${two(k + 1)} of ${two(N)}`;
  document.title = 'Tape'; setView('game'); view(); sync(); window.scrollTo(0, 0);
}
function setView(v) { S.view = v; document.body.dataset.view = v; }
const ticks = k => Array.from({ length: P.run }, (_, i) => `<i class="${i < k ? 'f' : ''}"></i>`).join('');
function view() {
  document.body.dataset.phase = S.phase;
  const up = S.call === 'up', cc = fx(P.call_close, P.decx);
  if (S.phase === 'analyse') {
    $('title').textContent = 'Call the next move.';
    $('sub').textContent = `Read it, mark it, then call it. After your call the chart runs ${P.run} more bars.`;
    $('rcell').innerHTML = '<span class="k">Ticker</span><span class="v hid">Hidden until it runs</span>';
    $('note').innerHTML = `<span class="k">Your call is on the last close</span><b class="num">${cc}</b>`;
    ['btnUp', 'btnDown'].forEach(i => { $(i).disabled = false; $(i).className = 'btn ' + (i === 'btnUp' ? 'ink' : 'wineb'); });
    $('under').style.display = '';
  } else if (S.phase === 'running') {
    $('title').textContent = 'The chart is running.';
    $('sub').textContent = `Called ${S.call} on the close at ${cc}. Bar ${S.bar} of ${P.run}.`;
    $('rcell').innerHTML = `<span class="k">Bar</span><span class="v num">${S.bar} / ${P.run}</span><div class="ticks">${ticks(chart.shown)}</div>`;
    $('note').innerHTML = `<span class="k">Scored on</span>the close of bar ${P.run} against <b class="num">${cc}</b>`;
    $('btnUp').disabled = $('btnDown').disabled = true;
    $('btnUp').className = 'btn ' + (up ? 'ink' : 'wineb dim'); $('btnDown').className = 'btn ' + (!up ? 'wine-fill' : 'wineb dim');
    $('hint').className = 'hint lock'; $('hint').textContent = `Call locked · ${up ? 'Up' : 'Down'}`;
  }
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
function showResult() {
  const k = S.k, sealed = S.sealed, R = sealed.reveal, r = S.results[k], row = dayScore(S.outcomes).rows[k], prev = k ? dayScore(S.outcomes.slice(0, k)).rows.slice(-1)[0].streak : 0;
  const pct = (sealed.run_close / P.call_close - 1) * 100;
  S.phase = 'result'; view();
  const hi = r.dir === 'up' ? 'higher' : 'lower';
  $('title').textContent = r.dir === 'tie' ? 'Level. It closed where you called.' : `${r.outcome === 'W' ? 'Right' : 'Wrong'}. It closed ${hi}.`;
  $('sub').textContent = 'The name is out. Here is what you were reading.';
  $('ledger').innerHTML = `<tr><td class="l">Ticker</td><td><b class="sym">${symHtml(R.ticker)}</b> · ${R.name}</td></tr>
   <tr><td class="l">Timeframe</td><td>${R.timeframe_label}${tzText(P.tz, P.daily)}</td></tr>
   <tr><td class="l">Day of the call</td><td>${R.call_day}</td></tr>
   <tr><td class="l">Dates</td><td>${R.dates}</td></tr>
   <tr><td class="l">The run</td><td class="num">${P.run} bars · ${fx(P.call_close, P.decx)} → ${fx(sealed.run_close, P.decx)} · ${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%</td></tr>`;
  $('bucks').textContent = money(row.amt);
  $('score').classList.toggle('loss', row.amt < 0);
  $('why').textContent = r.dir === 'tie' ? `You called ${S.call}. Close of bar ${P.run} equals the call close.` : `You called ${S.call}. Close of bar ${P.run} against the close at the call.`;
  const [bonus, note] = streakText(row, prev);
  $('sb').innerHTML = `<tr><td class="l">Streak bonus</td><td class="r num"><b>${bonus}</b> · ${note}</td></tr>
   <tr><td class="l">Day so far</td><td class="r num"><b>${money(row.total)}</b> · ${row.wins} of ${k + 1} right</td></tr>`;
  $('next').textContent = k + 1 < N ? `Next chart · ${two(k + 2)} of ${two(N)}` : 'See the day';
  document.title = 'Tape · ' + $('title').textContent;
}
async function startRun(call) {
  if (S.phase !== 'analyse' || S.view !== 'game') return;
  const baseTf = TFS(S.k).find(t => t.base).tf; if (S.tf !== baseTf) setTf(baseTf);   // the run replays on the base timeframe, with the marks carried over
  const my = ++S.token, k = S.k; S.phase = 'running'; S.call = call; S.bar = 1; chart.lock(); view(); renderTfTabs();
  let sealed; try { sealed = await loadSealed(k); } catch (e) { S.phase = 'analyse'; chart.locked = false; view(); return; }
  if (my !== S.token) return; S.sealed = sealed;
  chart.appendRun(sealed.run_bars); chart.beginRun(`Your call · ${call === 'up' ? 'Up' : 'Down'}`); view(); sync();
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
  setView('done'); $('gmid').textContent = 'The Day'; document.title = 'Tape · The day'; window.scrollTo(0, 0);
  const big = $('dtot'); big.textContent = money(D.total); big.classList.toggle('loss', D.total < 0);
  $('dof').textContent = `${D.wins} of ${N} right`;
  S.open = null;
  const verdictOf = o => o === 'W' ? 'Right' : o === 'L' ? 'Wrong' : 'Level';
  $('dstrip').innerHTML = D.rows.map((r, i) => `<div class="sc${r.amt < 0 ? ' l' : ''}" role="listitem"><span class="sn">${two(i + 1)}</span><span class="sa num">${money(r.amt)}</span><span class="sv">${verdictOf(r.o)}</span></div>`).join('');
  let sumParts = [];
  $('drows').innerHTML = D.rows.map((r, i) => {
    const R = SEALED[i + 1].reveal, res = S.results[i], c = CH[i], sealed = SEALED[i + 1];
    const verdict = r.o === 'W' ? 'right' : r.o === 'L' ? 'wrong' : 'level';
    const extra = r.o === 'W' ? (r.bonus ? ` · +$${r.bonus}, ${r.streak === 2 ? 'two' : 'three'} in a row` : ' · first right') : r.o === 'L' ? ' · streak reset' : ' · streak kept';
    sumParts.push(r.amt);
    const day = R.call_day.replace(/^(\w{3})\w*, (\d+) (\w{3})\w* (\d{4})$/, '$1 $2 $3 $4');
    const pct = (sealed.run_close / c.call_close - 1) * 100;
    return `<div class="drow" data-i="${i}"><button type="button" class="dh" id="dh${i}" aria-expanded="false" aria-controls="dd${i}"><span class="n">${two(i + 1)}</span><span class="t">${R.name} · ${R.timeframe_label.toLowerCase()}</span><span class="amt num ${r.amt < 0 ? 'l' : ''}">${money(r.amt)}</span><span class="chev" aria-hidden="true">▾</span></button>
      <div class="dd" id="dd${i}" role="region" aria-labelledby="dh${i}" hidden>
        <div class="dl"><span class="sym">${symHtml(R.ticker)}</span> · ${day}</div>
        <div class="dl">Called ${res.call} · ${verdict}${extra}</div>
        <div class="dl num">${fx(c.call_close, c.decx)} → ${fx(sealed.run_close, c.decx)} · ${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}% over ${c.run} bars</div>
        <div class="dpic"></div>
      </div></div>`;
  }).join('');
  $('dsum').innerHTML = `<span>${sumParts.map((a, i) => i === 0 ? (a < 0 ? '−$' : '$') + usd(a) : (a < 0 ? ' − $' : ' + $') + usd(a)).join('')}</span><span>= ${money(D.total)}</span>`;
  S.you[STUDY_DAY] = S.outcomes.join('');          // You = only what was actually played in this study; replaced if the day is replayed
  updateShare(); tick(); autoShare();
}
// one chart open at a time; its settled picture (base timeframe, with the player's marks) exists in the page only while open
function toggleRow(i) {
  const was = S.open; S.open = was === i ? null : i;
  document.querySelectorAll('#drows .drow').forEach(r => {
    const k = +r.dataset.i, on = k === S.open, dd = r.querySelector('.dd');
    r.classList.toggle('open', on); r.querySelector('.dh').setAttribute('aria-expanded', on ? 'true' : 'false'); dd.hidden = !on;
    r.querySelector('.dpic').innerHTML = on ? `<div class="pframe">${(S.snaps[k] || '').replace(/ width="\d+" height="\d+"/, '')}</div>` : '';
  });
  if (S.open != null) { const r = document.querySelector(`#drows .drow[data-i="${S.open}"]`); r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function rankNow() { return TapeRank.compute({ field: FIELD, youDays: S.you, country: S.country, studyDay: STUDY_DAY, dayScore }); }
const rk = r => (r.tied ? '=' : '') + r.rank.toLocaleString('en-US');
function updateShare() {
  const D = dayScore(S.outcomes), R = rankNow(), rank = R.youCountry.rank;
  $('sline').textContent = shareLine(D.wins, D.total, S.country, rank);
  $('drank').innerHTML = `<div class="rl"><b class="num">#${rank}</b> ${S.country} this week<span class="sep"> · </span><button type="button" class="tl" id="ctrychange">change</button></div>` +
    (S.confirmed ? '' : `<div class="rs">${S.country} is suggested for you.<button type="button" class="tl" id="ctryconfirm">Confirm</button></div>`);
  $('ctrychange').addEventListener('click', () => showBoard(true));
  const cf = $('ctryconfirm'); if (cf) cf.addEventListener('click', () => { S.confirmed = true; updateShare(); });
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
  const b = $('share'); b.textContent = ok ? 'Copied' : 'Select and copy the line'; b.classList.toggle('done', ok);
  if (!ok) { $('sline').classList.remove('sr'); }
  clearTimeout(openShare.t); openShare.t = setTimeout(() => { b.textContent = 'Share your day'; b.classList.remove('done'); }, 1800);
}
// Auto-open: once per day, a beat after the day-done page appears after the third chart. Remembered in localStorage, so a reload does not reopen it.
const AUTO_KEY = 'tape.share.auto.' + STUDY_DAY, AUTO_BEAT = 1100;
function autoShare() {
  try { if (localStorage.getItem(AUTO_KEY)) return; } catch (_) {}
  const tok = S.token;
  setTimeout(() => {
    if (S.view !== 'done' || tok !== S.token || typeof window.TAPE_SHARE_HOOK !== 'function' || document.getElementById('sharespot').dataset.open === '1') return;
    try { localStorage.setItem(AUTO_KEY, '1'); } catch (_) {}
    window.TAPE_SHARE_HOOK(Object.assign(sharePayload(), { auto: true }));
  }, AUTO_BEAT);
}
$('share').addEventListener('click', openShare);
$('drows').addEventListener('click', e => { const h = e.target.closest('.dh'); if (h) toggleRow(+h.closest('.drow').dataset.i); });

// ---- the board (reached from day done) ----
function boardRows(list) {
  const yi = list.findIndex(r => r.e.you), top = list.slice(0, 5), row = r => {
    const e = r.e;
    return `<div class="br${e.you ? ' you' : ''}"><span class="r">${rk(r)}</span><span class="n">${e.handle}</span><span class="c">${e.wins}/${e.charts}</span><span class="b num">${money(e.week)}</span></div>`;
  };
  let h = top.map(row).join('');
  if (yi >= 5) { if (yi > 5) h += '<div class="br gap">· · ·</div>'; h += row(list[yi]); }
  return h;
}
function worldRows(R) {
  const row = r => `<div class="br nation${r.e.you ? ' you' : ''}"><span class="r">${rk(r)}</span><span class="n">${r.e.name}</span><span class="b num">${money(Math.round(r.e.avg))} · ${r.e.played} played</span></div>`;
  let h = R.worldCountries.map(row).join('');
  if (R.worldUnranked.length) {
    h += `<div class="unrk"><div class="k">Not ranked yet · needs 20 players</div>${R.worldUnranked.map(e => `<div class="ur">${e.name} · ${e.played} played</div>`).join('')}</div>`;
  }
  return h;
}
function renderBoard() {
  const R = rankNow(), W = R.W, world = S.boardTab === 'world', pick = S.changing;
  const f = (d, o) => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(d + 'T00:00:00Z'));
  $('bweek').textContent = `${f(W.week.start, { weekday: 'long', day: 'numeric', month: 'long' })} – ${f(W.week.last, { weekday: 'long', day: 'numeric', month: 'long' })}. Clears at Monday’s bell.`;
  $('tabCountryName').textContent = S.country;
  $('tabWorld').classList.toggle('on', world && !pick);
  $('tabCountry').classList.toggle('on', !world || pick);
  $('tabWorld').setAttribute('aria-selected', world && !pick ? 'true' : 'false');
  $('tabCountry').setAttribute('aria-selected', !world || pick ? 'true' : 'false');
  $('tabCountry').setAttribute('aria-expanded', pick ? 'true' : 'false');
  $('bcol').textContent = world ? 'Avg · Played' : 'Right · USD';
  $('blist').innerHTML = world ? worldRows(R) : boardRows(R.country);
  $('blist').hidden = pick; $('bcol').parentElement.hidden = pick;
  const box = $('bpick'); box.hidden = !pick;
  if (pick) {
    box.innerHTML = `<div class="ph"><div class="k">Choose your country</div><button type="button" class="lnk" id="bpickclose">Close</button></div>
      <div class="plist" role="listbox" aria-label="Country">${COUNTRIES_FIELD.map(c => `<button type="button" role="option" data-country="${c}" class="${c === S.country ? 'on' : ''}" aria-selected="${c === S.country}">${c}</button>`).join('')}</div>`;
    $('bpickclose').addEventListener('click', () => { S.changing = false; S.boardTab = 'country'; renderBoard(); });
    box.querySelectorAll('[data-country]').forEach(b => b.addEventListener('click', () => setCountry(b.dataset.country)));
  }
  $('bctry').hidden = pick || world;
  $('bctry').innerHTML = (pick || world) ? '' : (S.confirmed ? '' : `${S.country} is suggested for you.<button type="button" id="bconfirm">Confirm</button>`);
  const mn = new Date(Date.UTC(W.month.y, W.month.m, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  $('bseason').innerHTML = `<div class="k">The season · ${mn} ${W.month.y} · day ${W.month.dayNo} of ${W.month.days}<span class="rest"> · Trophy at month end</span></div>`;
  const cf = $('bconfirm'); if (cf) cf.addEventListener('click', () => { S.confirmed = true; updateShare(); renderBoard(); });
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
  document.title = 'Tape'; setView('home'); document.body.dataset.phase = 'analyse'; window.scrollTo(0, 0); tick();
}

// ---- wiring ----
document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => chart && chart.setTool(b.dataset.tool)));
$('tftabs').addEventListener('click', e => { const b = e.target.closest('.tft'); if (b && !b.disabled) setTf(b.dataset.tf); });
$('rm').addEventListener('click', () => chart && chart.removeSelected()); $('clr').addEventListener('click', () => chart && chart.clearAll());
$('btnUp').addEventListener('click', () => startRun('up')); $('btnDown').addEventListener('click', () => startRun('down'));
$('next').addEventListener('click', next); $('replay').addEventListener('click', playAgain);
$('enter').addEventListener('click', () => startChart(0));
window.__tape = { S, setTf, TFS, resolve, dayScore, shareLine, rankNow, FIELD, startChart, startRun, PUB, get chart() { return chart; }, get P() { return P; } };
})();
