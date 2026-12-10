// The JavaScript twin of queue_race.py, with the same 200,000 queues (100,000 of each kind) and the same
// 10,000-step cap. Even queues move both sides at once (switch), odd queues move one side at a time; a
// queue stops when its bid or ask empties. The ask always starts at 4 and only the bid start moves with
// the slider, so make() walks every queue once from its own fixed coin flips and records, for each whole
// bid 9..16, which side empties first; run() then only tallies. The model odds are plain arithmetic.
export const VIDEO = { bid: 12, rho: 0.34 };
export const NOTE = "200k queues here · 200k in the video";
const N = 200000, P = N / 2, STEPS = 10000, ASK = 4, BMIN = 9, BMAX = 16, NB = BMAX - BMIN + 1;
const EVERY = 500, L = Math.floor((P - (EVERY - 1) - 1) / EVERY) + 1;   // len(up[499::500])

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32, used as raw 32-bit words
  const word = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  let w = 0, nb = 0;                       // a fair pick of 4 is two bits; one uniform gives 16 picks
  const pick = () => { if (nb < 2) { w = word(); nb = 32; } const c = w & 3; w >>>= 2; nb -= 2; return c; };
  const OUT = new Uint8Array(N * NB);      // per queue and bid: 0 still running, 1 ask empties, 2 bid empties
  const T = new Int32Array(NB);
  for (let i = 0; i < N; i++) {
    T.fill(0x7fffffff);
    let ty = 0x7fffffff, lev = BMIN;
    if (i % 2 === 0) {                     // switch: d = ask moves; ask empties at d=-4, bid (start b) at d=+b
      let d = 0;
      for (let t = 1; t <= STEPS; t++) {
        d += (pick() & 1) ? 1 : -1;        // choices 0,2 -> [1,-1]; 1,3 -> [-1,1]
        if (d === -ASK) { ty = t; break; }
        if (d === lev) { T[lev - BMIN] = t; if (++lev > BMAX) break; }
      }
    } else {                               // one side: bid +1, bid -1, ask +1, ask -1
      let x = 0, y = 0;
      for (let t = 1; t <= STEPS; t++) {
        const c = pick();
        if (c === 0) x++;
        else if (c === 1) { if (--x === -lev) { T[lev - BMIN] = t; if (++lev > BMAX) break; } }
        else if (c === 2) y++;
        else if (--y === -ASK) { ty = t; break; }
      }
    }
    for (let j = 0; j < NB; j++) {
      const tb = T[j];
      OUT[i * NB + j] = ty < tb ? 1 : tb < 0x7fffffff ? 2 : 0;
    }
  }
  const up0 = new Float32Array(L), up1 = new Float32Array(L), xs = new Float32Array(L);
  for (let i = 0; i < L; i++) xs[i] = 0.5 + (100 - 0.5) * i / (L - 1);

  function run(k) {
    const j = Math.min(BMAX, Math.max(BMIN, Math.round(k.bid))) - BMIN;
    let sa = 0, st = 0, oa = 0, ot = 0, m = 0;   // cumulative counts over pairs, as in end = cumsum(...)
    for (let p = 0; p < P; p++) {
      const c0 = OUT[(2 * p) * NB + j], c1 = OUT[(2 * p + 1) * NB + j];
      if (c0) { st++; if (c0 === 1) sa++; }
      if (c1) { ot++; if (c1 === 1) oa++; }
      if (p % EVERY === EVERY - 1) { up0[m] = 100 * sa / st; up1[m] = 100 * oa / ot; m++; }
    }
    const swap = 100 * sa / st;
    const ang = [Math.acos(-0) / 2, Math.acos(k.rho) / 2];        // a = arccos(-[0, -rho]) / 2
    const pp = ang.map(v => 50 + 50 * Math.atan(Math.tan(v) / 2) / v);
    const apart = pp[0], real = pp[1];     // not rounded
    const key0 = "[0.5 + (100 - 0.5) * i / (len(up[499::500, 0]) - 1) for i in range(len(up[499::500, 0]))]";
    const key1 = "[0.5 + (100 - 0.5) * i / (len(up[499::500, 1]) - 1) for i in range(len(up[499::500, 1]))]";
    return {
      out: { swap, apart, real },
      data: { [key0]: xs, "up[499::500, 0]": up0, [key1]: xs, "up[499::500, 1]": up1, "p[0]": pp[0], "swap": swap },
    };
  }
  return { run };
}
