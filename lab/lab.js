// Capital Sim Lab analytics: every number is DOM text, everything that glows is one WebGL point cloud.
// Data: analytics.json (schema v1) on this repository's `data` branch, which the collector overwrites every few
// minutes. It is read from there, not from the site, so a new snapshot never redeploys the site. ?sample loads the
// generated full-scale sample instead, for checking the design; missing data is shown as missing.
const HOUR = 3600e3, COLS = 512, NP = 9, NB = 8;
const METRICS = ['views', 'likes', 'comments', 'shares', 'follows', 'engagement'];
const TINT = { youtube: [1, 0.7, 0.28], tiktok: [0.953, 0.918, 0.847], instagram: [1, 0.42, 0.17], facebook: [0.72, 0.52, 0.31], x: [0.6, 0.59, 0.56], linkedin: [0.86, 0.79, 0.6],
  threads: [0.78, 0.74, 0.68], newsletter: [1, 0.86, 0.55], web: [0.66, 0.82, 1] }; // newsletter and web: site sources only
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 760px)');
const coarse = matchMedia('(pointer: coarse)').matches;
const DEBUG = /[?&]debug/.test(location.search);
const SAMPLE = /[?&]sample/.test(location.search);
const SOURCES = SAMPLE ? ['../data/analytics.sample.json']
  : ['https://raw.githubusercontent.com/CapitalSimLab/capitalsimlab.github.io/data/analytics.json'];

const state = { metric: 'views', range: null, mode: 'total', video: null, iso: null, hover: null, scan: null };
// the hidden site layer (v, a long press on 'live', or ?site): visits per source and per page, drawn with the
// same machinery as views per platform. RAW is the file as read; D is what the page shows.
let layer = /[?&]site/.test(location.search) ? 'site' : 'social', RAW = null;
let D = null, step = HOUR, hoursT = [], latest = 0, plats = [], cache = new Map(), vids = [], median = 0, sample = false;
let cols = null; // what the chart shows now: {w, raw[p], ok[p], end[p], top}

// ---------------------------------------------------------------- data
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url);
  const j = await r.json();
  if (!j || j.v !== 1 || !Array.isArray(j.hours) || !j.hours.length) throw new Error('schema');
  return j;
}
async function load() {
  let j = null;
  for (const url of SOURCES) { try { j = await getJSON(url); break; } catch (e) { /* try the next place */ } }
  if (!j) { if (!D) note('waiting for data'); return; }
  if (RAW && Date.parse(j.updated) < Date.parse(RAW.updated)) return; // never step back to an older snapshot
  RAW = j; sample = SAMPLE;
  note(sample ? 'sample' : '');
  show();
}
// the site layer in the schema the chart already reads: sources as platforms, pages as videos, visits as views
function siteView(j) {
  const s = j.site || {}, src = (s.sources || []).filter((p) => (s.totals && s.totals[p] && (s.totals[p].visits || []).some((x) => x > 0)));
  const tot = {}, av = {};
  for (const p of src) { tot[p] = { views: s.totals[p].visits }; av[p] = ['views']; }
  const videos = (s.pages || []).map((pg) => {
    const pl = {};
    for (const [p, d] of Object.entries(pg.platforms || {})) pl[p] = { hours: d.hours, views: d.visits };
    return { id: pg.id, title: pg.id, posted: pg.posted, platforms: pl };
  });
  return { ...j, platforms: src, available: av, totals: tot, followers: {}, videos };
}
function show() {
  const j = RAW;
  if (!j) return;
  note(sample ? 'sample' : '');
  D = layer === 'site' ? siteView(j) : j;
  $('#layer').hidden = layer !== 'site';
  if (layer === 'site') { state.metric = 'views'; if (!j.site) note(sample ? 'sample' : 'no visits yet'); }
  step = (D.step_minutes > 0 ? D.step_minutes : 60) * 60e3;
  hoursT = D.hours.map((h) => Date.parse(h));
  latest = hoursT[hoursT.length - 1];
  // until there is a day of history the chart opens on all of it, so the first lines fill the width
  if (state.range == null) state.range = latest - hoursT[0] < 24 * HOUR ? 0 : 168;
  plats = (D.platforms || []).filter((p) => TINT[p]).slice(0, NP);
  cache = new Map();
  if (state.video && !(D.videos || []).some((v) => v.id === state.video)) state.video = null;
  if (state.iso && !plats.includes(state.iso)) state.iso = null;
  videoStats();
  build();
  refresh(true);
}

function note(t) { const n = $('#sample'); n.hidden = !t; n.textContent = t; }

// a cumulative series with the uncollected hours dropped: lookups draw straight through the gaps
function mk(ts, vs) {
  if (!ts || !vs) return null;
  const t = [], v = [];
  for (let i = 0; i < ts.length && i < vs.length; i++) if (vs[i] != null && isFinite(vs[i])) { t.push(ts[i]); v.push(+vs[i]); }
  return t.length ? { t, v, a: t[0], b: t[t.length - 1] } : null;
}
function cum(s, x) {
  if (x < s.a - 1000 || x > s.b + 1000) return null; // a second of slack: chart columns reach samples by arithmetic
  x = Math.min(s.b, Math.max(s.a, x));
  const t = s.t;
  let lo = 0, hi = t.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= x) lo = m; else hi = m; }
  if (hi === lo || t[hi] === t[lo]) return s.v[lo];
  return s.v[lo] + ((s.v[hi] - s.v[lo]) * (x - t[lo])) / (t[hi] - t[lo]);
}
const cumC = (s, x) => cum(s, Math.min(s.b, Math.max(s.a, x)));
// where a window counts its gains from; one that starts before the history counts from zero
const base = (s, w) => (w.abs || w.t0 < s.a ? 0 : cum(s, w.t0));
const video = () => (state.video ? D.videos.find((v) => v.id === state.video) : null);

