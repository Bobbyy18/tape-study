/* Ranking engine for the Tape study. STUDY ONLY: the other players are the example field in field.js; 'You' is only what was actually played here.
   Country board: this week's total bucks only (competition ranking: equal bucks share a rank, the next rank skips). No tie-break exists.
   The World: countries ranked by average weekly bucks among players who played at least one chart this week. A country needs 20 such players to be ranked.
   Week = Monday 00:00 UTC to the next Monday 00:00 UTC. Season = the calendar month (UTC). */
(function () {
const DAY = 86400000, MIN_PLAYED = 20;
const utc = s => Date.parse(s + 'T00:00:00Z'), iso = ms => new Date(ms).toISOString().slice(0, 10);
function windows(dayStr) {                       // week and season that contain the study day
  const t = utc(dayStr), dow = (new Date(t).getUTCDay() + 6) % 7;      // Monday = 0
  const ws = t - dow * DAY, d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth();
  const ms = Date.UTC(y, m, 1), me = Date.UTC(y, m + 1, 1);
  return { week: { start: iso(ws), endExcl: iso(ws + 7 * DAY), last: iso(ws + 6 * DAY) }, month: { start: iso(ms), endExcl: iso(me), y, m, days: (me - ms) / DAY, dayNo: d.getUTCDate() } };
}
const inWin = (day, w) => utc(day) >= utc(w.start) && utc(day) < utc(w.endExcl);
function entry(handle, cc, byDay, W, dayScore, you) {   // byDay: { 'YYYY-MM-DD': 'WLW' }
  let week = 0, wins = 0, charts = 0, season = 0, sDays = 0;
  for (const [day, seq] of Object.entries(byDay)) {
    if (!seq) continue; const s = dayScore(seq.split(''));
    if (inWin(day, W.week)) { week += s.total; wins += s.wins; charts += seq.length; }
    if (inWin(day, { start: W.month.start, endExcl: W.month.endExcl })) { season += s.total; sDays++; }
  }
  return { handle, cc, week, wins, charts, season, sDays, you: !!you };
}
function competition(list, key) {                 // list sorted by key desc; equal keys share a rank, the next rank skips
  const out = []; let rank = 0;
  list.forEach((e, i) => { if (i === 0 || e[key] !== list[i - 1][key]) rank = i + 1; out.push({ e, rank, tied: (i > 0 && e[key] === list[i - 1][key]) || (i + 1 < list.length && e[key] === list[i + 1][key]) }); });
  return out;
}
const order = key => (a, b) => b[key] - a[key] || (a.you - b.you) || (a.handle < b.handle ? -1 : a.handle > b.handle ? 1 : 0);  // order among equal people is display only
function countryAvgs(pool, field) {
  const by = {};
  for (const e of pool) {
    if (!e.charts) continue;
    const g = by[e.cc] || (by[e.cc] = { cc: e.cc, total: 0, played: 0, you: false });
    g.total += e.week; g.played += 1; if (e.you) g.you = true;
  }
  const nameOf = cc => (field.countries.find(c => c[1] === cc) || [cc, cc])[0];
  const rows = field.countries.map(([name, cc]) => {
    const g = by[cc] || { cc, total: 0, played: 0, you: false };
    return { name, cc, total: g.total, played: g.played, avg: g.played ? g.total / g.played : 0, you: g.you };
  });
  const ranked = rows.filter(r => r.played >= MIN_PLAYED).sort((a, b) => b.avg - a.avg || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const unranked = rows.filter(r => r.played < MIN_PLAYED).sort((a, b) => b.played - a.played || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { ranked: competition(ranked, 'avg'), unranked };
}
function compute({ field, youDays, country, studyDay, dayScore }) {
  const W = windows(studyDay), cc = (field.countries.find(c => c[0] === country) || [country, '??'])[1];
  const all = field.players.map(p => { const byDay = {}; field.meta.days.forEach((d, i) => { byDay[d] = p[2 + i]; }); return entry(p[0], p[1], byDay, W, dayScore, false); }).filter(e => e.charts > 0);
  const you = entry('You', cc, youDays, W, dayScore, true); const hasYou = you.charts > 0;
  const pool = hasYou ? all.concat(you) : all;
  const ctry = pool.filter(e => e.cc === cc), ctryW = competition(ctry.slice().sort(order('week')), 'week');
  const world = countryAvgs(pool, field);
  return { W, cc, you, hasYou, country: ctryW, youCountry: ctryW.find(r => r.e.you),
    worldCountries: world.ranked, worldUnranked: world.unranked, players: pool,
    counts: { country: ctryW.length, worldCountries: world.ranked.length, unranked: world.unranked.length }, minPlayed: MIN_PLAYED };
}
window.TapeRank = { compute, windows, competition, countryAvgs, MIN_PLAYED };
})();
