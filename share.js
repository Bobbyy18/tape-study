/* Tape share popup (STUDY). Registers window.TAPE_SHARE_HOOK(payload); app.js calls it from #share and once automatically after the third chart.
   The card is drawn to a <canvas> (1080x1350 post, 1080x1920 story) so it can be shared or saved as a picture.
   SPOILER RULE: only result, amounts, rank, week marks, date and the link are ever drawn or shared. Never tickers, timeframes,
   directions (no arrows, no Up/Down), chart dates or charts: friends have to play the same three blind.
   The three results are colour-only squares (brass / wine / faint). window.__tapeShare exposes the drawn text for the tests. */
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
  const body = `Tape · ${p.dateShort}\n${p.line}`;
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
  const story = fmt === 'story', W = 1080, H = story ? 1920 : 1350, url = shortUrl();
  const strip = p.outcomes.map(o => ({ o: o.o, amt: o.amtStr, neg: o.amt < 0 }));
  const rankA = `#${p.rank}`, rankB = ` ${p.country} this week`;
  const wk = p.week;
  const all = ['TAPE', p.dateStr, p.totalStr, ...strip.map(s => s.amt), rankA + rankB, ...wk.days.map(d => d.label), url, '−$+0123456789,/#·'];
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
    { h: 172, f(y) {                                                        // the big USD total
      T(p.totalStr, X, y + 148, '700 172px Cinzel', p.total < 0 ? C.wine : C.ink); } },
    { h: 228, f(y) {                                                        // the three results: colour-only squares (brass right, wine wrong, faint level). No arrows, no Up/Down.
      const size = 148, gap = 28, total = size * 3 + gap * 2, x0 = X - total / 2, ty = y + 4, rr = 6;
      API.tileBoxes = [];
      strip.forEach((s, i) => {
        const x = x0 + i * (size + gap), col = s.o === 'W' ? C.brass : s.o === 'L' ? C.wine : C.faint;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + rr, ty); ctx.arcTo(x + size, ty, x + size, ty + size, rr); ctx.arcTo(x + size, ty + size, x, ty + size, rr); ctx.arcTo(x, ty + size, x, ty, rr); ctx.arcTo(x, ty, x + size, ty, rr); ctx.closePath(); ctx.fill();
        API.tileBoxes.push({ x, y: ty, w: size, h: size, o: s.o, col });
        T(s.amt, x + size / 2, ty + size + 50, '700 36px Cinzel', s.neg ? C.wine : C.ink);
      }); } },
    { h: 62, f(y) {                                                         // rank
      ctx.font = '700 46px Cinzel'; const wa = ctx.measureText(rankA).width; ctx.font = '600 40px Cinzel'; const wb = ctx.measureText(rankB).width, x0 = X - (wa + wb) / 2;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.ink; ctx.font = '700 46px Cinzel'; ctx.fillText(rankA, x0, y + 48); ctx.fillStyle = C.ink; ctx.font = '600 40px Cinzel'; ctx.fillText(rankB, x0 + wa, y + 48); texts.push(rankA + rankB); } },
    { h: 108, f(y) {                                                        // the week: seven marks only (no week-total caption)
      const step = 104, x0 = X - step * 3, cy = y + 24;
      wk.days.forEach((d, i) => {
        const cx = x0 + step * i;
        if (d.state === 'played') { ctx.fillStyle = C.brass; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.fill(); }
        else if (d.state === 'missed') { ctx.strokeStyle = C.oak; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.stroke(); }
        else if (d.state === 'today') { ctx.strokeStyle = C.brass; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke(); }
        else { ctx.fillStyle = C.faint; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill(); }
        if (d.today) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, 25, 0, 7); ctx.stroke(); }
        T(d.label, cx, y + 80, `${d.today ? 700 : 600} 22px Cinzel`, d.today ? C.ink : C.oak); }); } },
    { h: 64, f(y) {                                                         // link
      hair(X - 60, X + 60, y, C.brass, 2);
      T(url, X, y + 48, '600 27px Cinzel', C.brass, { sp: 4 }); } }
  ];
  const padT = story ? 240 : 128, padB = story ? 240 : 128, sum = sections.reduce((a, s) => a + s.h, 0), free = H - padT - padB - sum, wts = [1, 1.15, 1.15, 1, 1], wsum = wts.reduce((a, b) => a + b, 0);
  const gap = Math.min(free / wsum, story ? 88 : 56); let y = padT + Math.max(0, (free - gap * wsum) / 2);
  sections.forEach((s, i) => { s.f(y); y += s.h + gap * (wts[i] || 0); });
  API.cardText.length = 0; texts.forEach(t => API.cardText.push(t));
  canvas.setAttribute('aria-label', `Tape share card: ${p.dateStr}, ${p.totalStr}, #${p.rank} ${p.country} this week.`);
  return { w: W, h: H };
}
API.drawCard = drawCard;

