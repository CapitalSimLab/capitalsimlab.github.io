// The JavaScript twin of the short's copula_pool.py, with 200,000 simulated years instead of 100,000 (same 100
// loans a year). Same model: one shared "housing luck" draw a year, each loan defaults when
// sqrt(rho) m + sqrt(1-rho) e falls below the 5% cutoff, defaults counted per year at rho_lo and rho_hi, and a
// senior slice that loses once half a loan per default exceeds attach. Draws are fixed once per make(), so a
// slider moves the picture smoothly instead of reshuffling it.
// Not line-for-line: given m, the 100 loans default independently, so a year's count is Binomial(100, p(m)) with
// p(m) = Phi((cutoff - sqrt(rho) m) / sqrt(1-rho)). Each year keeps one uniform, which run turns into a count by
// inverting that binomial's cumulative sum: the same distribution as counting 100 own draws, for 2 random
// numbers a year instead of 101. The cutoff np.quantile(e, 0.05) over 10 million normals is the normal 5% point.
export const VIDEO = { rho_lo: 0.1, rho_hi: 0.4, attach: 0.1 };
export const NOTE = "200k years here · 100k in the video";
const N = 200000, L = 100, CUTOFF = -1.6448536269514722;

function phi(x) {                          // normal CDF, Abramowitz-Stegun 7.1.26
  const s = x < 0 ? -1 : 1, y = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * y);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-y * y);
  return 0.5 * (1 + s * e);
}

// smallest n with P(Binomial(L, p) <= n) >= u, for p <= 0.5
function binInv(u, p) {
  const q = 1 - p, ratio = p / q;
  let n = 0, pm = Math.pow(q, L), c = pm;
  while (u > c && n < L) { n++; pm *= (L - n + 1) / n * ratio; c += pm; }
  return n;
}

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const M = new Float32Array(N), U = new Float64Array(N);
  for (let i = 0; i < N; i += 2) {         // Box-Muller: housing luck
    const g = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    M[i] = g * Math.cos(b); M[i + 1] = g * Math.sin(b);
  }
  for (let i = 0; i < N; i++) U[i] = r();  // one uniform per year for its default count

  const P0 = new Int32Array(N), P1 = new Int32Array(N);

  function count(rho, P) {
    const sr = Math.sqrt(rho), s1 = Math.sqrt(1 - rho);
    let tot = 0;
    for (let i = 0; i < N; i++) {
      const p = phi((CUTOFF - sr * M[i]) / s1);
      // for p > 1/2 count the survivors instead, so (1-p)^100 cannot underflow
      const c = p <= 0.5 ? binInv(U[i], p) : L - binInv(1 - U[i], 1 - p);
      P[i] = c; tot += c;
    }
    return tot / N;
  }

  function run(k) {
    const avg_lo = count(k.rho_lo, P0), avg_hi = count(k.rho_hi, P1);
    let h0 = 0, h1 = 0;
    for (let i = 0; i < N; i++) {
      if (0.5 * P0[i] / L > k.attach) h0++;
      if (0.5 * P1[i] / L > k.attach) h1++;
    }
    const hit_lo = 100 * h0 / N, hit_hi = 100 * h1 / N;   // not rounded
    return {
      out: { avg_lo, avg_hi, hit_lo, hit_hi },
      data: { "path[0]": P0, "senior_line": 200 * k.attach + 0.5, "path[1]": P1 },
    };
  }
  return { run };
}
