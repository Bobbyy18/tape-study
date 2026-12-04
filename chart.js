/* Tape daily-three chart: Hall-look candlestick SVG with real pan, four drawing tools, and replay. STUDY ONLY.
   Derived from tape-playable-chart/chart.js; generalised for 5m / 15m / 1H / 4H / 1D / 1W axes, per-instrument decimals, several instances per page.
   Extends the Hall mock renderer (tapelore-hall-flow/chart.js) into an interactive one. */
(function () {
const NS = 'http://www.w3.org/2000/svg';
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const INK = '#1a140f', MARBLE = '#f3eee6', BRASS = '#a68445', OAK = '#6a4328', WINE = '#6d2430';
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function fmt(p, dec) { return p.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class TapeChart {
  constructor(host, cfg) {
    this.host = host; this.cfg = cfg; this.uid = 'tc' + (++TapeChart._n) + '_'; this.daily = !!cfg.daily; this.tfMin = cfg.tfMin || 5;
    this.left = cfg.left; this.vis = cfg.vis; this.run = cfg.run; this.callIdx = cfg.callIdx; this.pad = cfg.pad == null ? 6 : cfg.pad;
    this.dec = cfg.dec == null ? 2 : cfg.dec; this.tz = cfg.tz; this.onChange = cfg.onChange || (() => {});
    this.bars = cfg.bars.slice();                    // only what the player may see; run bars are appended at the call
    this.parts = [];
    this.fmtr = new Intl.DateTimeFormat('en-GB', { timeZone: this.tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    this._parts(0);
    this.reset();
    this._bind();
    this._ro = new ResizeObserver(() => this.request());
    this._ro.observe(host);
  }
  destroy() { this._dead = true; if (this._ro) this._ro.disconnect(); document.removeEventListener('keydown', this._kd); if (this.raf) cancelAnimationFrame(this.raf); this.host.innerHTML = ''; }
  reset() {
    this.mode = 'analyse'; this.pan = 0; this.shown = 0; this.partial = null; this.shiftA = 0;
    this.drawings = []; this.sel = null; this.tool = null; this.pending = null; this.draft = null; this.hover = null;
    this.locked = false; this.callLabel = ''; this.lo = null; this.hi = null; this.smoothUntil = 0; this.nextId = 1; this.drag = null;
    this.bars.length = this.callIdx + 1; this.parts.length = this.callIdx + 1;
    this.request(); this.onChange();
  }
  _parts(from) {
    for (let i = from; i < this.bars.length; i++) {
      const o = {}; this.fmtr.formatToParts(new Date(this.bars[i][0])).forEach(p => { if (p.type !== 'literal') o[p.type] = +p.value; });
      this.parts[i] = { y: o.year, m: o.month - 1, d: o.day, h: o.hour, mi: o.minute, key: o.year * 10000 + o.month * 100 + o.day, wd: new Date(Date.UTC(o.year, o.month - 1, o.day)).getUTCDay() };
    }
  }
  // ---- public ----
  get maxPan() { return this.mode === 'run' ? 0 : this.left; }
  setTool(t) { if (this.locked) return; this.tool = this.tool === t ? null : t; this.pending = null; this.draft = null; this.request(); this.onChange(); }
  removeSelected() { if (this.locked || this.sel == null) return; this.drawings = this.drawings.filter(d => d.id !== this.sel); this.sel = null; this.request(); this.onChange(); }
  clearAll() { if (this.locked) return; this.drawings = []; this.sel = null; this.pending = null; this.draft = null; this.request(); this.onChange(); }
  lock() { this.locked = true; this.tool = null; this.pending = null; this.draft = null; this.sel = null; this.request(); this.onChange(); }
  appendRun(runBars) { this.bars.push(...runBars); this._parts(this.callIdx + 1); }
  beginRun(label) { this.mode = 'run'; this.callLabel = label; this.pan = 0; this.drag = null; this.smoothUntil = Infinity; this.request(); }
  setPartial(p) { this.partial = p; this.request(); }
  completeBar() { this.shown++; this.partial = null; this.request(); }
  endRun() { this.mode = 'result'; this.smoothUntil = performance.now() + 900; this.request(); }
  snapshot() { this.callLabel = 'Your call'; this.pan = 0; this.smoothUntil = 0; this._frame(); return this.svg ? this.svg.outerHTML : ''; }   // neutral label: the share picture must not say which way
  setPan(p) { this.pan = clamp(p, 0, this.maxPan); this.request(); this.onChange(); }
  // ---- drawings across timeframes: anchors travel as (time, price); bar k <-> the middle of bar k, linear between bars ----
  _tms() {
    if (!this._tm || this._tm.n !== this.bars.length) { const nom = this.tfMin * 60000; this._tm = { n: this.bars.length, nom, a: this.bars.map(b => Date.parse(b[0]) + nom / 2) }; }
    return this._tm;
  }
  idxToTime(i) {
    const { a, nom } = this._tms(), n = a.length;
    if (i <= 0) return a[0] + i * nom; if (i >= n - 1) return a[n - 1] + (i - n + 1) * nom;
    const k = Math.floor(i); return a[k] + (i - k) * (a[k + 1] - a[k]);
  }
  timeToIdx(t) {
    const { a, nom } = this._tms(), n = a.length;
    if (t <= a[0]) return (t - a[0]) / nom; if (t >= a[n - 1]) return n - 1 + (t - a[n - 1]) / nom;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m; else hi = m; }
    return lo + (t - a[lo]) / (a[hi] - a[lo]);
  }
  exportDrawings() {
    return { nextId: this.nextId, list: this.drawings.map(d => ({ id: d.id, type: d.type, t0: this.idxToTime(d.i0), p0: d.p0, t1: d.i1 == null ? null : this.idxToTime(d.i1), p1: d.p1 == null ? null : d.p1 })) };
  }
  importDrawings(x) {
    if (!x) return;
    this.drawings = x.list.map(d => { const o = { id: d.id, type: d.type, i0: this.timeToIdx(d.t0), p0: d.p0 }; if (d.t1 != null) { o.i1 = this.timeToIdx(d.t1); o.p1 = d.p1; } return o; });
    this.nextId = Math.max(this.nextId, x.nextId); this.sel = null; this.request(); this.onChange();
  }
  request() { this.dirty = true; if (!this.raf) this.raf = requestAnimationFrame(() => this._frame()); }
  // ---- layout ----
  _layout() {
    const W = this.host.clientWidth, H = this.host.clientHeight; if (!W || !H) return false;
    const compact = W < 520;
    const m = { W, H, compact, fs: compact ? 9.5 : 11, axisW: compact ? 54 : 64, axisH: compact ? 20 : 24, trackH: compact ? 16 : 18 };
    m.pw = W - m.axisW; m.ph = H - m.axisH - m.trackH; m.N = this.vis + this.pad; m.sw = m.pw / m.N;
    this.m = m; return true;
  }
  _lastIdx() { return this.callIdx + this.shown; }
  _range(v0) {
    const m = this.m; let lo = 1e18, hi = -1e18; const last = this._lastIdx();
    for (let i = Math.max(0, Math.floor(v0)); i <= Math.min(last, Math.ceil(v0 + m.N)); i++) { lo = Math.min(lo, this.bars[i][3]); hi = Math.max(hi, this.bars[i][2]); }
    if (this.partial) { lo = Math.min(lo, this.partial.lo); hi = Math.max(hi, this.partial.hi); }
    const r = (hi - lo) || 1; return { lo: lo - r * 0.09, hi: hi + r * 0.11 };
  }
  _frame() {
    this.raf = 0; if (this._dead || !this._layout()) return;
    let animating = false;
    const tgt = this.mode === 'analyse' ? 0 : this.shown + (this.partial ? 1 : 0);
    if (this.mode === 'analyse' || this.drag?.kind === 'pan') this.shiftA = tgt;
    else { const d = tgt - this.shiftA; if (Math.abs(d) > 0.003) { this.shiftA += d * 0.2; animating = true; } else this.shiftA = tgt; }
    const v0 = this.left + this.shiftA - this.pan;
    const tr = this._range(v0);
    if (this.lo == null || performance.now() > this.smoothUntil) { this.lo = tr.lo; this.hi = tr.hi; }
    else { const span = this.hi - this.lo; this.lo += (tr.lo - this.lo) * 0.2; this.hi += (tr.hi - this.hi) * 0.2; if (Math.abs(tr.lo - this.lo) + Math.abs(tr.hi - this.hi) > span * 0.002) animating = true; }
    this.host.style.touchAction = ((this.tool || this.pending || this.sel != null) && !this.locked) ? 'none' : 'pan-y';
    this._draw(v0); this.dirty = false;
    if (animating) this.request();
  }
  // ---- drawing ----
  _draw(v0) {
    const m = this.m, { W, H, compact, fs, axisW, axisH, trackH, pw, ph, N, sw } = m, lo = this.lo, hi = this.hi;
    const U = this.uid, X = i => (i - v0 + 0.5) * sw, Y = p => ph - (p - lo) / (hi - lo) * ph;
    this.cur = { v0, lo, hi, X, Y };
    const B = this.bars, last = this._lastIdx(), callIdx = this.callIdx, mode = this.mode;
    this.host.innerHTML = '';
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, this.host); this.svg = svg;
    const defs = el('defs', {}, svg);
    el('rect', { x: 0, y: 0, width: pw, height: ph }, el('clipPath', { id: U + 'cp' }, defs));
    const lg = el('linearGradient', { id: U + 'fade', x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
    el('stop', { offset: 0, 'stop-color': MARBLE, 'stop-opacity': 0.85 }, lg); el('stop', { offset: 1, 'stop-color': MARBLE, 'stop-opacity': 0 }, lg);
    const mk = el('marker', { id: U + 'ah', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: WINE }, mk);
    // price grid + axis labels (no year, no ticker anywhere)
    const g = el('g', {}, svg);
    const lastPrice = this.partial ? this.partial.c : B[last][4];
    const tagPs = [lastPrice].concat(mode !== 'analyse' ? [B[callIdx][4]] : []).concat(this.drawings.filter(d => d.type === 'hline').map(d => d.p0));
    const raw = (hi - lo) / (compact ? 5 : 6), mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s >= raw);
    let stepDec = 0; while (stepDec < 8 && Math.abs(step * Math.pow(10, stepDec) - Math.round(step * Math.pow(10, stepDec))) > 1e-7) stepDec++;
    for (let p = Math.ceil(lo / step) * step; p < hi; p += step) {
      const y = Y(p);
      el('line', { x1: 0, x2: pw, y1: y, y2: y, stroke: '#e7ddcc', 'stroke-width': 1 }, g);
      el('line', { x1: pw, x2: pw + 4, y1: y, y2: y, stroke: BRASS, 'stroke-width': 1 }, g);
      if (y > 9 && y < ph - 5 && !tagPs.some(q => Math.abs(Y(q) - y) < 13)) el('text', { x: pw + 7, y: y + 3.5, 'font-size': fs, fill: OAK, 'font-family': 'Libre Baskerville' }, g).textContent = fmt(p, stepDec);
    }
    // time axis: exchange-local clock for intraday (hour step chosen from bar width), dates for daily. Never a year.
    const labels = [], P = this.parts, minGap = compact ? 38 : 52;
    const bph = 60 / this.tfMin; let hstep = 1; if (!this.daily) { hstep = [1, 2, 3, 4, 6, 12, 24].find(k => k * bph * sw >= minGap * 0.92) || 24; }
    for (let i = Math.max(0, Math.floor(v0)); i <= Math.min(last, Math.ceil(v0 + N)); i++) {
      const p = P[i], pr = P[i - 1]; let lab = null, strong = false;
      if (this.daily) {
        if (!pr || p.m !== pr.m) { lab = MON[p.m]; strong = true; }
        else if (p.wd === 1 || (pr && p.wd < pr.wd)) lab = String(p.d);
      } else {
        if (!pr || p.key !== pr.key) { lab = `${p.d} ${MON[p.m]}`; strong = true; }
        else if (p.mi === 0 && p.h % hstep === 0) lab = String(p.h).padStart(2, '0') + ':00';
      }
      if (lab) labels.push({ i, lab, strong });
    }
    let lastX = -1e9; const sel = [];
    labels.forEach(l => { const x = X(l.i); if (x < (l.strong ? (compact ? 26 : 30) : 16) || x > pw - 14) return; if (x - lastX < minGap) { if (l.strong && sel.length && !sel[sel.length - 1].strong) sel.pop(); else return; } sel.push({ ...l, x }); lastX = x; });
    sel.forEach(l => {
      el('line', { x1: l.x, x2: l.x, y1: 0, y2: ph, stroke: l.strong ? '#e2d6c0' : '#ece3d4', 'stroke-width': 1 }, g);
      el('text', { x: l.x, y: ph + (compact ? 14 : 17), 'text-anchor': 'middle', 'font-size': fs + (l.strong ? 0.5 : 0), fill: OAK, 'font-family': l.strong ? 'Cinzel' : 'Libre Baskerville', 'font-weight': l.strong ? 700 : 400 }, g).textContent = l.lab;
    });
    el('line', { x1: pw, x2: pw, y1: 0, y2: ph, stroke: BRASS, 'stroke-width': 1 }, svg);
    el('line', { x1: 0, x2: pw, y1: ph, y2: ph, stroke: BRASS, 'stroke-width': 1 }, svg);
    const plot = el('g', { 'clip-path': `url(#${U}cp)` }, svg);
    if (mode !== 'analyse') { const xc = X(callIdx) + sw / 2; el('rect', { x: xc, y: 0, width: Math.max(0, pw - xc), height: ph, fill: BRASS, 'fill-opacity': 0.07 }, plot); }
    const dg1 = el('g', {}, plot), cg = el('g', {}, plot), dg2 = el('g', {}, plot);
    // Candlesticks only (analyse, run/forming bar, result, and snapshot picture). No line, area, OHLC-bar, or Heikin-Ashi mode.
    const bw = Math.max(1.2, sw * 0.64);
    const candle = (x, o, h, l, c, i) => {
      const up = c >= o; el('line', { x1: x, x2: x, y1: Y(h), y2: Y(l), stroke: INK, 'stroke-width': compact ? 0.9 : 1 }, cg);
      const y1 = Y(Math.max(o, c)), y2 = Y(Math.min(o, c));
      el('rect', { x: x - bw / 2, y: y1, width: bw, height: Math.max(0.9, y2 - y1), fill: up ? MARBLE : INK, stroke: INK, 'stroke-width': up ? (compact ? 0.8 : 1) : 0.6, 'data-i': i }, cg);
    };
    for (let i = Math.max(0, Math.floor(v0) - 1); i <= last; i++) { const b = B[i]; candle(X(i), b[1], b[2], b[3], b[4], i); }
    if (this.partial) { const q = this.partial; candle(X(callIdx + this.shown + 1), q.o, q.hi, q.lo, q.c, callIdx + this.shown + 1); }
    // drawings
    const all = this.drawings.slice(); if (this.draft) all.push(this.draft);
    const handle = (x, y) => el('circle', { cx: x, cy: y, r: compact ? 4 : 4.2, fill: MARBLE, stroke: WINE, 'stroke-width': 1.4 }, dg2);
    all.forEach(d => {
      const isSel = d.id === this.sel, ghost = d === this.draft, op = ghost ? 0.7 : 1, sw1 = isSel ? 2 : 1.4;
      const x0 = X(d.i0), y0 = Y(d.p0), x1 = X(d.i1 == null ? d.i0 : d.i1), y1 = Y(d.p1 == null ? d.p0 : d.p1);
      if (d.type === 'rect') {
        el('rect', { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0), fill: WINE, 'fill-opacity': 0.07 * op, stroke: WINE, 'stroke-width': isSel ? 1.8 : 1.2, 'stroke-opacity': op, 'data-d': d.id, 'data-type': 'rect' }, dg1);
        if (isSel) [[x0, y0], [x1, y1], [x0, y1], [x1, y0]].forEach(a => handle(...a));
      } else if (d.type === 'trend') { el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: WINE, 'stroke-width': sw1, 'stroke-opacity': op, 'data-d': d.id, 'data-type': 'trend' }, dg2); if (isSel || ghost) { handle(x0, y0); handle(x1, y1); } }
      else if (d.type === 'arrow') { el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: WINE, 'stroke-width': isSel ? 2.2 : 1.7, 'stroke-opacity': op, 'marker-end': `url(#${U}ah)`, 'data-d': d.id, 'data-type': 'arrow' }, dg2); if (isSel || ghost) { handle(x0, y0); } }
      else if (d.type === 'hline') { el('line', { x1: 0, x2: pw, y1: y0, y2: y0, stroke: WINE, 'stroke-width': isSel ? 1.8 : 1.2, 'stroke-dasharray': '6 4', 'stroke-opacity': op, 'data-d': d.id, 'data-type': 'hline' }, dg2); if (isSel) handle(pw - 18, y0); }
    });
    if (this.pending) { const x = X(this.pending.i), y = Y(this.pending.p); handle(x, y); }
    // left fade (more tape to the left) and a brass stop when the 30 bars are used up
    el('rect', { x: 0, y: 0, width: compact ? 10 : 16, height: ph, fill: `url(#${U}fade)` }, svg);
    if (this.pan >= this.maxPan - 0.01 && mode !== 'run') el('line', { x1: 1, x2: 1, y1: 0, y2: ph, stroke: BRASS, 'stroke-width': 2 }, svg);
    // axis tags
    const tag = (p, bg, fg, txt, stroke) => { const y = clamp(Y(p), 7, ph - 7), th = compact ? 15 : 18; el('rect', { x: pw + 1, y: y - th / 2, width: axisW - 1, height: th, fill: bg, stroke: stroke || 'none', 'stroke-width': 1 }, svg); el('text', { x: pw + 5, y: y + (compact ? 3.4 : 4), 'font-size': fs, fill: fg, 'font-family': 'Libre Baskerville', 'font-weight': 700 }, svg).textContent = txt; };
    if (mode !== 'analyse') {
      const xc = X(callIdx) + sw / 2, pc = B[callIdx][4];
      if (xc > 0 && xc < pw) {
        el('line', { x1: xc, x2: xc, y1: 0, y2: ph, stroke: BRASS, 'stroke-width': 1.3, 'stroke-dasharray': '4 3' }, svg);
        el('line', { x1: X(callIdx), x2: pw, y1: Y(pc), y2: Y(pc), stroke: OAK, 'stroke-width': 1, 'stroke-dasharray': '1.5 2.5' }, svg);
        const tw = compact ? 98 : 120, tx = Math.max(2, xc - tw - 6);
        el('rect', { x: tx, y: 6, width: tw, height: compact ? 17 : 20, fill: MARBLE, stroke: BRASS, 'stroke-width': 1 }, svg);
        el('text', { x: tx + tw / 2, y: compact ? 18 : 20, 'text-anchor': 'middle', 'font-size': compact ? 9 : 10.5, 'letter-spacing': '0.14em', fill: WINE, 'font-family': 'Cinzel', 'font-weight': 700 }, svg).textContent = this.callLabel.toUpperCase();
      }
      tag(pc, BRASS, MARBLE, fmt(pc, this.dec));
    }
    tag(lastPrice, INK, MARBLE, fmt(lastPrice, this.dec));
    this.drawings.filter(d => d.type === 'hline').forEach(d => tag(d.p0, MARBLE, WINE, fmt(d.p0, this.dec), WINE));
    // scroll track: thumb = visible share of (30 extra bars + screen)
    const ty = H - trackH / 2 - 1, tx0 = compact ? 104 : 124, tw2 = pw - tx0 - 6, total = N + this.left, thumbW = tw2 * N / total, travel = tw2 - thumbW;
    this.track = { x0: tx0, w: tw2, thumbW, travel, y0: ph + axisH - 2 };
    const live = this.maxPan > 0;
    el('line', { x1: tx0, x2: tx0 + tw2, y1: ty, y2: ty, stroke: '#d9ccb4', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    const thL = tx0 + travel * (1 - this.pan / this.left);
    el('line', { x1: thL, x2: thL + thumbW, y1: ty, y2: ty, stroke: live ? BRASS : '#cbb88f', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    const rem = Math.round(this.left - this.pan);
    el('text', { x: 4, y: ty + 3.5, 'font-size': compact ? 8.5 : 9.5, 'letter-spacing': '0.12em', fill: OAK, 'font-family': 'Cinzel', 'font-weight': 700 }, svg).textContent = (mode === 'run' ? '' : (rem > 0 ? `‹ ${rem} more bars` : '‹ no more bars')).toUpperCase();
  }
  // ---- pointer / keyboard ----
  _pt(e) { const r = this.host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  _data(x, y) { const c = this.cur, m = this.m; return { i: Math.round(x / m.sw + c.v0 - 0.5), p: c.lo + (m.ph - y) / m.ph * (c.hi - c.lo) }; }
  _inPlot(x, y) { return x >= 0 && x <= this.m.pw && y >= 0 && y <= this.m.ph; }
  _segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = clamp(t, 0, 1); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)); }
  _hit(x, y) {
    const { X, Y } = this.cur, R = this.m.compact ? 13 : 9, near = this.m.compact ? 10 : 7;
    const order = this.drawings.slice().reverse(); if (this.sel != null) order.sort((a, b) => (b.id === this.sel) - (a.id === this.sel));
    for (const d of order) {
      const x0 = X(d.i0), y0 = Y(d.p0), x1 = X(d.i1 == null ? d.i0 : d.i1), y1 = Y(d.p1 == null ? d.p0 : d.p1);
      if (d.type === 'rect') {
        if (d.id === this.sel) for (const [part, hx, hy] of [['a', x0, y0], ['b', x1, y1], ['c', x0, y1], ['d', x1, y0]]) if (Math.hypot(x - hx, y - hy) < R) return { d, part };
        const xa = Math.min(x0, x1), xb = Math.max(x0, x1), ya = Math.min(y0, y1), yb = Math.max(y0, y1);
        if (Math.min(this._segDist(x, y, xa, ya, xb, ya), this._segDist(x, y, xa, yb, xb, yb), this._segDist(x, y, xa, ya, xa, yb), this._segDist(x, y, xb, ya, xb, yb)) < near) return { d, part: 'body' };
      } else if (d.type === 'trend' || d.type === 'arrow') {
        if (Math.hypot(x - x0, y - y0) < R) return { d, part: 'a' }; if (Math.hypot(x - x1, y - y1) < R) return { d, part: 'b' };
        if (this._segDist(x, y, x0, y0, x1, y1) < near) return { d, part: 'body' };
      } else if (d.type === 'hline') { if (Math.abs(y - y0) < near) return { d, part: 'body' }; }
    }
    return null;
  }
  _edit(drag, pt) {
    const d = drag.d, o = drag.orig, q = this._data(pt.x, pt.y), di = q.i - drag.a0.i, dp = q.p - drag.a0.p;
    if (drag.part === 'body') { d.i0 = o.i0 + di; d.p0 = o.p0 + dp; if (o.i1 != null) { d.i1 = o.i1 + di; d.p1 = o.p1 + dp; } }
    else if (d.type === 'rect') { if (drag.part === 'a') { d.i0 = q.i; d.p0 = q.p; } if (drag.part === 'b') { d.i1 = q.i; d.p1 = q.p; } if (drag.part === 'c') { d.i0 = q.i; d.p1 = q.p; } if (drag.part === 'd') { d.i1 = q.i; d.p0 = q.p; } }
    else { if (drag.part === 'a') { d.i0 = q.i; d.p0 = q.p; } else { d.i1 = q.i; d.p1 = q.p; } }
  }
  _commit(type, a, b) {
    const d = { id: this.nextId++, type, i0: a.i, p0: a.p }; if (type !== 'hline') { d.i1 = b.i; d.p1 = b.p; }
    this.drawings.push(d); this.sel = d.id; this.tool = null; this.pending = null; this.draft = null; this.request(); this.onChange();
  }
  _bind() {
    const h = this.host; h.style.touchAction = 'pan-y'; h.style.userSelect = 'none';
    h.addEventListener('pointerdown', e => {
      if (!this.m) return; const pt = this._pt(e), m = this.m, T = this.track;
      if (T && pt.y >= T.y0 && pt.x >= T.x0 - 10 && pt.x <= T.x0 + T.w + 10) { if (this.maxPan > 0) { this.drag = { kind: 'track' }; h.setPointerCapture(e.pointerId); this._track(pt.x); } return; }
      if (!this._inPlot(pt.x, pt.y)) return;
      if (this.tool && !this.locked) {
        const a = this._data(pt.x, pt.y); this.drag = { kind: 'create', type: this.tool, a, x0: pt.x, y0: pt.y, moved: false }; h.setPointerCapture(e.pointerId); e.preventDefault();
        if (this.tool === 'hline') this.draft = { type: 'hline', i0: a.i, p0: a.p, id: -1 }; this.request(); return;
      }
      const hit = this.locked ? null : this._hit(pt.x, pt.y);
      if (hit) { this.sel = hit.d.id; this.drag = { kind: 'edit', d: hit.d, part: hit.part, orig: { ...hit.d }, a0: this._data(pt.x, pt.y) }; h.setPointerCapture(e.pointerId); this.request(); this.onChange(); return; }
      if (this.sel != null) { this.sel = null; this.onChange(); }
      if (this.maxPan > 0) { this.drag = { kind: 'pan', x0: pt.x, pan0: this.pan }; h.setPointerCapture(e.pointerId); h.style.cursor = 'grabbing'; }
      this.request();
    });
    h.addEventListener('pointermove', e => {
      if (!this.m) return; const pt = this._pt(e), D = this.drag;
      if (!D) { if (this.pending && this._inPlot(pt.x, pt.y)) { this.draft = { id: -1, type: this.tool || this.pending.type, i0: this.pending.i, p0: this.pending.p, i1: this._data(pt.x, pt.y).i, p1: this._data(pt.x, pt.y).p }; this.request(); } return; }
      if (D.kind === 'pan') { this.pan = clamp(D.pan0 + (pt.x - D.x0) / this.m.sw, 0, this.maxPan); this.request(); this.onChange(); }
      else if (D.kind === 'track') this._track(pt.x);
      else if (D.kind === 'edit') { this._edit(D, pt); this.request(); }
      else if (D.kind === 'create') {
        const q = this._data(clamp(pt.x, 0, this.m.pw), clamp(pt.y, 0, this.m.ph));
        if (Math.hypot(pt.x - D.x0, pt.y - D.y0) > 8) D.moved = true;
        if (D.type === 'hline') this.draft = { id: -1, type: 'hline', i0: q.i, p0: q.p };
        else if (D.moved || this.pending) { const a = this.pending || D.a; this.draft = { id: -1, type: D.type, i0: a.i, p0: a.p, i1: q.i, p1: q.p }; }
        this.request();
      }
    });
    const end = e => {
      const D = this.drag; if (!D) return; this.drag = null; h.style.cursor = '';
      try { h.releasePointerCapture(e.pointerId); } catch (_) {}
      if (D.kind === 'create' && e.type === 'pointerup') {
        const pt = this._pt(e), q = this._data(clamp(pt.x, 0, this.m.pw), clamp(pt.y, 0, this.m.ph));
        if (D.type === 'hline') this._commit('hline', q);
        else if (D.moved && !this.pending) this._commit(D.type, D.a, q);
        else if (this.pending) this._commit(D.type, this.pending, q);
        else { this.pending = { ...D.a, type: D.type }; this.draft = null; this.request(); this.onChange(); }
      } else if (D.kind === 'create') { this.draft = null; }
      this.request(); this.onChange();
    };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    h.addEventListener('wheel', e => { if (this.maxPan <= 0) return; e.preventDefault(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; this.pan = clamp(this.pan - d * 0.05, 0, this.maxPan); this.request(); this.onChange(); }, { passive: false });
    this._kd = e => {
      if (this._dead) return;
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel != null && !this.locked) { e.preventDefault(); this.removeSelected(); }
      else if (e.key === 'Escape') { this.tool = null; this.pending = null; this.draft = null; this.sel = null; this.request(); this.onChange(); }
      else if (e.key === 'ArrowLeft' && this.maxPan > 0) { this.pan = clamp(this.pan + 2, 0, this.maxPan); this.request(); this.onChange(); }
      else if (e.key === 'ArrowRight' && this.maxPan > 0) { this.pan = clamp(this.pan - 2, 0, this.maxPan); this.request(); this.onChange(); }
    };
    document.addEventListener('keydown', this._kd);
  }
  _track(x) { const T = this.track; const f = clamp((x - T.x0 - T.thumbW / 2) / T.travel, 0, 1); this.pan = this.left * (1 - f); this.request(); this.onChange(); }
}
TapeChart._n = 0;
window.TapeChart = TapeChart;
})();