function vseries(v, p, m) {
  const d = v.platforms && v.platforms[p];
  if (!d || !d.hours || !d[m]) return null;
  const t0 = Date.parse(v.posted);
  const h0 = Math.floor(t0 / HOUR) * HOUR; // offsets count from the hour the video went up in
  const s = mk(d.hours.map((h) => h0 + h * HOUR), d[m]);
  // a video has nothing at the moment it goes up, so its line starts there even before the first sample
  const from = d.posted ? Date.parse(d.posted) : t0;
  if (s && from < s.a) { s.t.unshift(from); s.v.unshift(0); s.a = from; }
  return s;
}
function series(p, m) {
  const key = (state.video || '') + '|' + p + '|' + m;
  if (cache.has(key)) return cache.get(key);
  let s = null;
  const v = video();
  if ((D.available && D.available[p] ? D.available[p] : []).includes(m)) {
    if (v) s = m === 'follows' ? null : vseries(v, p, m);
    else s = m === 'follows' ? mk(hoursT, D.followers && D.followers[p]) : mk(hoursT, D.totals && D.totals[p] && D.totals[p][m]);
  }
  cache.set(key, s);
  return s;
}
function win() {
  const v = video();
  if (v) {
    const t0 = Date.parse(v.posted);
    let end = latest;
    for (const p of plats) { const s = series(p, 'views') || series(p, 'likes'); if (s && s.b > end) end = s.b; }
    const t1 = state.range ? Math.min(end, t0 + state.range * HOUR) : end;
    return { t0, t1: Math.max(t1, t0 + HOUR), abs: true, rel: true };
  }
  // a range longer than the history keeps its full width: the data sits at the right edge, the rest stays empty
  const t0 = state.range ? latest - state.range * HOUR : Math.min(hoursT[0], latest - step); // "all" fits the history exactly
  return { t0, t1: latest, abs: !state.range, rel: false };
}
// engagement is a lifetime ratio within the scope, in percent
function eng(p, t, clampT) {
  const V = series(p, 'views'), L = series(p, 'likes');
  if (!V || !L) return null;
  const g = clampT ? cumC : cum;
  const v = g(V, t);
  if (v == null || v <= 0) return null;
  let n = 0;
  for (const m of ['likes', 'comments', 'shares']) { const s = series(p, m); if (s) n += cumC(s, t) || 0; }
  return (n / v) * 100;
}
function val(p, m, t, w) {
  if (m === 'engagement') return eng(p, t);
  const s = series(p, m);
  if (!s) return null;
  const c = cum(s, t);
  return c == null ? null : c - base(s, w);
}
function rate(p, m, t, width) {
  if (m === 'engagement') return eng(p, t);
  const s = series(p, m);
  if (!s || t < s.a || t > s.b) return null;
  const a = Math.max(s.a, t - width / 2), b = Math.min(s.b, t + width / 2);
  return b - a < 1 ? null : (cum(s, b) - cum(s, a)) / ((b - a) / HOUR);
}
function endVal(p, m, w) {
  if (m === 'engagement') return eng(p, w.t1, true);
  const s = series(p, m);
  if (!s) return null;
  if (w.t1 < s.a) return w.rel ? 0 : null;
  return cumC(s, w.t1) - base(s, w);
}
// current pace: the average of the last six hourly steps
function pace(p, m) {
  const s = series(p, m);
  if (!s) return null;
  const a = Math.max(s.a, s.b - 6 * HOUR);
  return s.b > a ? (cum(s, s.b) - cum(s, a)) / ((s.b - a) / HOUR) : null;
}
function pace6eng(list) {
  let n = 0, v = 0;
  for (const p of list) {
    const V = series(p, 'views');
    if (!V || !series(p, 'likes')) continue;
    const a = Math.max(V.a, V.b - 6 * HOUR);
    v += cum(V, V.b) - cum(V, a);
    for (const m of ['likes', 'comments', 'shares']) { const s = series(p, m); if (s) n += cumC(s, V.b) - cumC(s, a); }
  }
  return v > 0 ? (n / v) * 100 : null;
}
function sum(list, f) {
  let t = null;
  for (const p of list) { const x = f(p); if (x != null) t = (t || 0) + x; }
  return t;
}
function engAll(t) {
  let n = 0, v = 0;
  for (const p of plats) {
    const V = series(p, 'views');
    if (!V || !series(p, 'likes') || t < V.a) continue;
    v += cumC(V, t);
    for (const m of ['likes', 'comments', 'shares']) { const s = series(p, m); if (s) n += cumC(s, t) || 0; }
  }
  return v > 0 ? (n / v) * 100 : null;
}

