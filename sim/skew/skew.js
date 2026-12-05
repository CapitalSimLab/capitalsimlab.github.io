// The JavaScript twin of the short's skew.py (the file offered for download here), with 200,000 simulated months
// instead of 2,000,000. Same steps: lognormal month, rare crash days, re-centre on the index, price two calls by
// average payoff, run Black-Scholes backwards by halving. The random draws are fixed once, so a slider moves the
// picture smoothly instead of reshuffling it.
export const S0 = 4360, K = [4150, 4575], N = 200000, DAYS = 21;
export const VIDEO = { vol: 0.10, odds: 720, size: 0.20 };   // the short's own values

function rng(seed) {                       // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const r = rng(7), Z = new Float32Array(N), U = new Float32Array(N);
for (let i = 0; i < N; i += 2) {           // Box-Muller
  const a = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
  Z[i] = a * Math.cos(b); Z[i + 1] = a * Math.sin(b);
}
for (let i = 0; i < N; i++) U[i] = r();

function phi(x) {                          // normal CDF, Abramowitz-Stegun 7.1.26
  const s = x < 0 ? -1 : 1, y = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * y);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-y * y);
  return 0.5 * (1 + s * e);
}

export const ST = new Float32Array(N), CR = new Uint8Array(N);   // month-end index, crash days in the month

export function run({ vol, odds, size }) {
  const sd = vol / Math.sqrt(12), p = 1 / odds, q = 1 - p, keep = 1 - size;
  const pmf0 = Math.pow(q, DAYS);
  let mean = 0;
  for (let i = 0; i < N; i++) {
    let k = 0, pm = pmf0, c = pmf0; const u = U[i];
    while (u > c && k < DAYS) { k++; pm *= (DAYS - k + 1) / k * p / q; c += pm; }
    CR[i] = k;
    const v = Math.exp(sd * Z[i]) * Math.pow(keep, k);
    ST[i] = v; mean += v;
  }
  const f = S0 / (mean / N);
  const calls = [0, 0];
  for (let i = 0; i < N; i++) {
    const v = ST[i] *= f;
    if (v > K[0]) calls[0] += v - K[0];
    if (v > K[1]) calls[1] += v - K[1];
  }
  calls[0] /= N; calls[1] /= N;
  const w = [0.5, 0.5];
  for (let i = 2; i < 62; i++) for (let j = 0; j < 2; j++) {
    const d = Math.log(S0 / K[j]) / w[j] + w[j] / 2;
    const bs = S0 * phi(d) - K[j] * phi(d - w[j]);
    w[j] += Math.sign(calls[j] - bs) / Math.pow(2, i);
  }
  const iv = w.map(x => 100 * x * Math.sqrt(12));
  return { put: iv[0], call: iv[1], skew: iv[0] - iv[1] };
}

// histogram of month-end index levels; `crash` counts the months that held a crash day
export const H = { lo: 3200, hi: 4900, step: 25 };
export function hist() {
  const n = Math.round((H.hi - H.lo) / H.step), all = new Float64Array(n), crash = new Float64Array(n);
  for (let i = 0; i < N; i++) {
    const b = Math.floor((ST[i] - H.lo) / H.step);
    if (b < 0 || b >= n) continue;
    all[b]++; if (CR[i]) crash[b]++;
  }
  return { n, all, crash };
}

export const CODE = [
  "import numpy as np, statistics as st",
  "S0, K, w = 4360, np.r_[4150, 4575], .5",
  "rng, n = np.random.default_rng(7), 2_000_000",
  "ST = np.exp(rng.normal(0, {vol} / 12 ** .5, n))",
  "ST *= {keep} ** rng.binomial(21, 1 / {odds}, n)  # crash days",
  "ST *= S0 / ST.mean()",
  "calls = (ST[:, None] - K).clip(0).mean(0)  # fair price",
  "N = np.vectorize(st.NormalDist().cdf)",
  "for i in range(2, 62):  # halve the range 60 times",
  "    d = np.log(S0 / K) / w + w / 2",
  "    bs = S0 * N(d) - K * N(d - w)  # price at one vol",
  "    w += np.sign(calls - bs) / 2 ** i  # match price",
  "put_iv, call_iv = np.round(100 * w * 12 ** .5)",
  "print(put_iv, call_iv)",
];
export const lit = k => ({
  vol: String(+k.vol.toFixed(3)).replace(/^0/, ""),
  keep: String(+(1 - k.size).toFixed(2)).replace(/^0/, ""),
  odds: String(Math.round(k.odds)),
});
