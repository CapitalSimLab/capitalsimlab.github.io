// The JavaScript twin of the short's sharpe_test.py, with the same 400,000 simulated tests. Same steps: an error
// shared by every asset plus noise that averages away, then how often the usual 1.96 band rejects the truth.
// The random draws are fixed once per make() as standard normals and scaled inside run(), so a slider moves the
// picture smoothly instead of reshuffling it.
export const VIDEO = { count: 49, shared_size: 10 };
export const NOTE = "400k tests here · 400k in the video";
const A = 500, FROM = 49, N = 400000;      // assets, first index drawn, simulated tests

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normals = (n) => {                 // Box-Muller, n even
    const z = new Float32Array(n);
    for (let i = 0; i < n; i += 2) {
      const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
      z[i] = m * Math.cos(b); z[i + 1] = m * Math.sin(b);
    }
    return z;
  };
  // Python makes 40 paths; only the first, avg_error[0], is shown, so only that one is drawn here.
  const zShared = normals(2)[0], zOwn = normals(A);
  const Z0 = normals(N), Z1 = normals(N), ZS = normals(N);   // noise for each pick, and the error both share

  // No knob touches the asset counts, the band or the averaged own noise.
  const L = A - FROM;
  const assets = new Int32Array(L), band = new Float32Array(L), minusBand = new Float32Array(L);
  const ownAvg = new Float64Array(L), avgError = new Float32Array(L);
  for (let i = 0, sum = 0; i < A; i++) {
    sum += 100 * zOwn[i];                  // own.cumsum(1)
    if (i < FROM) continue;
    const j = i - FROM;
    assets[j] = i + 1;
    band[j] = 1.96 * 100 / Math.sqrt(i + 1);
    minusBand[j] = -band[j];
    ownAvg[j] = sum / (i + 1);
  }

  function run(k) {
    const sharedSd = k.shared_size, shared = sharedSd * zShared;
    for (let j = 0; j < L; j++) avgError[j] = shared + ownAvg[j];

    // pick = [count, 499] are indexes, so they stand for count + 1 and 500 assets
    const sd0 = 100 / Math.sqrt(k.count + 1), sd1 = 100 / Math.sqrt(A);
    const band0 = 1.96 * sd0, band1 = 1.96 * sd1;
    let n0 = 0, n1 = 0;
    for (let i = 0; i < N; i++) {
      const s = sharedSd * ZS[i];          // one shared error per test, the same for both picks
      n0 += Math.abs(sd0 * Z0[i] + s) > band0 ? 1 : 0;
      n1 += Math.abs(sd1 * Z1[i] + s) > band1 ? 1 : 0;
    }
    return {
      out: { rate_50: 100 * n0 / N, rate_500: 100 * n1 / N },   // not rounded
      data: { "assets[49:]": assets, "band[49:]": band, "-band[49:]": minusBand,
        "avg_error[0][49:]": avgError, "shared[0, 0]": shared },
    };
  }
  return { run };
}
