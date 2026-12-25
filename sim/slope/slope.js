// The JavaScript twin of model.py, with the same 240 series of 500 points. Fixed: the score grid -2..2, the
// premium spread 0.02 and the seeded draws (standard normals, scaled by the knobs inside run). Same steps: fit a
// line to each series, then trade it with weights dev / (dev . dev), and count where the two agree.
export const VIDEO = { edge: 0.004, noise: 0.08 };
export const NOTE = "240 series here · 240 in the video";
const T = 240, P = 500;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const M = T + T * P, Z = new Float64Array(M);
  for (let i = 0; i < M; i += 2) {         // Box-Muller
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    Z[i] = m * Math.cos(b); Z[i + 1] = m * Math.sin(b);
  }
  const score = new Float64Array(P);
  for (let j = 0; j < P; j++) score[j] = -2 + 4 * j / (P - 1);
  let sm = 0; for (let j = 0; j < P; j++) sm += score[j];
  sm /= P;
  const dev = new Float64Array(P); let dd = 0;
  for (let j = 0; j < P; j++) { dev[j] = score[j] - sm; dd += dev[j] * dev[j]; }
  const w = new Float64Array(P); let aw = 0;
  for (let j = 0; j < P; j++) { w[j] = dev[j] / dd; aw += Math.abs(w[j]); }
  const ends = w[P - 1] / (aw / P);
  const xs = new Float32Array(T);
  for (let i = 0; i < T; i++) xs[i] = 239 * i / (T - 1);
  const S100 = new Float32Array(T), P100 = new Float32Array(T), row = new Float64Array(P);

  function run(k) {
    let agree = 0, pm = 0;
    for (let i = 0; i < T; i++) {
      const prem = k.edge + 0.02 * Z[i], off = T + i * P;
      let ym = 0;
      for (let j = 0; j < P; j++) { const y = prem * score[j] + k.noise * Z[off + j]; row[j] = y; ym += y; }
      ym /= P;
      let sxy = 0, sxx = 0, pr = 0;
      for (let j = 0; j < P; j++) {        // least-squares slope, as polyfit's degree-1 term
        const dx = score[j] - sm; sxy += dx * (row[j] - ym); sxx += dx * dx; pr += row[j] * w[j];
      }
      const sl = sxy / sxx;
      if (Math.abs(sl - pr) <= 1e-8 + 1e-5 * Math.abs(pr)) agree++;   // np.isclose defaults
      S100[i] = sl * 100; P100[i] = pr * 100; pm += pr;
    }
    pm /= T;
    return {
      out: { agree, ends },
      data: {
        "[0 + (239 - 0) * i / (len(slopes * 100) - 1) for i in range(len(slopes * 100))]": xs,
        "slopes * 100": S100,
        "[0 + (239 - 0) * i / (len(profits * 100) - 1) for i in range(len(profits * 100))]": xs,
        "profits * 100": P100,
        "profits.mean() * 100": pm * 100,
      },
    };
  }
  return { run };
}
