// The JavaScript twin of the short's beta_drift.py, with 20,000 firms instead of 2,000. Fixed: two windows of
// 84 months, market drawn as normal(0.008, 0.045). The draws are made once per make(), so a slider moves the
// picture smoothly instead of reshuffling it.
export const VIDEO = { luck: 0.07, spread: 0.3, calm: 0.1 };
export const NOTE = "20k firms here · 2k in the video";
const N = 20000, T = 84;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let spare = null;
  const nrm = () => {                      // Box-Muller, both halves used
    if (spare !== null) { const s = spare; spare = null; return s; }
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    spare = m * Math.sin(b); return m * Math.cos(b);
  };
  const Z0 = new Float64Array(N);          // true_beta = 1 + spread * Z0
  for (let i = 0; i < N; i++) Z0[i] = nrm();
  // stock @ m / (m @ m) = beta + luck * (Zluck @ m) / (m @ m), since market @ m = m @ m for centred m.
  // So each window's unit-luck slope noise L[w][i] is fixed once here; run only scales it by the luck knob.
  const L = [new Float64Array(N), new Float64Array(N)];
  const mk = new Float64Array(T), zrow = new Float64Array(T);
  for (let w = 0; w < 2; w++) {
    let mean = 0;
    for (let t = 0; t < T; t++) { mk[t] = 0.008 + 0.045 * nrm(); mean += mk[t]; }
    mean /= T;
    let mm = 0;
    for (let t = 0; t < T; t++) { mk[t] -= mean; mm += mk[t] * mk[t]; }
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let t = 0; t < T; t++) s += nrm() * mk[t];
      L[w][i] = s / mm;
    }
  }
  const S0 = new Float32Array(N);

  function run(k) {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < N; i++) {
      let b = 1 + k.spread * Z0[i];
      const x = b + k.luck * L[0][i];
      b += k.calm * (1 - b);               // firm calms
      const y = b + k.luck * L[1][i];
      S0[i] = x;
      sx += x; sy += y; sxx += x * x; sxy += x * y;
    }
    const mx = sx / N, my = sy / N;        // polyfit degree 1 = least-squares line
    const slope = (sxy / N - mx * my) / (sxx / N - mx * mx), icpt = my - slope * mx;
    const crossing = slope * 1 + icpt, forecast = slope * 2 + icpt;   // not rounded
    return { out: { crossing, forecast }, data: { "seen[0]": S0 } };
  }
  return { run };
}
