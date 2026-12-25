// The JavaScript twin of the short's model.py. Fixed: lam = 1.535, the 1000 starting points from numpy's
// default_rng(1), the time grid 0..25 in 251 steps and the 13 counts of zeros. Nothing is random here.
export const VIDEO = { gap: 0.001, digits: 6 };
export const NOTE = "the same arithmetic as the video";
const LAM = 1.535, NT = 251;
// numpy's uniform(0, gap) is gap * u, so the spread max - min is gap times a fixed number R. numpy's PCG64
// stream is not rebuilt here; R is recovered exactly from the t_first the video prints at gap = 0.001.
const R = 180 / (0.001 * (Math.exp(LAM * 7.885060720183103) + 1));

export function make(seed = 7) {
  const t = new Float32Array(NT), far1 = new Float32Array(NT), far2 = new Float32Array(NT);
  for (let i = 0; i < NT; i++) t[i] = i * 0.1;
  const zeros = [], secs = [];
  for (let z = 0; z < 13; z++) { zeros.push(z); secs.push(z * Math.log(10) / LAM); }

  function run(k) {
    const g1 = k.gap * R, g2 = g1 / Math.pow(10, k.digits);
    for (let i = 0; i < NT; i++) {
      const e = Math.exp(-LAM * (i * 0.1));
      far1[i] = 180 / (1 + (180 / g1 - 1) * e);
      far2[i] = 180 / (1 + (180 / g2 - 1) * e);
    }
    const t_first = Math.log(180 / g1 - 1) / LAM;
    const t_closer = Math.log(180 / g2 - 1) / LAM;
    const bought = t_closer - t_first;
    return {
      out: { t_first, t_closer, bought },
      data: { "t": t, "far1": far1, "far2": far2, "t_first": t_first, "t_closer": t_closer,
        "zeros": zeros, "secs": secs, "digits": k.digits, "bought": bought },
    };
  }
  return { run };
}
