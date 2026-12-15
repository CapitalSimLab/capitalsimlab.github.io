// The JavaScript twin of model.py, with 12,000 paths of 240 minutes instead of 5000. Fixed: previous close 3700, the halt
// 5 points of fall away. Each minute a path falls by a normal step whose mean is 0.05 / (gap + fear), and stops
// once it reaches the halt. The standard normals are drawn once per make(), so a slider moves the picture smoothly.
export const VIDEO = { fear: 0.6 };
export const NOTE = "12k paths here · 5000 in the video";
const P = 12000, T = 240, PREV = 3700, HALT = 5;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const n = P * T, Z = new Float32Array(n);
  for (let i = 0; i < n; i += 2) {         // Box-Muller
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    Z[i] = m * Math.cos(b); Z[i + 1] = m * Math.sin(b);
  }

  function run(k) {
    const fear = k.fear, halt_level = PREV * (100 - HALT) / 100;
    let sNear = 0, cNear = 0, sFar = 0, cFar = 0;
    for (let p = 0; p < P; p++) {
      let gap = HALT;                      // halt - path[p, t]; path starts at 0
      const o = p * T;
      for (let t = 0; t < T; t++) {
        let fall = 0;
        if (gap > 0) {                     // step = normal(push, 0.1) * (gap > 0)
          const step = 0.05 / (gap + fear) + 0.1 * Z[o + t];
          const g2 = gap - step > 0 ? gap - step : 0;   // clip(0)
          fall = gap - g2;                 // path[t+1] - path[t]
          if (gap < 1) { sNear += fall; cNear++; }
          else if (gap > 3) { sFar += fall; cFar++; }
          gap = g2;
        }
      }
    }
    const ratio = (sNear / cNear) / (sFar / cFar);   // not rounded
    return {
      out: { halt_level, ratio },
      data: {
        "[0 + (240 - 0) * i / (len([prev_close - prev_close, 0 * halt]) - 1) for i in range(len([prev_close - prev_close, 0 * halt]))]": [0, 240],
        "[prev_close - prev_close, 0 * halt]": [0, 0],
        "-halt": -HALT,
      },
    };
  }
  return { run };
}
