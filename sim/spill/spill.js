// The JavaScript twin of the short's subslots.py, at full size: 40 days of 86,400 seconds. Same steps: the gap walks
// every second, a try comes every `slot` seconds (row 0) or every second (row 1) and lands 35% of the time, and a
// try that lands skims whatever is past the fee. Both rows see the same price moves, as in Python.
// Fixed: 40 days, the 35% chance, the 1-second row, and every random draw (made once per make()).
export const VIDEO = { slot: 12, fee: 5, move: 1.07 };
export const NOTE = "40 days here · 40 in the video";
const DAYS = 40, SECS = 86400, N = DAYS * SECS, P = 0.35;
const T0 = 47928, T1 = 48049;              // the stretch of day 0 that is drawn, path[T0:T1]

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // W[i]: the sum of the day's standard normal moves up to and including that second (second t sits at day * SECS + t - 1).
  // With no skim, a gap is just move * W, so run() only has to visit the seconds where a try lands.
  const W = new Float32Array(N);
  let sum = 0;
  for (let i = 0; i < N; i += 2) {         // Box-Muller
    if (i % SECS === 0) sum = 0;           // each day starts at a gap of 0
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    W[i] = sum += m * Math.cos(b); W[i + 1] = sum += m * Math.sin(b);
  }

  // Would a try in this second land? One yes/no per second and row. The 35% depends on no knob, so it is settled here.
  // One uniform serves 16 of them: after each test, the part of [0, 1) it fell in is stretched back to [0, 1).
  const HIT = [new Uint8Array(N), new Uint8Array(N)];
  for (const h of HIT) for (let i = 0, u = 0; i < N; i++) {
    if (i % 16 === 0) u = r();
    if (u < P) { h[i] = 1; u /= P; } else u = (u - P) / (1 - P);
  }

  // Row 1 tries every second, whatever the knobs: keep W at its landed seconds only, day after day.
  const START = new Int32Array(DAYS + 1);
  let n = 0;
  for (let i = 0; i < N; i++) n += HIT[1][i];
  const W1 = new Float32Array(n);
  n = 0;
  for (let d = 0; d < DAYS; d++) {
    for (let i = d * SECS; i < (d + 1) * SECS; i++) if (HIT[1][i]) W1[n++] = W[i];
    START[d + 1] = n;
  }

  const LEN = T1 - T0, X = new Float32Array(LEN), Y = [new Float32Array(LEN), new Float32Array(LEN)];
  for (let i = 0; i < LEN; i++) X[i] = 120 * i / (LEN - 1);

  function trace(row, wait, fee, move) {   // day 0 second by second, for the drawn stretch of path
    const h = HIT[row], y = Y[row];
    let off = 0;
    for (let t = 1; t < T1; t++) {
      let gap = move * W[t - 1] + off;
      if (t % wait === 0 && h[t - 1]) {
        const s = Math.max(Math.abs(gap) - fee, 0) * Math.sign(gap);
        off -= s; gap -= s;
      }
      if (t >= T0) y[t - T0] = gap;
    }
    return y;
  }

  function run(k) {
    const slot = k.slot, fee = k.fee, move = k.move, H = HIT[0];
    let sum0 = 0, n0 = 0, sum1 = 0, n1 = 0;
    for (let d = 0; d < DAYS; d++) {
      let off = 0;                         // gap = move * W + off; off is minus everything skimmed so far today
      for (let i = d * SECS + slot - 1, end = (d + 1) * SECS; i < end; i += slot) {
        if (H[i] === 0) continue;
        const gap = move * W[i] + off;
        if (gap > fee) { const s = gap - fee; off -= s; sum0 += s; n0++; }
        else if (gap < -fee) { const s = -gap - fee; off += s; sum0 += s; n0++; }
      }
      off = 0;
      for (let i = START[d], end = START[d + 1]; i < end; i++) {
        const gap = move * W1[i] + off;
        if (gap > fee) { const s = gap - fee; off -= s; sum1 += s; n1++; }
        else if (gap < -fee) { const s = -gap - fee; off += s; sum1 += s; n1++; }
      }
    }
    const big = sum0 / n0, small = sum1 / n1, more = n1 / n0;   // not rounded
    return {
      out: { big, small, more },
      data: {
        "[0 + (120 - 0) * i / (len([float(p[0][0]) for p in path[47928:48049]]) - 1) for i in range(len([float(p[0][0]) for p in path[47928:48049]]))]": X,
        "[float(p[0][0]) for p in path[47928:48049]]": trace(0, slot, fee, move),
        "[0 + (120 - 0) * i / (len([float(p[1][0]) for p in path[47928:48049]]) - 1) for i in range(len([float(p[1][0]) for p in path[47928:48049]]))]": X,
        "[float(p[1][0]) for p in path[47928:48049]]": trace(1, 1, fee, move),
        "fee": fee,
      },
    };
  }
  return { run };
}
