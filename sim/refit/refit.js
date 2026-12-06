// The JavaScript twin of the short's har_refit.py, at full size: 400 stocks for 1,490 days. Same steps: volatility
// built from its own 1, 5 and 22 day means with a drifting weight, least squares pooled over the stocks, one fit
// frozen at day 1029 against one refitted daily, both scored by QLIKE over the last 460 days. The gamma(2) shocks are
// fixed once per make(); memory only scales them, so a slider moves the picture smoothly instead of reshuffling it.
export const VIDEO = { memory: 0.5, days: 630 };
export const NOTE = "400 stocks here · 400 in the video";
const T = 1490, N = 400, START = 22, FIT = 1029, TEST = T - FIT - 1;   // TEST = 460 scored days

// Coefficients from the 4x5 block G[b] - G[b - days]: elimination with partial pivoting, as np.linalg.solve does.
function fit(G, b, days, M, B) {
  const hi = b * 20, lo = (b - days) * 20;
  for (let j = 0; j < 20; j++) M[j] = G[hi + j] - G[lo + j];
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let i = c + 1; i < 4; i++) if (Math.abs(M[i * 5 + c]) > Math.abs(M[p * 5 + c])) p = i;
    if (p !== c) for (let j = c; j < 5; j++) {
      const h = M[c * 5 + j]; M[c * 5 + j] = M[p * 5 + j]; M[p * 5 + j] = h;
    }
    for (let i = c + 1; i < 4; i++) {
      const f = M[i * 5 + c] / M[c * 5 + c];
      for (let j = c; j < 5; j++) M[i * 5 + j] -= f * M[c * 5 + j];
    }
  }
  for (let i = 3; i >= 0; i--) {
    let s = M[i * 5 + 4];
    for (let j = i + 1; j < 4; j++) s -= M[i * 5 + j] * B[j];
    B[i] = s / M[i * 5 + i];
  }
}

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const E = new Float32Array(T * N);       // gamma(2, 1) is the sum of two exponentials
  for (let i = 0; i < E.length; i++) { const u = 1 - r(); E[i] = -Math.log(u * (1 - r())); }

  const V = new Float64Array(T * N), G = new Float64Array(T * 20);      // G[t] is a 4x5 block, row by row
  const S5 = new Float64Array(N), S22 = new Float64Array(N);            // running sums behind the 5 and 22 day means
  const M = new Float64Array(20), once4 = new Float64Array(4), roll4 = new Float64Array(4);
  const days1 = new Int32Array(TEST), avgOnce = new Float32Array(TEST), avgRoll = new Float32Array(TEST);
  for (let i = 0; i < TEST; i++) days1[i] = i + 1;

  function run(k) {
    const scale = k.memory, days = Math.round(k.days);
    S5.fill(0); S22.fill(0);
    for (let t = 0; t < START; t++) for (let i = 0; i < N; i++) {
      const v = V[t * N + i] = scale * E[t * N + i];
      S22[i] += v; if (t >= START - 5) S5[i] += v;
    }
    // G starts at 0 on day 21: the first 22 days cancel in every G[b] - G[b - days], as b - days is at least 29.
    G.fill(0, 0, START * 20);
    let sumOnce = 0, sumRoll = 0;

    // One pass over the days: a fit needs only G up to the day before, so the scoring sits in the same loop.
    for (let t = START; t < T; t++) {
      const o = t * N, w = t / 3.3e3, test = t > FIT;
      if (test) {
        if (t === FIT + 1) fit(G, FIT, days, M, once4);
        fit(G, t - 1, days, M, roll4);
      }
      const p0 = once4[0], p1 = once4[1], p2 = once4[2], p3 = once4[3];
      const q0 = roll4[0], q1 = roll4[1], q2 = roll4[2], q3 = roll4[3];
      let x = 0, y = 0, z = 0, xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0, v1 = 0, vx = 0, vy = 0, vz = 0;
      let lossOnce = 0, lossRoll = 0;
      for (let i = 0; i < N; i++) {
        const d = V[o - N + i], f = S5[i] / 5, m = S22[i] / 22;         // day, week and month means
        const v = scale * E[o + i] * (0.1 + w * d + 0.3 * f + 0.1 * m);
        V[o + i] = v;
        S5[i] += v - V[o - 5 * N + i];
        S22[i] += v - V[o - 22 * N + i];
        x += d; y += f; z += m; v1 += v;
        xx += d * d; xy += d * f; xz += d * m; vx += d * v;
        yy += f * f; yz += f * m; vy += f * v;
        zz += m * m; vz += m * v;
        if (test) {
          const zo = v / (p0 + p1 * d + p2 * f + p3 * m), zr = v / (q0 + q1 * d + q2 * f + q3 * m);
          lossOnce += zo - Math.log(zo) - 1;
          lossRoll += zr - Math.log(zr) - 1;
        }
      }
      const g = t * 20, h = g - 20;        // the cumulative sum of X'[X, v]
      G[g] = G[h] + N; G[g + 1] = G[h + 1] + x; G[g + 2] = G[h + 2] + y; G[g + 3] = G[h + 3] + z; G[g + 4] = G[h + 4] + v1;
      G[g + 5] = G[h + 5] + x; G[g + 6] = G[h + 6] + xx; G[g + 7] = G[h + 7] + xy; G[g + 8] = G[h + 8] + xz; G[g + 9] = G[h + 9] + vx;
      G[g + 10] = G[h + 10] + y; G[g + 11] = G[h + 11] + xy; G[g + 12] = G[h + 12] + yy; G[g + 13] = G[h + 13] + yz; G[g + 14] = G[h + 14] + vy;
      G[g + 15] = G[h + 15] + z; G[g + 16] = G[h + 16] + xz; G[g + 17] = G[h + 17] + yz; G[g + 18] = G[h + 18] + zz; G[g + 19] = G[h + 19] + vz;
      if (test) {
        const n = t - FIT;                 // scored days so far
        sumOnce += lossOnce / N; sumRoll += lossRoll / N;
        avgOnce[n - 1] = sumOnce / n; avgRoll[n - 1] = sumRoll / n;
      }
    }
    return {
      out: { once: sumOnce / TEST, roll: sumRoll / TEST },              // not rounded
      data: {
        "list(range(1, len(ql[0]) + 1))": days1,
        "np.cumsum(ql[0]) / np.arange(1, len(ql[0]) + 1)": avgOnce,
        "list(range(1, len(ql[1]) + 1))": days1,
        "np.cumsum(ql[1]) / np.arange(1, len(ql[1]) + 1)": avgRoll,
      },
    };
  }
  return { run };
}