function videoStats() {
  vids = (D.videos || []).map((v) => {
    const t0 = Date.parse(v.posted);
    let n = 0, any = false, done = true;
    for (const p of plats) {
      const d = v.platforms && v.platforms[p];
      if (!d) continue;
      const s = vseries(v, p, 'views');
      if (!s) continue;
      const from = d.posted ? Date.parse(d.posted) : t0; // a platform may post later than the first one
      any = true;
      if (s.b < from + 24 * HOUR) done = false;
      n += cumC(s, from + 24 * HOUR);
    }
    return { v, t0, n, any, done };
  }).filter((x) => x.any).sort((a, b) => b.t0 - a.t0);
  const full = vids.filter((x) => x.done).map((x) => x.n).sort((a, b) => a - b);
  median = full.length ? (full.length % 2 ? full[(full.length - 1) / 2] : (full[full.length / 2 - 1] + full[full.length / 2]) / 2) : 0;
}

function niceTop(m) {
  if (!(m > 0)) return 1;
  const k = Math.pow(10, Math.floor(Math.log10(m)));
  for (const f of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]) if (m <= f * k * 1.0001) return f * k;
  return 10 * k;
}
function build() {
  const w = win(), m = state.metric, per = state.mode === 'rate' && m !== 'engagement';
  const span = w.t1 - w.t0, width = Math.max(step, (2 * span) / (COLS - 1));
  const raw = [], ok = [], end = [];
  let max = 0;
  for (let i = 0; i < NP; i++) {
    const r = new Float32Array(COLS), o = new Uint8Array(COLS);
    let e = -1;
    const p = plats[i];
    if (p) for (let c = 0; c < COLS; c++) {
      const t = w.t0 + (span * c) / (COLS - 1);
      const x = per ? rate(p, m, t, width) : val(p, m, t, w);
      if (x == null) continue;
      r[c] = Math.max(0, x); o[c] = 1; e = c;
      if (r[c] > max) max = r[c];
    }
    raw.push(r); ok.push(o); end.push(e);
  }
  cols = { w, raw, ok, end, width, top: m === 'engagement' ? niceTop(Math.max(max, 1)) : max <= 4 ? 4 : max <= 8 ? 8 : niceTop(max), per };
}

// ---------------------------------------------------------------- text
const sep = (n) => Math.round(n).toLocaleString('en-US');
function fmt(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'm';
  if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'k';
  return sep(n);
}
const fmtPct = (n) => n.toFixed(n >= 10 ? 1 : 2) + '%';
const fmtFor = (m) => (m === 'engagement' ? fmtPct : fmt);
function fmtRate(n) {
  const a = Math.abs(n), sgn = n < 0 ? '−' : '+';
  return sgn + (a >= 100 ? fmt(a) : a >= 10 ? a.toFixed(0) : a >= 0.05 ? a.toFixed(1) : '0') + '/h';
}
function fmtTick(n, m) {
  if (m === 'engagement') return (n >= 10 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, '')) + '%';
  if (n >= 1e6) return +(n / 1e6).toFixed(2) + 'm';
  if (n >= 1e3) return +(n / 1e3).toFixed(2) + 'k';
  return String(+n.toFixed(n < 10 ? 1 : 0));
}
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const two = (n) => String(n).padStart(2, '0');
function fmtTime(t, w, full) {
  if (w.rel) {
    const h = (t - w.t0) / HOUR, span = w.t1 - w.t0;
    return '+' + (span > 72 * HOUR && !full ? Math.round(h / 24) + 'd' : span < 8 * HOUR ? +h.toFixed(1) + 'h' : Math.round(h) + 'h');
  }
  const d = new Date(t), day = MON[d.getMonth()] + ' ' + two(d.getDate()), hr = (d.getHours() % 12 || 12) + ':' + two(d.getMinutes()) + (d.getHours() < 12 ? 'am' : 'pm');
  return full ? day + ' · ' + hr : w.t1 - w.t0 <= 48 * HOUR ? hr : day;
}

// numbers ease to their new value instead of snapping
const tweens = new Map();
function setNum(node, v, f, instant) {
  if (v == null) { tweens.delete(node); node.textContent = '—'; node.classList.add('na'); node._v = null; return; }
  node.classList.remove('na');
  if (instant || node._v == null || reduced.matches) { tweens.delete(node); node._v = v; node.textContent = f(v); return; }
  tweens.set(node, { a: node._v, b: v, t: 0, f });
}
function stepTweens(dt) {
  for (const [node, tw] of tweens) {
    tw.t = Math.min(1, tw.t + dt / 0.55);
    const k = 1 - Math.pow(1 - tw.t, 3);
    node._v = tw.a + (tw.b - tw.a) * k;
    node.textContent = tw.f(node._v);
    if (tw.t >= 1) tweens.delete(node);
  }
}

// ---------------------------------------------------------------- DOM
const dom = { kpi: {}, plat: [], vid: [], ends: [], yl: [], xl: [] };
function press(group, pick) { for (const b of group) b.setAttribute('aria-pressed', String(pick(b))); }
function glyph(p) { return `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#g-${p}"/></svg>`; }
const css = (c, k = 1) => `rgb(${c.map((x) => Math.round(Math.min(1, x * k) * 255)).join(',')})`;

