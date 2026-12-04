/* Tape share popup (STUDY). Registers window.TAPE_SHARE_HOOK(payload); app.js calls it from #share and once automatically after the third chart.
   The card is drawn to a <canvas> (1080x1350 post, 1080x1920 story) so it can be shared or saved as a picture.
   SPOILER RULE: only result, amounts, rank, week marks, date, link and the invite are ever drawn or shared. Never tickers, timeframes,
   directions, chart dates or charts: friends have to play the same three blind. window.__tapeShare exposes the drawn text for the tests. */
(function () {
'use strict';
const C = { marble: '#f3eee6', ink: '#1a140f', brass: '#a68445', oak: '#6a4328', wine: '#6d2430', rule: '#e2d8c6', faint: '#d9ccb4' };
const CIN = w => `${w} 40px Cinzel`;
const $ = (r, s) => r.querySelector(s);
const API = window.__tapeShare = { cardText: [], format: 'post', open: false, hrefs: {}, last: {} };

// ---------- words ----------
function tone(p) {
  if (p.wins === p.charts) return { k: 'perfect', head: `${p.wins}/${p.charts}. Clean tape.`, ask: 'Can you match it?' };
  if (p.total > 0) return { k: 'plus', head: 'In the black today.', ask: 'Can you beat me?' };
  return { k: 'minus', head: 'The tape won today.', ask: 'Your turn.' };
}
function linkUrl() { const l = location; return l.origin && l.origin !== 'null' ? l.origin + l.pathname.replace(/index\.html$/, '') : l.href.split(/[?#]/)[0]; }
const shortUrl = () => linkUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
function shareText(p, withUrl) {
  const t = tone(p), body = `Tape · ${p.dateShort}\n${p.line}\n${t.head} Three charts. One call each. ${t.ask}`;
  return withUrl === false ? body : body + '\n' + linkUrl();
}
const fileName = p => `tape-${p.dateShort.toLowerCase().replace(' ', '-')}${API.format === 'story' ? '-story' : ''}.png`;
API.tone = tone; API.shareText = shareText; API.linkUrl = linkUrl;

// ---------- the card ----------
async function loadFonts(all) {
  const specs = ['700 100px Cinzel', '600 40px Cinzel', '400 40px Cinzel', 'italic 400 40px "Libre Baskerville"', '400 40px "Libre Baskerville"'];
  try { await Promise.all(specs.map(f => document.fonts.load(f, all))); await document.fonts.ready; } catch (_) {}
}
function bell(ctx, cx, y, k) {
  ctx.save(); ctx.translate(cx - 16 * k, y); ctx.scale(k, k);
  ctx.strokeStyle = C.brass; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(16, 1); ctx.lineTo(16, 6); ctx.stroke();
  ctx.fillStyle = C.brass; ctx.fill(new Path2D('M5 31 C5 18 8 8 16 8 C24 8 27 18 27 31 Z'));
  ctx.fillStyle = C.oak; ctx.fillRect(2, 31, 28, 3); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(16, 39, 2.6, 0, 7); ctx.fill(); ctx.restore();
}
async function drawCard(canvas, p, fmt) {
  const story = fmt === 'story', W = 1080, H = story ? 1920 : 1350, tn = tone(p), url = shortUrl();
  const strip = p.outcomes.map((o, i) => ({ n: String(i + 1).padStart(2, '0'), amt: o.amtStr, v: o.o === 'W' ? 'Right' : o.o === 'L' ? 'Wrong' : 'Level', neg: o.amt < 0 }));
  const rankA = `#${p.rank}`, rankB = ` ${p.country} this week`;
  const wk = p.week, streakTxt = wk.streak > 1 ? `${wk.streak}-day streak` : '';
  const weekTxt = `Your week ${wk.totalStr}`;
  const all = ['TAPE', p.dateStr, p.totalStr, `${p.wins} of ${p.charts} right`, ...strip.flatMap(s => [s.n, s.amt, s.v]), tn.head, rankA + rankB, ...wk.days.map(d => d.label), weekTxt, streakTxt, 'Three charts. One call each.', 'Can you read the tape?', url, '−$+0123456789,/#·'];
  await loadFonts(all.join(' '));
  canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d'), texts = [];
  ctx.fillStyle = C.marble; ctx.fillRect(0, 0, W, H);
  // brass frame + oak hairline inside it (same as the Hall chart frame)
  ctx.strokeStyle = C.brass; ctx.lineWidth = 14; ctx.strokeRect(43, 43, W - 86, H - 86);
  ctx.strokeStyle = C.oak; ctx.lineWidth = 2; ctx.strokeRect(61, 61, W - 122, H - 122);
  function T(t, x, y, font, color, o = {}) {
    ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; const sp = o.sp || 0, al = o.align || 'center'; if (t) texts.push(t);
    if (!sp) { ctx.textAlign = al; ctx.fillText(t, x, y); return ctx.measureText(t).width; }
    ctx.textAlign = 'left'; const ch = [...t], ws = ch.map(c => ctx.measureText(c).width), w = ws.reduce((a, b) => a + b, 0) + sp * (ch.length - 1);
    let cx = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x; ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + sp; }); return w;
  }
  const hair = (x1, x2, y, col = C.brass, lw = 1.5) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
  const X = 540, L = 110, R = W - 110;
  const sections = [
    { h: 238, f(y) {                                                        // wordmark + date
      bell(ctx, X, y, 1.15);
      ctx.font = '700 128px Cinzel'; const wT = ctx.measureText('T').width; ctx.font = '700 97px Cinzel'; const wA = ctx.measureText('APE').width, x0 = X - (wT * 1.0 + wA + 6) / 2, by = y + 50 + 98;
      ctx.textAlign = 'left'; ctx.fillStyle = C.ink; ctx.textBaseline = 'alphabetic'; ctx.font = '700 128px Cinzel'; ctx.fillText('T', x0, by); ctx.font = '700 97px Cinzel'; ctx.fillText('APE', x0 + wT + 6, by); texts.push('TAPE');
      T(p.dateStr, X, by + 52, '600 30px Cinzel', C.oak, { sp: 7 }); } },
    { h: 204, f(y) {                                                        // the big USD total
      T(p.totalStr, X, y + 134, '700 172px Cinzel', p.total < 0 ? C.wine : C.ink);
      T(`${p.wins} of ${p.charts} right`, X, y + 198, 'italic 400 33px "Libre Baskerville"', C.oak); } },
    { h: 156, f(y) {                                                        // the three results, Hall typography
      hair(L, R, y, C.brass, 2); hair(L, R, y + 156, C.brass, 2); const cw = (R - L) / 3;
      strip.forEach((s, i) => {
        const cx = L + cw * (i + .5); if (i) { ctx.strokeStyle = C.rule; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L + cw * i, y + 20); ctx.lineTo(L + cw * i, y + 136); ctx.stroke(); }
        T(s.n, cx, y + 40, '600 24px Cinzel', C.brass, { sp: 6 });
        let fs = 58; ctx.font = `700 ${fs}px Cinzel`; while (ctx.measureText(s.amt).width > cw - 44 && fs > 30) { fs -= 2; ctx.font = `700 ${fs}px Cinzel`; }
        T(s.amt, cx, y + 98, `700 ${fs}px Cinzel`, s.neg ? C.wine : C.ink);
        T(s.v, cx, y + 136, '600 21px Cinzel', s.neg ? C.wine : C.oak, { sp: 8 }); }); } },
    { h: 110, f(y) {                                                        // tone + rank
      T(tn.head, X, y + 32, 'italic 400 34px "Libre Baskerville"', C.oak);
      ctx.font = '700 46px Cinzel'; const wa = ctx.measureText(rankA).width; ctx.font = '600 40px Cinzel'; const wb = ctx.measureText(rankB).width, x0 = X - (wa + wb) / 2;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.ink; ctx.font = '700 46px Cinzel'; ctx.fillText(rankA, x0, y + 98); ctx.fillStyle = C.ink; ctx.font = '600 40px Cinzel'; ctx.fillText(rankB, x0 + wa, y + 98); texts.push(rankA + rankB); } },
    { h: 134, f(y) {                                                        // the week: label line, seven marks
      const line = streakTxt ? weekTxt + '  ·  ' + streakTxt : weekTxt; T(line, X, y + 20, '600 24px Cinzel', C.oak, { sp: 6 });
      const step = 104, x0 = X - step * 3, cy = y + 70;
      wk.days.forEach((d, i) => {
        const cx = x0 + step * i;
        if (d.state === 'played') { ctx.fillStyle = C.brass; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.fill(); }
        else if (d.state === 'missed') { ctx.strokeStyle = C.oak; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.stroke(); }
        else if (d.state === 'today') { ctx.strokeStyle = C.brass; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke(); }
        else { ctx.fillStyle = C.faint; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill(); }
        if (d.today) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, 25, 0, 7); ctx.stroke(); }
        T(d.label, cx, y + 126, `${d.today ? 700 : 600} 22px Cinzel`, d.today ? C.ink : C.oak); }); } },
    { h: 164, f(y) {                                                        // invite + link
      hair(X - 60, X + 60, y, C.brass, 2);
      T('Three charts. One call each.', X, y + 52, 'italic 400 34px "Libre Baskerville"', C.oak);
      T('Can you read the tape?', X, y + 100, '700 38px Cinzel', C.ink, { sp: 2 });
      T(url, X, y + 152, '600 27px Cinzel', C.brass, { sp: 4 }); } }
  ];
  const padT = story ? 250 : 104, padB = story ? 300 : 104, sum = sections.reduce((a, s) => a + s.h, 0), free = H - padT - padB - sum, wts = [1, 1, 1, 1, 1.5], wsum = wts.reduce((a, b) => a + b, 0);
  const gap = Math.min(free / wsum, story ? 130 : 70); let y = padT + Math.max(0, (free - gap * wsum) / 2);
  sections.forEach((s, i) => { s.f(y); y += s.h + gap * (wts[i] || 0); });
  API.cardText.length = 0; texts.forEach(t => API.cardText.push(t));
  canvas.setAttribute('aria-label', `Tape share card: ${p.dateStr}, ${p.totalStr}, ${p.wins} of ${p.charts} right, #${p.rank} ${p.country} this week.`);
  return { w: W, h: H };
}
API.drawCard = drawCard;

