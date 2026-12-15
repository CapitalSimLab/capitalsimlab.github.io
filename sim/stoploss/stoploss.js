// The JavaScript twin of stop_loss.py, with the same 600,000 simulated months. Fixed: mu = 0.8, vol = 4.5 (monthly %),
// a bad month is one below -5. Same steps: one set of normal shocks, two AR(1) return paths (carry 0 and the knob),
// the month after every bad month, and what bonds win over it. The shocks are drawn once per make(), so a slider
// moves the picture smoothly instead of reshuffling it.
export const VIDEO = { carry: 0.15, bond: 0.4 };
export const NOTE = "600k months here · 600k in the video";
const MU = 0.8, VOL = 4.5, CUT = -5, N = 600000;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const Z = new Float64Array(N);
  for (let i = 0; i < N; i += 2) {         // Box-Muller
    const m = Math.sqrt(-2 * Math.log(1 - rnd())), b = 2 * Math.PI * rnd();
    Z[i] = m * Math.cos(b); Z[i + 1] = m * Math.sin(b);
  }
  const R = new Float64Array(N);
  const NX = [new Float32Array(N), new Float32Array(N)];   // reused buffers; run hands out the filled part

  function run(k) {
    const cs = [0.0, k.carry], nxt = [], gain = [];
    let bad = 0;
    for (let j = 0; j < 2; j++) {
      const c = cs[j], s = VOL * Math.sqrt(1 - c * c), buf = NX[j];
      R[0] = MU + s * Z[0];
      let n = 0, sum = 0;
      bad = R[0] < CUT ? 1 : 0;
      for (let t = 1; t < N; t++) {        // the carry uses the already-carried previous month, as in the loop
        const x = MU + s * Z[t] + c * (R[t - 1] - MU);
        if (R[t - 1] < CUT) { buf[n++] = x; sum += x; }
        R[t] = x;
        if (x < CUT) bad++;
      }
      nxt.push(buf.subarray(0, n));
      gain.push(k.bond - sum / n);
    }
    const stopped_pct = 100 * bad / N;     // from the last path (the carry one), as r is in Python
    return {
      out: { random_gain: gain[0], momentum_gain: gain[1], stopped_pct },
      data: { "nxt[0]": nxt[0], "bond": k.bond, "nxt[1]": nxt[1] },
    };
  }
  return { run };
}
