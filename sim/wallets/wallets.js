// The JavaScript twin of model.py, with 20,000 wallets instead of 2000 (cut scaled to
// match) and 200,000 rows per stretch instead of 50,000. Fixed: three regressors with weights .35, (top wallets' mean skill)/10 and 1. Same steps: score two stretches,
// rank them, correlate the ranks, pick the watch list from the first stretch, fit y0 on 1 or 2 columns, score
// the fit out of sample on y1. The random draws are fixed once per make(), so a slider moves the picture smoothly.
export const VIDEO = { luck: 1, cut: 1800 };
export const NOTE = "20k wallets, 200k rows here · 2000, 50k in the video";
const W = 20000, N = 200000, SCALE = W / 2000;   // cut is a rank out of the video's 2000 wallets

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normals = (n) => {                 // Box-Muller
    const z = new Float64Array(n);
    for (let i = 0; i < n; i += 2) {
      const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
      z[i] = m * Math.cos(b); if (i + 1 < n) z[i + 1] = m * Math.sin(b);
    }
    return z;
  };
  const skill = normals(W), E = normals(2 * W);   // skill, then unit noise for both stretches
  const X0 = [normals(N), normals(N), normals(N)], X1 = [normals(N), normals(N), normals(N)];
  const score0 = new Float32Array(W), s0 = new Float64Array(W), s1 = new Float64Array(W);
  const rank0 = new Float64Array(W), rank1 = new Float64Array(W);
  const sorted = new Float64Array(W);
  const rankOf = (s, out) => {              // argsort().argsort(): each wallet's place, by binary search in the sorted scores
    sorted.set(s); sorted.sort();
    for (let i = 0; i < W; i++) {
      let lo = 0, hi = W; const v = s[i];
      while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < v) lo = mid + 1; else hi = mid; }
      out[i] = lo;
    }
  };

  function run(k) {
    for (let i = 0; i < W; i++) {
      s0[i] = skill[i] + k.luck * E[i]; s1[i] = skill[i] + k.luck * E[W + i]; score0[i] = s0[i];
    }
    rankOf(s0, rank0); rankOf(s1, rank1);
    let m0 = 0, m1 = 0;
    for (let i = 0; i < W; i++) { m0 += rank0[i]; m1 += rank1[i]; }
    m0 /= W; m1 /= W;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < W; i++) {
      const dx = rank0[i] - m0, dy = rank1[i] - m1; sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
    }
    const rho = sxy / Math.sqrt(sxx * syy);
    let st = 0, nt = 0;
    for (let i = 0; i < W; i++) if (rank0[i] >= k.cut * SCALE) { st += skill[i]; nt++; }
    const c = st / nt / 10;
    // least squares through the normal equations (1 or 2 columns), then out-of-sample mse on stretch 1
    let a00 = 0, a01 = 0, a11 = 0, g0 = 0, g1 = 0;
    for (let i = 0; i < N; i++) {
      const x0 = X0[0][i], x1 = X0[1][i], y = 0.35 * x0 + c * x1 + X0[2][i];
      a00 += x0 * x0; a01 += x0 * x1; a11 += x1 * x1; g0 += x0 * y; g1 += x1 * y;
    }
    const b1 = g0 / a00, det = a00 * a11 - a01 * a01;
    const b20 = (g0 * a11 - g1 * a01) / det, b21 = (a00 * g1 - a01 * g0) / det;
    let e1 = 0, e2 = 0, sy = 0, syy1 = 0;
    for (let i = 0; i < N; i++) {
      const x0 = X1[0][i], x1 = X1[1][i], y = 0.35 * x0 + c * x1 + X1[2][i];
      const d1 = y - b1 * x0, d2 = y - b20 * x0 - b21 * x1;
      e1 += d1 * d1; e2 += d2 * d2; sy += y; syy1 += y * y;
    }
    const vy = syy1 / N - (sy / N) * (sy / N);
    const anon = 100 - 100 * (e1 / N) / vy, wallets = 100 - 100 * (e2 / N) / vy;   // not rounded
    return { out: { rho, anon, wallets }, data: { "score[0]": score0 } };
  }
  return { run };
}