function scaffold() {
  for (const m of METRICS) {
    const b = el('button', 'kpi', `<span class="mic">${m}</span><b class="n">—</b><span class="r"></span>`);
    b.onclick = () => { state.metric = m; change(); };
    $('#kpis').append(b);
    dom.kpi[m] = { b, n: $('.n', b), r: $('.r', b), l: $('.mic', b) };
  }
  // the site layer: v, or hold 'live' for a second
  const flip = () => { layer = layer === 'site' ? 'social' : 'site'; state.video = null; state.iso = null; state.hover = null; if (layer === 'social') state.metric = 'views'; show(); };
  addEventListener('keydown', (e) => { if (e.key === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey) flip(); });
  let hold = 0;
  const live = $('.live');
  live.addEventListener('pointerdown', () => { clearTimeout(hold); hold = setTimeout(flip, 900); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) live.addEventListener(ev, () => clearTimeout(hold));
  for (const b of document.querySelectorAll('#range button')) b.onclick = () => { state.range = +b.dataset.r; change(); };
  for (const b of document.querySelectorAll('#mode button')) b.onclick = () => { state.mode = b.dataset.m; change(); };
  $('#scope').onclick = () => { state.video = null; change(); };
  for (let i = 0; i < 5; i++) { const s = el('span'); $('#xl').append(s); dom.xl.push(s); }
  for (let i = 0; i < 4; i++) { const s = el('span'); s.style.top = (1 - (i + 1) / 4) * 100 + '%'; $('#yl').append(s); dom.yl.push(s); }

  const plot = $('#plot');
  let clear = 0;
  const at = (e) => { const r = plot.getBoundingClientRect(); setScan(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); };
  plot.addEventListener('pointerdown', (e) => { clearTimeout(clear); at(e); });
  plot.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons || e.pressure > 0) { clearTimeout(clear); at(e); } });
  plot.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') setScan(null); });
  const up = (e) => { if (e.pointerType !== 'mouse') clear = setTimeout(() => setScan(null), 1600); };
  plot.addEventListener('pointerup', up);
  plot.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') location.assign('../'); });
}

function rows() {
  const P = $('#plats');
  if (dom.plat.map((x) => x.p).join() !== plats.join()) {
    P.textContent = ''; $('#ends').textContent = ''; dom.plat = []; dom.ends = [];
    plats.forEach((p) => {
      const b = el('button', 'plat', `${glyph(p)}<span class="v">—</span><span class="r"></span>`);
      b.style.color = css(TINT[p], 1.15);
      b.setAttribute('aria-label', p);
      b.onclick = () => { state.iso = state.iso === p ? null : p; state.hover = null; refresh(); };
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { state.hover = p; refresh(); } });
      b.addEventListener('pointerleave', () => { if (state.hover === p) { state.hover = null; refresh(); } });
      P.append(b);
      dom.plat.push({ p, b, v: $('.v', b), r: $('.r', b) });
      const g = el('div', '', glyph(p)).firstChild;
      g.style.fill = css(TINT[p], 1.15);
      $('#ends').append(g);
      dom.ends.push(g);
    });
  }
  const V = $('#vids');
  const n = Math.min(vids.length, NB, small.matches ? (innerHeight < 780 ? 4 : 5) : 6);
  const ids = vids.slice(0, n).map((x) => x.v.id).join();
  if (dom.vid.map((x) => x.id).join() !== ids) {
    V.textContent = ''; dom.vid = [];
    vids.slice(0, n).forEach((x) => {
      const b = el('button', 'vid', '<span class="t"></span><span class="track"></span><span class="n"></span><span class="p"></span>');
      $('.t', b).textContent = String(x.v.title || x.v.id).toLowerCase();
      b.onclick = () => { state.video = state.video === x.v.id ? null : x.v.id; change(); };
      V.append(b);
      dom.vid.push({ id: x.v.id, b, track: $('.track', b), n: $('.n', b), p: $('.p', b), len: 0, to: 0, hot: 0 });
    });
  }
  dom.vid.forEach((r) => {
    const x = vids.find((y) => y.v.id === r.id);
    const scale = Math.max(median, ...vids.slice(0, n).map((y) => y.n)) * 1.04 || 1;
    r.to = x.n / scale; r.hot = median && x.n > median ? 1 : 0; r.med = median / scale;
    r.n.textContent = fmt(x.n);
    const d = median ? (x.n / median - 1) * 100 : 0;
    r.p.textContent = !x.done ? 'live' : median ? (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(0) + '%' : '';
    r.p.className = 'p' + (!x.done ? ' now' : d > 0 ? ' up' : '');
  });
}

function setScan(u) {
  if (u === state.scan) return;
  state.scan = u;
  refresh();
}
function change() { build(); refresh(true); }

