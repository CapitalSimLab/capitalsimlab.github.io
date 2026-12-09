// The JavaScript twin of the short's crowding.py. Same steps: orders queued ahead of you, square-root impact
// averaged over the crowd, profit per follower, the last crowd size that still pays, the seller's fee income.
// Fixed: spread, vol, the order size and crowds of 1 to 1000. Nothing is random, so make() ignores its seed.
export const VIDEO = { edge: 0.01, volume: 5e6, fee: 50 };
export const NOTE = "the same arithmetic as the video";
const SPREAD = 0.002, VOL = 0.03, ORDER = 2000, N = 1000, STEP = 3;

function tens(n) {                         // Python's round(n, -1) on a whole number: a tie goes to the even ten
  const q = Math.floor(n / 10), r = n - 10 * q;
  return 10 * (r > 5 || (r === 5 && q % 2 === 1) ? q + 1 : q);
}

export function make(seed = 7) {
  const profit = new Float64Array(N);      // profit[i] belongs to a crowd of i + 1
  const M = Math.ceil(N / STEP);
  const crowdAll = new Int32Array(M), profitAll = new Float32Array(M);     // [::3]
  const crowdPast = new Int32Array(M), profitPast = new Float32Array(M);   // [even-1::3]
  for (let j = 0; j < M; j++) crowdAll[j] = j * STEP + 1;

  function run(k) {
    const net = k.edge - SPREAD;
    let sum = 0, last = 0;
    for (let i = 0; i < N; i++) {
      sum += Math.sqrt(ORDER * i / k.volume);                // running sum, as np.cumsum
      profit[i] = ORDER * (net - VOL * sum / (i + 1));
      if (profit[i] > 0) last = i + 1;                       // crowd[profit > 0][-1]
    }
    const few = profit[99];                                  // not rounded
    // This rounding to tens stays: the program itself goes on to use the rounded head count, in income and
    // as the place where the second line starts.
    const even = tens(last);
    const income = k.fee * even;

    for (let j = 0; j < M; j++) profitAll[j] = profit[j * STEP];
    let m = 0;
    for (let i = Math.max(even - 1, 0); i < N; i += STEP) { crowdPast[m] = i + 1; profitPast[m++] = profit[i]; }
    return {
      out: { few, even, income },
      data: { "crowd[::3]": crowdAll, "profit[::3]": profitAll,
        "crowd[even-1::3]": crowdPast.subarray(0, m), "profit[even-1::3]": profitPast.subarray(0, m) },
    };
  }
  return { run };
}