// ---------- the popup ----------
let P = null, spot = null, blob = null, lastFocus = null, busy = 0;
function build() {
  if (spot.dataset.built) return; spot.dataset.built = '1';
  spot.innerHTML = `<div class="sp-sheet" role="dialog" aria-modal="true" aria-labelledby="sptitle" tabindex="-1">
    <button class="sp-x" type="button" id="spx" aria-label="Close"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3 L15 15 M15 3 L3 15" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></button>
    <h2 class="sr" id="sptitle">Share your day</h2>
    <div class="sp-fmt" role="tablist" aria-label="Card shape"><button type="button" role="tab" id="spfpost" aria-selected="true" data-f="post">Post</button><button type="button" role="tab" id="spfstory" aria-selected="false" data-f="story">Story</button></div>
    <div class="sp-card" id="spcard"><canvas id="sharecard" width="1080" height="1350" role="img"></canvas></div>
    <p class="sp-msg" id="spmsg" role="status" aria-live="polite"></p>
    <button class="pill sp-primary" type="button" id="spshare">Share</button>
    <div class="sp-icons">
      <button type="button" class="sp-i" id="spcopy" title="Copy text"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="9.5" height="9.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M13 4.5V3.8a.8.8 0 0 0-.8-.8H3.8a.8.8 0 0 0-.8.8v8.4a.8.8 0 0 0 .8.8h.7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg><span class="sr">Copy text</span></button>
      <button type="button" class="sp-i" id="spsave" title="Save image"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9M6.3 8.8 10 12.5l3.7-3.7M3.5 14.5v1.7h13v-1.7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sr">Save image</span></button>
      <span class="sp-links"><a class="sp-i" id="spwa" target="_blank" rel="noopener noreferrer" title="WhatsApp"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3a7 7 0 0 0-6 10.6L3 17l3.5-.9A7 7 0 1 0 10 3Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.6 7.3c.3 2.4 2.2 4.4 4.8 5l.9-1.1-1.6-.8-.6.6c-.8-.3-1.5-1-1.9-1.8l.6-.6-.8-1.6Z" fill="currentColor"/></svg><span class="sr">WhatsApp</span></a><a class="sp-i" id="sptg" target="_blank" rel="noopener noreferrer" title="Telegram"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M17 3.5 3 9l4.2 1.6L8.6 16l2.4-3 3.3 2.5L17 3.5ZM7.2 10.6l7-4.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="sr">Telegram</span></a><a class="sp-i" id="spxl" target="_blank" rel="noopener noreferrer" title="X"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span class="sr">X</span></a></span>
    </div>
  </div>`;
  $(spot, '#spx').addEventListener('click', close);
  spot.addEventListener('click', e => { if (e.target === spot) close(); });
  spot.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => setFormat(b.dataset.f)));
  $(spot, '#spshare').addEventListener('click', doShare); $(spot, '#spcopy').addEventListener('click', doCopy); $(spot, '#spsave').addEventListener('click', doSave);
}
const DEFAULT_MSG = '';
function say(t, ms) { const m = $(spot, '#spmsg'); m.textContent = t; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { m.textContent = DEFAULT_MSG; }, ms); }
function flash(btn, label, ms = 1800) { const tx = btn.querySelector('.sr') || btn, old = btn.dataset.l || (btn.dataset.l = tx.textContent); tx.textContent = label; btn.classList.add('done'); clearTimeout(btn._t); btn._t = setTimeout(() => { tx.textContent = old; btn.classList.remove('done'); }, ms); }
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