// rewrite every label; `moved` means the chart's shape changed too
function refresh(moved) {
  if (!D) return;
  rows();
  const w = cols.w, m = state.metric, scanning = state.scan != null;
  const tScan = scanning ? w.t0 + (w.t1 - w.t0) * state.scan : 0;
  press(document.querySelectorAll('#range button'), (b) => +b.dataset.r === state.range);
  press(document.querySelectorAll('#mode button'), (b) => b.dataset.m === state.mode);
  $('#mode').style.visibility = m === 'engagement' ? 'hidden' : '';
  const v = video();
  $('#scope').hidden = !v;
  if (v) $('#scope').textContent = String(v.title || v.id).toLowerCase();
  $('#vids').classList.toggle('scoped', !!v);
  ago();

  for (const k of METRICS) {
    const t = dom.kpi[k], sel = k === m;
    t.b.hidden = layer === 'site' && k !== 'views';
    t.l.textContent = layer === 'site' && k === 'views' ? 'visits' : k;
    t.b.setAttribute('aria-pressed', String(sel));
    const scanned = sel && scanning;
    let x;
    if (scanned) x = k === 'engagement' ? engAll(tScan) : sum(plats, (p) => (cols.per ? rate(p, k, tScan, cols.width) : val(p, k, tScan, w)));
    else x = k === 'engagement' ? engAll(w.t1) : sum(plats, (p) => endVal(p, k, w));
    t.n.classList.toggle('scan', scanned);
    setNum(t.n, x, fmtFor(k), scanned || t.n._scan);
    t.n._scan = scanned;
    const r = k === 'engagement' ? pace6eng(plats) : sum(plats, (p) => pace(p, k));
    t.r.textContent = r == null ? '' : k === 'engagement' ? fmtPct(r) + ' · 6h' : fmtRate(r);
  }
  const iso = state.hover || state.iso;
  dom.plat.forEach((r, i) => {
    const has = cols.end[i] >= 0;
    let x = scanning ? sampleCol(i, state.scan) : endVal(r.p, m, w);
    r.v.classList.toggle('scan', scanning && x != null);
    setNum(r.v, x, fmtFor(m), scanning || r.v._scan);
    r.v._scan = scanning;
    const pc = m === 'engagement' ? pace6eng([r.p]) : pace(r.p, m);
    r.r.textContent = pc == null ? '' : m === 'engagement' ? fmtPct(pc) : fmtRate(pc);
    r.b.classList.toggle('off', !!iso && iso !== r.p);
    r.b.setAttribute('aria-pressed', String(state.iso === r.p));
    vis.to[i] = !has ? 0 : iso && iso !== r.p ? 0.1 : 1;
  });
  dom.vid.forEach((r) => r.b.setAttribute('aria-pressed', String(state.video === r.id)));
  const sl = $('#scanl');
  sl.classList.toggle('show', scanning);
  if (scanning) sl.textContent = fmtTime(Math.round(tScan / step) * step, w, true);

  if (moved) {
    dom.yl.forEach((s, i) => { s.textContent = fmtTick((cols.top * (i + 1)) / 4, m); });
    dom.xl.forEach((s, i) => { s.textContent = fmtTime(w.t0 + ((w.t1 - w.t0) * i) / 4, w); });
    commit();
  }
}
function sampleCol(i, u) {
  const x = u * (COLS - 1), c = Math.floor(x), d = Math.min(COLS - 1, c + 1);
  if (!cols.ok[i][c] && !cols.ok[i][d]) return null;
  if (!cols.ok[i][c]) return cols.raw[i][d];
  if (!cols.ok[i][d]) return cols.raw[i][c];
  return cols.raw[i][c] + (cols.raw[i][d] - cols.raw[i][c]) * (x - c);
}
function ago() {
  const t = Date.parse(D.updated);
  if (!isFinite(t)) { $('#ago').textContent = ''; return; }
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  $('#ago').textContent = 'updated ' + (m < 90 ? m + 'm' : m < 48 * 60 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd') + ' ago';
}

// ---------------------------------------------------------------- points
// One buffer, one draw call. aA = (position along its path, seed, row, kind).
const VS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec4 aA;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uDpr, uTime, uMix, uIntro, uMotion, uGain, uScanX, uScanA, uMed, uGrid;
uniform vec4 uPlot;
uniform vec3 uCol[${NP}];
uniform float uVis[${NP}];
uniform float uEnd[${NP}];
uniform vec4 uBar[${NB}];
uniform vec3 uBarS[${NB}];
uniform float uPost[${NB}];
out vec3 vCol;
out float vA;
out float vSoft;
const vec3 CREAM = vec3(0.953, 0.918, 0.847), AMBER = vec3(1.0, 0.702, 0.278), BLUE = vec3(0.66, 0.82, 1.0);
float hash(float n){ return fract(sin(n * 0.1031 + 0.11) * 43758.5453123); }
float zig(float x){ float i = floor(x); return mix(hash(i), hash(i + 1.0), fract(x)) - 0.5; }
// (height 0..1, presence) of a stream at u, blended between the outgoing and incoming shapes
vec2 curve(int row, float u){
  float x = clamp(u, 0.0, 1.0) * ${(COLS - 1).toFixed(1)};
  int i = int(floor(x)), j = min(i + 1, ${COLS - 1});
  float f = x - float(i);
  vec2 a = mix(texelFetch(uTex, ivec2(i, row), 0).rg, texelFetch(uTex, ivec2(j, row), 0).rg, f);
  vec2 b = mix(texelFetch(uTex, ivec2(i, row + ${NP}), 0).rg, texelFetch(uTex, ivec2(j, row + ${NP}), 0).rg, f);
  return mix(a, b, uMix);
}
void main(){
  float u = aA.x, s = aA.y;
  int row = int(aA.z + 0.5), kind = int(aA.w + 0.5);
  float h1 = hash(s * 9173.0), h2 = hash(s * 9173.0 + 0.37), h3 = hash(s * 9173.0 + 0.71), h4 = hash(s * 5119.0 + 0.13);
  vec2 p = vec2(0.0);
  float px = 1.4, a = 0.0, soft = 0.45, k = 1.0;
  vec3 col = CREAM;
  if (kind == 0) {           // a platform's stream
    float uu = fract(u + uMotion * uTime * (0.003 + 0.011 * h2));
    vec2 c = curve(row, uu);
    float y = c.x, off = 0.0;
    if (h3 < 0.44) { off = (h1 + h4 - 1.0) * 1.8; a = 0.5; px = 1.7; }
    else if (h3 < 0.72) { off = (h1 + h4 - 1.0) * (h1 - h4) * 34.0; a = 0.2; px = 2.0; }
    else if (h3 < 0.78) { off = (h1 + h4 - 1.0) * 3.0; a = 0.05; px = 20.0; soft = 0.0; }
    else { float d = pow(h1, 1.4); y *= 1.0 - d; a = 0.17 * (1.0 - d) * (1.0 - d); px = 1.8; }
    p = uPlot.xy + vec2(uu * uPlot.z + (h4 - 0.5) * 1.5, (1.0 - y) * uPlot.w + off);
    p.y += uMotion * sin(uTime * 1.3 + h1 * 40.0) * 0.5;
    float head = smoothstep(0.06, 0.0, uEnd[row] - uu);
    a *= c.y * uVis[row] * uGain * (1.0 + 0.9 * head) * (0.85 + 0.15 * sin(uTime * 1.7 + h2 * 6.283) * uMotion);
    col = uCol[row];
  } else if (kind == 1) {    // the spark at its latest value
    float e = uEnd[row];
    vec2 c = curve(row, e);
    vec2 o = uPlot.xy + vec2(e * uPlot.z, (1.0 - c.x) * uPlot.w);
    if (u > 0.5) { p = o; px = 26.0 * (0.8 + 0.2 * sin(uTime * 2.6 + float(row)) * uMotion); a = 0.3; soft = 0.0; }
    else {
      float ph = fract(uTime * 0.55 * uMotion + h1), ang = h2 * 6.2832;
      p = o + vec2(cos(ang), sin(ang)) * ph * 18.0 * (0.25 + h3);
      a = (1.0 - ph) * 0.75; px = 1.8;
    }
    a *= c.y * uVis[row] * step(0.0, e);
    col = mix(uCol[row], vec3(1.0), 0.35);
  } else if (kind == 2) {    // scanline: the home page's arc, stood on end
    float sA = floor(uTime * 12.0) * 7.31, sB = floor(uTime * 30.0) * 3.17;
    float jag = (7.0 * zig(u * 9.0 + sA) + 3.0 * zig(u * 31.0 + sB)) * uMotion;
    p = uPlot.xy + vec2(uScanX * uPlot.z + jag + (h1 - 0.5), u * uPlot.w);
    a = uScanA * 0.8 * (0.6 + 0.4 * hash(sB + s * 31.0)); px = 1.6; col = BLUE;
  } else if (kind == 3) {    // where the scanline meets each stream
    vec2 c = curve(row, uScanX);
    p = uPlot.xy + vec2(uScanX * uPlot.z, (1.0 - c.x) * uPlot.w);
    px = u > 0.5 ? 22.0 : 6.0; soft = u > 0.5 ? 0.0 : 0.3;
    a = uScanA * c.y * step(0.5, uVis[row]) * (u > 0.5 ? 0.35 : 1.0);
    col = mix(uCol[row], vec3(1.0), 0.5);
  } else if (kind == 4) {    // grid lines and the baseline
    float y = row == 4 ? 0.0 : float(row + 1) / 4.0;
    p = uPlot.xy + vec2(u * uPlot.z, (1.0 - y) * uPlot.w);
    a = (row == 4 ? 0.34 : 0.13) * uGrid; px = 1.2;
  } else if (kind == 5) {    // a video's first day, as a dotted bar
    vec4 r = uBar[row];
    vec3 st = uBarS[row];
    float uu = u * st.x;
    p = r.xy + vec2(uu * r.z, r.w * (0.5 + (h1 - 0.5) * 0.9));
    p.x += uMotion * sin(uTime * 0.8 + h2 * 30.0) * 0.7;
    col = mix(CREAM, AMBER, st.y);
    a = (0.34 + 0.5 * smoothstep(0.75, 1.0, u)) * step(0.5, r.z) * st.z; px = 1.5;
  } else if (kind == 6) {    // the channel median on each bar
    vec4 r = uBar[row];
    p = r.xy + vec2(uMed * r.z + (h2 - 0.5), r.w * (u * 2.6 - 0.8));
    col = BLUE; a = 0.9 * step(0.5, r.z) * step(0.0001, uMed); px = 1.5;
  } else if (kind == 7) {    // dust
    p = vec2(fract(u + uTime * 0.0035 * (h1 - 0.3) * uMotion), fract(h2 - uTime * 0.004 * (0.3 + h3) * uMotion)) * uRes;
    p.x += sin(uTime * 0.07 + h3 * 6.283) * 14.0 * uMotion;
    a = 0.16 * h1 * (0.6 + 0.4 * sin(uTime * 0.6 + h2 * 6.283)); px = 1.0 + 2.2 * h3 * h3; soft = 0.15;
  } else {                   // when each video went up
    float x = uPost[row];
    p = uPlot.xy + vec2(x * uPlot.z, u * uPlot.w);
    col = AMBER; a = 0.34 * u * u * step(0.0, x) * step(x, 1.0) * uGrid; px = 1.2;
  }
  if (kind != 7) {
    k = clamp(uIntro * 1.6 - h3 * 0.6, 0.0, 1.0);
    k = 1.0 - pow(1.0 - k, 3.0);
    p = mix(uRes * 0.5 + (vec2(h1, h2) - 0.5) * uRes * 1.5, p, k);
  } else k = uIntro;
  gl_Position = vec4((p / uRes * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);
  px *= uDpr;
  if (px < 1.0) { a *= px; px = 1.0; }
  gl_PointSize = px;
  vCol = col; vA = a * k; vSoft = soft;
}`;
const FS = `#version 300 es
precision mediump float;
in vec3 vCol;
in float vA;
in float vSoft;
out vec4 o;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = 1.0 - smoothstep(vSoft, 1.0, d);
  if (vSoft == 0.0) a *= a;
  o = vec4(vCol, a * vA);
}`;

const canvas = $('#gl');
let gl = null, U = {}, count = 0, perStream = 0;
const tex = { from: new Float32Array(COLS * NP * 2), to: new Float32Array(COLS * NP * 2), buf: new Float32Array(COLS * NP * 4), mix: 1, first: true };
const vis = { v: new Float32Array(NP), to: new Float32Array(NP) };
const endU = { v: new Float32Array(NP).fill(-1), to: new Float32Array(NP).fill(-1) };
const scan = { x: 0.5, a: 0 };
let grid = 0, medU = 0;

function initGL() {
  try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: DEBUG }); } catch (e) { gl = null; }
  if (!gl) return false;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { if (DEBUG) console.error(e); gl = null; return false; }
  gl.useProgram(prog);
  for (const n of ['uTex', 'uRes', 'uDpr', 'uTime', 'uMix', 'uIntro', 'uMotion', 'uGain', 'uScanX', 'uScanA', 'uMed', 'uGrid', 'uPlot', 'uCol', 'uVis', 'uEnd', 'uBar', 'uBarS', 'uPost']) U[n] = gl.getUniformLocation(prog, n);

  perStream = coarse || small.matches ? 4200 : 9000;
  const parts = [];
  const add = (n, row, kind, f) => { for (let i = 0; i < n; i++) parts.push(f ? f(i) : (i + Math.random()) / n, Math.random(), row, kind); };
  add(small.matches ? 1400 : 3200, 0, 7);
  for (let r = 0; r < 5; r++) add(small.matches ? 90 : 220, r, 4);
  for (let r = 0; r < NB; r++) add(70, r, 8);
  for (let r = 0; r < NP; r++) add(perStream, r, 0);
  for (let r = 0; r < NB; r++) { add(small.matches ? 150 : 300, r, 5); add(16, r, 6); }
  for (let r = 0; r < NP; r++) add(49, r, 1, (i) => (i === 0 ? 1 : 0));
  add(420, 0, 2);
  for (let r = 0; r < NP; r++) add(2, r, 3, (i) => i);
  const data = new Float32Array(parts);
  count = data.length / 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aA');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uTex, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(0, 0, 0, 1);
  return true;
}

const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// hand the chart a new shape: what is on screen right now becomes the start of the move
function commit() {
  const k = easeIO(tex.mix), n = COLS * 2;
  for (let i = 0; i < tex.from.length; i++) tex.from[i] += (tex.to[i] - tex.from[i]) * k;
  for (let r = 0; r < NP; r++) {
    const raw = cols.raw[r], ok = cols.ok[r];
    let firstOk = -1, lastY = 0;
    for (let c = 0; c < COLS; c++) if (ok[c]) { firstOk = c; break; }
    for (let c = 0; c < COLS; c++) {
      const y = ok[c] ? raw[c] / cols.top : c < firstOk ? raw[firstOk] / cols.top : lastY;
      lastY = y;
      tex.to[r * n + c * 2] = y;
      tex.to[r * n + c * 2 + 1] = ok[c];
    }
    endU.to[r] = cols.end[r] < 0 ? -1 : cols.end[r] / (COLS - 1);
    if (endU.v[r] < 0 || tex.first) endU.v[r] = endU.to[r];
  }
  if (tex.first) { // the first shape rises out of the baseline
    for (let i = 0; i < tex.from.length; i += 2) { tex.from[i] = 0; tex.from[i + 1] = tex.to[i + 1]; }
    tex.first = false;
  }
  tex.mix = reduced.matches ? 1 : 0;
  if (!gl) return;
  tex.buf.set(tex.from, 0);
  tex.buf.set(tex.to, tex.from.length);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, COLS, NP * 2, 0, gl.RG, gl.FLOAT, tex.buf);
}
function yAt(r, u) { // CPU copy of the shader's curve()
  const x = Math.min(1, Math.max(0, u)) * (COLS - 1), c = Math.floor(x), d = Math.min(COLS - 1, c + 1), f = x - c, n = COLS * 2, k = easeIO(tex.mix);
  const a = tex.from[r * n + c * 2] * (1 - f) + tex.from[r * n + d * 2] * f, b = tex.to[r * n + c * 2] * (1 - f) + tex.to[r * n + d * 2] * f;
  return a + (b - a) * k;
}

let W = 1, H = 1, dpr = 1, dprCap = 2;
function size() {
  W = innerWidth; H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, dprCap);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  if (D) refresh();
}

const barRect = new Float32Array(NB * 4), barS = new Float32Array(NB * 3), posts = new Float32Array(NB), colArr = new Float32Array(NP * 3);
let last = performance.now(), time = 0, intro = 0, raf = 0, slow = 0, frames = 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const rawDt = now - last, dt = Math.max(0, Math.min(0.05, rawDt / 1000));
  last = now;
  const motion = reduced.matches ? 0 : 1;
  time += dt;
  stepTweens(dt);
  if (!D) return;
  intro = Math.min(1, intro + dt / (motion ? 2.2 : 0.3));
  tex.mix = Math.min(1, tex.mix + dt / 0.85);
  const e = (r) => 1 - Math.exp(-dt * r);
  for (let i = 0; i < NP; i++) {
    vis.v[i] += (vis.to[i] - vis.v[i]) * e(7);
    if (endU.to[i] < 0) endU.v[i] = -1; else endU.v[i] += (endU.to[i] - endU.v[i]) * e(6);
  }
  const scanning = state.scan != null;
  if (scanning) scan.x = scan.a < 0.05 ? state.scan : scan.x + (state.scan - scan.x) * e(26);
  scan.a += ((scanning ? 1 : 0) - scan.a) * e(scanning ? 16 : 6);
  grid += (1 - grid) * e(2);

  const pr = $('#plot').getBoundingClientRect();
  barRect.fill(0); barS.fill(0);
  dom.vid.forEach((r, i) => {
    const b = r.track.getBoundingClientRect();
    barRect.set([b.left, b.top, b.width, b.height], i * 4);
    r.len += (r.to - r.len) * e(3.5);
    medU += ((r.med || 0) - medU) * e(3.5);
    barS.set([r.len * Math.min(1, intro * 1.3), r.hot, state.video && state.video !== r.id ? 0.4 : 1], i * 3);
  });
  posts.fill(-1);
  if (!cols.w.rel) vids.slice(0, NB).forEach((x, i) => { posts[i] = (x.t0 - cols.w.t0) / (cols.w.t1 - cols.w.t0); });

  // each stream's glyph rides its latest point; neighbours are pushed apart so they stay readable
  const ys = dom.ends.map((g, i) => ({ g, i, y: endU.v[i] < 0 ? -1 : (1 - yAt(i, endU.v[i])) * pr.height })).filter((o) => o.y >= 0).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ys.length; i++) if (ys[i].y - ys[i - 1].y < 17) ys[i].y = ys[i - 1].y + 17;
  const over = ys.length ? ys[ys.length - 1].y - pr.height : 0;
  if (over > 0) { ys[ys.length - 1].y -= over; for (let i = ys.length - 2; i >= 0; i--) if (ys[i + 1].y - ys[i].y < 17) ys[i].y = ys[i + 1].y - 17; }
  dom.ends.forEach((g, i) => { g.style.opacity = endU.v[i] < 0 ? 0 : (0.25 + 0.75 * vis.v[i]) * Math.min(1, intro * 1.5); });
  for (const o of ys) o.g.style.transform = `translate(${((endU.v[o.i] - 1) * pr.width).toFixed(1)}px,${o.y.toFixed(1)}px)`;
  if (scanning) $('#scanl').style.transform = `translateX(${Math.min(pr.width - 96, Math.max(0, scan.x * pr.width - 48)).toFixed(1)}px)`;

  if (!gl) return;
  plats.forEach((p, i) => colArr.set(TINT[p], i * 3));
  gl.uniform2f(U.uRes, W, H);
  gl.uniform1f(U.uDpr, dpr);
  gl.uniform1f(U.uTime, time);
  gl.uniform1f(U.uMix, easeIO(tex.mix));
  gl.uniform1f(U.uIntro, intro);
  gl.uniform1f(U.uMotion, motion);
  gl.uniform1f(U.uGain, Math.min(1, (pr.width / perStream) * 5.5));
  gl.uniform1f(U.uScanX, scan.x);
  gl.uniform1f(U.uScanA, scan.a);
  gl.uniform1f(U.uMed, medU);
  gl.uniform1f(U.uGrid, grid);
  gl.uniform4f(U.uPlot, pr.left, pr.top, pr.width, pr.height);
  gl.uniform3fv(U.uCol, colArr);
  gl.uniform1fv(U.uVis, vis.v);
  gl.uniform1fv(U.uEnd, endU.v);
  gl.uniform4fv(U.uBar, barRect);
  gl.uniform3fv(U.uBarS, barS);
  gl.uniform1fv(U.uPost, posts);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.POINTS, 0, count);

  // a device that cannot keep up gets fewer pixels to fill
  if (intro >= 1 && dprCap > 1) {
    frames++;
    slow += ((rawDt > 26 ? 1 : 0) - slow) * 0.02;
    if (frames > 150 && slow > 0.6) { frames = 0; slow = 0; dprCap = dprCap > 1.5 ? 1.5 : 1; size(); }
  }
}

scaffold();
initGL();
size();
addEventListener('resize', size);
small.addEventListener('change', () => { if (D) refresh(); });
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(raf);
  if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
});
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
load().then(() => document.documentElement.classList.add('on'));
setInterval(load, 5 * 60e3);
setInterval(() => { if (D) ago(); }, 30e3);
raf = requestAnimationFrame(frame);
if (DEBUG) window.__lab = { state, change, refresh, get cols() { return cols; }, get D() { return D; }, vis, endU, tex };
