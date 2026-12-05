// Writes data/analytics.sample.json: realistic fake numbers in the analytics schema (v1), which /lab/?sample
// loads for checking the design at full scale. Usage: node scripts/make_sample_analytics.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

let seed = 20261204;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const HOUR = 3600e3;
const end = Date.parse('2026-12-04T18:00:00Z');
const N = 30 * 24 + 1;
const hours = Array.from({ length: N }, (_, i) => new Date(end - (N - 1 - i) * HOUR).toISOString().replace('.000Z', 'Z'));

const platforms = ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'linkedin'];
const available = {
  youtube: ['views', 'likes', 'comments', 'shares', 'follows'],
  tiktok: ['views', 'likes', 'comments', 'shares', 'follows'],
  instagram: ['views', 'likes', 'comments', 'shares', 'follows'],
  facebook: ['views', 'likes', 'comments', 'shares', 'follows'],
  x: ['follows'],
  linkedin: ['views', 'likes', 'comments', 'shares'],
};
// reach per video, hours after the first post that each platform goes up, and how fast views arrive
const shape = {
  youtube: { reach: 5200, lag: 7, tau: 30, like: 0.052, comment: 0.006, share: 0.004, base: 310, follow: 0.004 },
  tiktok: { reach: 8800, lag: 5, tau: 11, like: 0.081, comment: 0.004, share: 0.011, base: 520, follow: 0.006 },
  instagram: { reach: 3600, lag: 2, tau: 16, like: 0.064, comment: 0.005, share: 0.014, base: 190, follow: 0.005 },
  facebook: { reach: 1300, lag: 3, tau: 22, like: 0.031, comment: 0.003, share: 0.006, base: 85, follow: 0.002 },
  x: { reach: 0, lag: 0, tau: 1, like: 0, comment: 0, share: 0, base: 140, follow: 0 },
  linkedin: { reach: 900, lag: 9, tau: 20, like: 0.04, comment: 0.004, share: 0.006, base: 60, follow: 0 },
};
const posts = [
  ['monte_carlo_var', 'monte carlo var', 27.3, 0.7],
  ['kelly_sizing', 'kelly sizing', 21.3, 1.25],
  ['vol_smile', 'the volatility smile', 14.3, 0.9],
  ['gbm_paths', 'gbm paths', 8.3, 2.1],
  ['black_scholes_skew', 'black-scholes skew', 1.04, 1.1],
];

const videos = posts.map(([id, title, daysAgo, hit]) => {
  const posted = end - Math.round(daysAgo * 24) * HOUR;
  const per = {};
  for (const p of platforms) {
    const s = shape[p];
    if (!s.reach) continue;
    const reach = s.reach * hit * (0.7 + 0.6 * rnd());
    const n = Math.floor((end - posted) / HOUR) - s.lag;
    if (n < 0) continue;
    const off = [], views = [], likes = [], comments = [], shares = [];
    let v = 0;
    for (let h = 0; h <= n; h++) {
      const target = reach * (0.86 * (1 - Math.exp(-h / s.tau)) + 0.14 * (1 - Math.exp(-h / 240)));
      v = Math.max(v, target * (0.97 + 0.06 * rnd()));
      off.push(h + s.lag);
      views.push(Math.round(v));
      likes.push(Math.round(v * s.like * (0.9 + 0.1 * Math.min(1, h / 12))));
      comments.push(Math.round(v * s.comment));
      shares.push(Math.round(v * s.share));
    }
    per[p] = { hours: off, views, likes, comments, shares };
  }
  return { id, title, posted: new Date(posted).toISOString().replace('.000Z', 'Z'), platforms: per };
});

const totals = {}, followers = {};
for (const p of platforms) {
  const s = shape[p];
  const t = { views: [], likes: [], comments: [], shares: [] };
  const f = [];
  let fol = s.base;
  for (let i = 0; i < N; i++) {
    const at = end - (N - 1 - i) * HOUR;
    const sum = { views: 0, likes: 0, comments: 0, shares: 0 };
    let fresh = 0;
    for (const v of videos) {
      const d = v.platforms[p];
      if (!d) continue;
      const k = Math.round((at - Date.parse(v.posted)) / HOUR) - d.hours[0];
      if (k < 0) continue;
      const j = Math.min(k, d.views.length - 1);
      for (const m of Object.keys(sum)) sum[m] += d[m][j];
      if (k > 0 && k < d.views.length) fresh += d.views[k] - d.views[k - 1];
    }
    fol += fresh * s.follow + (p === 'x' ? (rnd() < 0.05 ? 1 : 0) : rnd() < 0.02 ? 1 : 0);
    const missed = rnd() < 0.012 && i < N - 8; // an hour the collector did not run
    for (const m of Object.keys(sum)) t[m].push(s.reach ? (missed ? null : sum[m]) : undefined);
    f.push(missed ? null : Math.round(fol));
  }
  if (s.reach) totals[p] = t;
  followers[p] = f;
}

// the hidden site layer: visits per source (sim pages get ~2% of a short's views), cumulative, on the same hours
const sources = ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'linkedin', 'threads', 'newsletter', 'web'];
const pageOf = { monte_carlo_var: '/sim/var/', kelly_sizing: '/sim/kelly/', vol_smile: '/sim/smile/', gbm_paths: '/sim/gbm/', black_scholes_skew: '/sim/skew/' };
const cut = { youtube: 0.012, tiktok: 0.006, instagram: 0.02, facebook: 0.015, x: 0, linkedin: 0.05 };
const pages = videos.map((v) => {
  const pl = {};
  for (const [p, d] of Object.entries(v.platforms)) if (cut[p]) pl[p] = { hours: d.hours, visits: d.views.map((x) => Math.round(x * cut[p])) };
  const any = Object.values(pl)[0];
  if (any) pl.web = { hours: any.hours, visits: any.visits.map((x, i) => Math.round(x * 0.4 + i * 0.05)) };
  return { id: pageOf[v.id], title: v.title, posted: v.posted, platforms: pl };
});
const stotals = {};
for (const src of sources) {
  const t = [];
  for (let i = 0; i < N; i++) {
    const at = end - (N - 1 - i) * HOUR;
    let n = src === 'newsletter' ? Math.round(i * 0.02) : src === 'threads' ? 0 : 0;
    for (const pg of pages) {
      const d = pg.platforms[src];
      if (!d) continue;
      const k = Math.round((at - Date.parse(pg.posted)) / HOUR) - d.hours[0];
      if (k >= 0) n += d.visits[Math.min(k, d.visits.length - 1)];
    }
    t.push(n);
  }
  stotals[src] = { visits: t };
}
const site = { sources, available: Object.fromEntries(sources.map((s) => [s, ['visits']])), totals: stotals,
  total: hours.map((_, i) => sources.reduce((a, s) => a + stotals[s].visits[i], 0)), pages };

const out = { v: 1, updated: new Date(end).toISOString().replace('.000Z', 'Z'), platforms, available, hours, totals, followers, videos, site };
const file = fileURLToPath(new URL('../data/analytics.sample.json', import.meta.url));
writeFileSync(file, JSON.stringify(out) + '\n');
console.log(file, JSON.stringify(out).length, 'bytes');
