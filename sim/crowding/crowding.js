// The JavaScript twin of the short's crowding.py, with 20,000 simulated crowds instead of 5,000. Same steps:
// Poisson copiers join each year (none in year 0), crowd = 1 + running total, each copier's slice = pool / mean crowd,
// against a pool that halves every 5 years. The `half` knob sits only in a comment of line 10 of the program,
// so, as in Python, it changes nothing. The draws are fixed once per make(), so a slider moves the picture
// smoothly instead of reshuffling it.
export const VIDEO = { rate: 0.2, half: 5 };
export const NOTE = "20k crowds here · 5k in the video";
const CROWDS = 20000, T = 31, POOL = 1.0;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const M = CROWDS * (T - 1);              // year 0 is zeroed, so it needs no draw
  const U = new Float32Array(M);
  for (let i = 0; i < M; i++) U[i] = r();
  const years = [], tot = new Float64Array(T);
  for (let t = 0; t < T; t++) years.push(t);

  function run(k) {
    const rate = k.rate, p0 = Math.exp(-rate);
    tot.fill(0);
    for (let i = 0, j = 0; i < CROWDS; i++) for (let t = 1; t < T; t++, j++) {
      // Poisson(rate) by inverting its cumulative sum on one fixed uniform
      const u = U[j]; let n = 0, pm = p0, c = p0;
      while (u > c && n < 100) { n++; pm *= rate / n; c += pm; }
      tot[t] += n;
    }
    const share = [], expo = [];
    let cum = 0;
    for (let t = 0; t < T; t++) {          // mean of the cumulative sum = cumulative sum of the yearly means
      cum += tot[t] / CROWDS;
      share.push(POOL / (1 + cum));
      expo.push(POOL * Math.pow(0.5, t / 5));
    }
    const share_y5 = share[5], share_y20 = share[20], expo_y20 = expo[20];   // not rounded
    return {
      out: { share_y5, share_y20, expo_y20 },
      data: { "years": years, "share": share, "expo": expo, "expo[20]": expo[20], "share[20]": share[20], "share_y5": share_y5 },
    };
  }
  return { run };
}