// ---------- the popup ----------
let P = null, spot = null, blob = null, lastFocus = null, busy = 0;
function build() {
  if (spot.dataset.built) return; spot.dataset.built = '1';
  spot.innerHTML = `<div class="sp-sheet" role="dialog" aria-modal="true" aria-labelledby="sptitle" tabindex="-1">
    <button class="sp-x" type="button" id="spx" aria-label="Close"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3 L15 15 M15 3 L3 15" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></button>
    <div class="sp-head"><div class="sp-k">The day is done</div><h2 class="sp-t" id="sptitle">Share your day</h2><span class="sp-rule"></span></div>
    <div class="sp-fmt" role="tablist" aria-label="Card shape"><button type="button" role="tab" id="spfpost" aria-selected="true" data-f="post">Post</button><button type="button" role="tab" id="spfstory" aria-selected="false" data-f="story">Story</button></div>
    <div class="sp-card" id="spcard"><canvas id="sharecard" width="1080" height="1350" role="img"></canvas></div>
    <p class="sp-msg" id="spmsg" role="status" aria-live="polite"></p>
    <button class="btn ink sp-primary" type="button" id="spshare">Share</button>
    <div class="sp-sec"><button type="button" id="spcopy">Copy text</button><button type="button" id="spsave">Save image</button></div>
    <div class="sp-links"><span class="k">Send via</span><a id="spwa" target="_blank" rel="noopener noreferrer">WhatsApp</a><a id="sptg" target="_blank" rel="noopener noreferrer">Telegram</a><a id="spxl" target="_blank" rel="noopener noreferrer">X</a></div>
  </div>`;
  $(spot, '#spx').addEventListener('click', close);
  spot.addEventListener('click', e => { if (e.target === spot) close(); });
  spot.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => setFormat(b.dataset.f)));
  $(spot, '#spshare').addEventListener('click', doShare); $(spot, '#spcopy').addEventListener('click', doCopy); $(spot, '#spsave').addEventListener('click', doSave);
}
const DEFAULT_MSG = 'No charts, no tickers. Friends play the same three, blind.';
function say(t, ms) { const m = $(spot, '#spmsg'); m.textContent = t; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { m.textContent = DEFAULT_MSG; }, ms); }
function flash(btn, label, ms = 1800) { const old = btn.dataset.l || (btn.dataset.l = btn.textContent); btn.textContent = label; btn.classList.add('done'); clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, ms); }
function links() {
  const full = shareText(P, true), body = shareText(P, false), url = linkUrl();
  const h = { whatsapp: 'https://wa.me/?text=' + encodeURIComponent(full), telegram: 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(body), x: 'https://x.com/intent/post?text=' + encodeURIComponent(full) };
  $(spot, '#spwa').href = h.whatsapp; $(spot, '#sptg').href = h.telegram; $(spot, '#spxl').href = h.x; API.hrefs = h; API.last.text = full;
}
async function render() {
  const my = ++busy, cv = $(spot, '#sharecard'); blob = null;
  await drawCard(cv, P, API.format); if (my !== busy) return;
  $(spot, '#spcard').classList.toggle('story', API.format === 'story');
  blob = await new Promise(res => cv.toBlob(res, 'image/png')); API.ready = true;
}
async function setFormat(f) {
  API.format = f; spot.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-selected', b.dataset.f === f ? 'true' : 'false'));
  API.ready = false; await render();
}
function open(p) {
  P = p; spot = p.spot || document.getElementById('sharespot'); build();
  if (spot.dataset.open === '1') return;
  lastFocus = document.activeElement; API.ready = false; links(); say(DEFAULT_MSG);
  spot.hidden = false; spot.dataset.open = '1'; API.open = true; document.body.classList.add('sp-lock');
  void spot.offsetWidth; spot.classList.add('on');
  document.addEventListener('keydown', onKey, true);
  setFormat(API.format).then(() => { const b = $(spot, '#spshare'); if (b && spot.dataset.open === '1') b.focus({ preventScroll: true }); });
}
function close() {
  if (!spot || spot.dataset.open !== '1') return;
  spot.dataset.open = '0'; API.open = false; spot.classList.remove('on'); document.body.classList.remove('sp-lock'); document.removeEventListener('keydown', onKey, true);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; const el = spot;
  setTimeout(() => { if (el.dataset.open !== '1') el.hidden = true; }, reduce ? 0 : 300);
  if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (_) {}
}
function onKey(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
  if (e.key !== 'Tab') return;
  const f = [...spot.querySelectorAll('button:not([disabled]),a[href]')].filter(x => x.offsetParent !== null); if (!f.length) return;
  const a = document.activeElement, i = f.indexOf(a);
  if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
  const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok;
}
async function doCopy() { const ok = await copyText(shareText(P, true)); flash($(spot, '#spcopy'), ok ? 'Copied' : 'Select the text'); say(ok ? 'Copied' : 'Could not copy. Use Share or Save image.', 1800); API.last.copied = ok; }
function doSave() {
  if (!blob) { say('One moment…', 900); return; }
  const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = fileName(P); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  flash($(spot, '#spsave'), 'Saved'); say('Saved ' + fileName(P), 1800);
}
async function doShare() {
  const btn = $(spot, '#spshare'), full = shareText(P, true), body = shareText(P, false), url = linkUrl();
  const file = blob ? new File([blob], fileName(P), { type: 'image/png' }) : null;       // built before the tap, so share() runs inside the user gesture
  try {
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { API.last.via = 'files'; await navigator.share({ files: [file], text: full }); say('Shared', 1800); return; }
    if (navigator.share) { API.last.via = 'text'; await navigator.share({ title: 'Tape', text: body, url }); say('Shared', 1800); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; API.last.err = String(e && e.name || e); }
  API.last.via = 'copy'; const ok = await copyText(full); flash(btn, ok ? 'Copied' : 'Use Copy text'); say(ok ? 'Copied. Paste it anywhere.' : 'Could not copy. Use Save image.', 2200);
}
window.TAPE_SHARE_HOOK = open; API.close = close;
})();
