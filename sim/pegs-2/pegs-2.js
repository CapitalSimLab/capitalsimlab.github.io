// The JavaScript twin of the short's model.py, with 200,000 random walks instead of 3,000. Same steps: Pascal's row
// of ways, paths and the middle count, coin-flip walks of n steps, the share ending at each net move, the bell
// curve, and the option priced by averaging the payoff over the row. The coin flips are drawn once per make() for
// the longest row (20), so a slider moves the picture smoothly instead of reshuffling it.
export const VIDEO = { rows: 11, move: 2, line: 100 };
export const NOTE = "200k walks here · 3k in the video";
const N = 200000, MAXN = 20;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // running sums of each walk's steps, walk i after j+1 steps at C[i*MAXN + j]; step is -1 if u < 0.5 else +1
  const C = new Int8Array(N * MAXN);
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let j = 0; j < MAXN; j++) { s += r() < 0.5 ? -1 : 1; C[i * MAXN + j] = s; }
  }
  const x = new Float32Array(201), bell = new Float32Array(201);
  for (let i = 0; i < 201; i++) x[i] = 60 + 80 * i / 200;
  const cnt = new Int32Array(2 * MAXN + 1);

  function run(k) {
    const n = Math.trunc(k.rows), move = k.move, line = k.line;
    const ways = [1];
    for (let j = 0; j < n; j++) ways.push(ways[j] * (n - j) / (j + 1));
    let paths = 0, middle = -Infinity;
    for (const w of ways) { paths += w; if (w > middle) middle = w; }
    const ar = [], net = [];
    for (let j = 0; j <= n; j++) { ar.push(j); net.push(2 * j - n); }
    cnt.fill(0);                           // walks ending at each net value, offset by MAXN
    for (let i = 0; i < N; i++) cnt[C[i * MAXN + n - 1] + MAXN]++;
    const share = net.map(s => 100 * cnt[s + MAXN] / N);
    for (let i = 0; i < 201; i++) {
      const z = (x[i] - 100) / move;
      bell[i] = 79.79 / Math.sqrt(n) * Math.exp(-z * z / (2 * n));
    }
    let option = 0;
    for (let j = 0; j <= n; j++) option += ways[j] * Math.max(100 + move * net[j] - line, 0);
    option /= paths;
    const walkLine = (w) => { const o = [100]; for (let j = 0; j < n; j++) o.push(100 + move * C[w * MAXN + j]); return o; };
    return {
      out: { paths, middle, option },
      data: {
        "x": x, "bell": bell,
        "100 + move * net": net.map(v => 100 + move * v),
        "share": share, "line": line,
        "np.arange(n + 1)": ar,
        "100 + move * np.arange(n + 1)": ar.map(v => 100 + move * v),
        "100 - move * np.arange(n + 1)": ar.map(v => 100 - move * v),
        "100 + move * walk[0]": walkLine(0),
        "100 + move * walk[1]": walkLine(1),
      },
    };
  }
  return { run };
}
