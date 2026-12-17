// The JavaScript twin of the short's model.py, with 500,000 simulated endings instead of 1,000,000. Same steps:
// one lognormal ending per path with zero interest, the share within one width of the drift-free centre, the call
// price as the average payoff at strike 100, and the same payoff averaged at spots 70..130. Spot and strike are
// fixed at $100; the normal draws are fixed once per make(), so a slider moves the picture smoothly.
export const VIDEO = { sigma: 0.2, years: 1 };
export const NOTE = "500k paths here · 1m in the video";
const SPOT = 100, STRIKE = 100, N = 500000, SHOW = 20000;
const LEVELS = [70, 80, 90, 100, 110, 120, 130];

function round10(x) {                      // np.round(x, -1): nearest ten, halves to even
  const y = x / 10, f = Math.floor(y), d = y - f;
  const n = d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1);
  return n * 10;
}

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const Z = new Float32Array(N);
  for (let i = 0; i < N; i += 2) {         // Box-Muller
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    Z[i] = m * Math.cos(b); Z[i + 1] = m * Math.sin(b);
  }
  const G = new Float64Array(N), END = new Float32Array(SHOW);   // growth, first endings for the picture

  function run(k) {
    const width = k.sigma * Math.sqrt(k.years), drift = 0.5 * k.sigma * k.sigma * k.years;
    let hits = 0, gsum = 0;
    for (let i = 0; i < N; i++) {
      const mv = width * Z[i] - drift;
      if (Math.abs(mv) < width) hits++;
      const g = Math.exp(mv); G[i] = g; gsum += g;
    }
    for (let i = 0; i < SHOW; i++) END[i] = SPOT * G[i];
    const curve = LEVELS.map(() => 0);
    for (let i = 0; i < N; i++) {          // every row of the grid in one pass: level * growth
      const g = G[i];
      for (let j = 0; j < 7; j++) { const v = LEVELS[j] * g - STRIKE; if (v > 0) curve[j] += v; }
    }
    for (let j = 0; j < 7; j++) curve[j] /= N;
    const price = curve[3];                // row 100 is spot*growth, so its mean payoff is the price
    const inside = 100 * hits / N;
    const gm = gsum / N, rows = LEVELS.map(L => round10(L * gm));
    return {
      out: { inside, price },
      data: { "(spot*growth)[:20000]": END, "strike": STRIKE, "np.round(grid.mean(1), -1)": rows,
        "np.maximum(np.round(grid.mean(1), -1)-strike, 0)": rows.map(v => Math.max(v - STRIKE, 0)),
        "curve": curve, "curve[2]": curve[2] },
    };
  }
  return { run };
}
