// The JavaScript twin of model.py: the same 500 simulated years of 252 trading days. Fixed: start price 100,
// strike 100, rebalancing every day, the logistic stand-in for the normal CDF, and the draws themselves.
// Python's z comes from np.random.default_rng(1), so make() rebuilds that exact stream (SeedSequence, PCG64,
// numpy's ziggurat normal) once; run() rebuilds the price paths from it for the knob's vol. The outputs are
// Python's, over those 500 paths; data["net"] adds 19,500 more paths from mulberry32 draws so the histogram
// is smooth (rows past E splice the halves of two drawn rows, to stay inside the 4M-number budget).
export const VIDEO = { held: 1, vol: 0.2 };
export const NOTE = "20k paths here · 500 in the video";
const P = 500, D = 252, E = 15300, X = 19500, HALF = 126;

const Nf = (x) => 1 / (1 + Math.exp(-1.5976 * x - 0.07056 * x * x * x));

// numpy's SeedSequence(entropy).generate_state(8 uint32 words), all arithmetic mod 2^32
function seedWords(entropy) {
  const hc = [0x43b0d7e5];
  const hashmix = (v) => { v = (v ^ hc[0]) >>> 0; hc[0] = Math.imul(hc[0], 0x931e8875) >>> 0;
    v = Math.imul(v, hc[0]) >>> 0; return (v ^ (v >>> 16)) >>> 0; };
  const mix = (x, y) => { let r = (Math.imul(0xca01f9dd, x) - Math.imul(0x4973f715, y)) >>> 0; return (r ^ (r >>> 16)) >>> 0; };
  const pool = [0, 0, 0, 0], ent = [entropy >>> 0];
  for (let i = 0; i < 4; i++) pool[i] = hashmix(i < ent.length ? ent[i] : 0);
  for (let s = 0; s < 4; s++) for (let d = 0; d < 4; d++) if (s !== d) pool[d] = mix(pool[d], hashmix(pool[s]));
  let hb = 0x8b51f9dd; const out = [];
  for (let i = 0; i < 8; i++) {
    let v = (pool[i % 4] ^ hb) >>> 0; hb = Math.imul(hb, 0x58f38ded) >>> 0;
    v = Math.imul(v, hb) >>> 0; out.push((v ^ (v >>> 16)) >>> 0);
  }
  return out;
}

// 128-bit numbers as 8 little-endian 16-bit limbs
const fromWords = (w3, w2, w1, w0) => [w0 & 0xffff, w0 >>> 16, w1 & 0xffff, w1 >>> 16, w2 & 0xffff, w2 >>> 16, w3 & 0xffff, w3 >>> 16];
function add128(a, b) { let c = 0; const r = new Array(8);
  for (let i = 0; i < 8; i++) { const s = a[i] + b[i] + c; r[i] = s & 0xffff; c = s >>> 16; } return r; }
function mul128(a, b) { const r = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 8; i++) { let c = 0;
    for (let j = 0; i + j < 8; j++) { const s = r[i + j] + a[i] * b[j] + c; r[i + j] = s % 65536; c = Math.floor(s / 65536); } }
  return r; }
const MULT = fromWords(0x2360ED05, 0x1FC65DA4, 0x4385DF64, 0x9FCCF645);

// ziggurat tables as in numpy (Marsaglia-Tsang, 256 strips, 52-bit mantissa)
const KI = new Float64Array(256), WI = new Float64Array(256), FI = new Float64Array(256);
const ZR = 3.6541528853610088, ZV = 0.00492867323399;
(function () {
  const m1 = 4503599627370496, f = (x) => Math.exp(-0.5 * x * x);
  let dn = ZR, tn = dn; const q = ZV / f(dn);
  KI[0] = Math.floor(dn / q * m1); KI[1] = 0; WI[0] = q / m1; WI[255] = dn / m1; FI[0] = 1; FI[255] = f(dn);
  for (let i = 254; i >= 1; i--) {
    dn = Math.sqrt(-2 * Math.log(ZV / dn + f(dn)));
    KI[i + 1] = Math.floor(dn / tn * m1); tn = dn; FI[i] = f(dn); WI[i] = dn / m1;
  }
})();

export function make(seed = 7) {
  // PCG64 seeded like np.random.default_rng(1); the page's seed cannot change Python's fixed draws
  const w = seedWords(1);
  const initstate = fromWords(w[1], w[0], w[3], w[2]), initseq = fromWords(w[5], w[4], w[7], w[6]);
  const inc = new Array(8); let c = 1;     // inc = (initseq << 1) | 1
  for (let i = 0; i < 8; i++) { const s = initseq[i] * 2 + c; inc[i] = s & 0xffff; c = s >>> 16; }
  inc[0] |= 1;
  let st = add128(mul128([0, 0, 0, 0, 0, 0, 0, 0], MULT), inc);
  st = add128(st, initstate);
  st = add128(mul128(st, MULT), inc);
  let H = 0, L = 0;                        // last 64-bit output, high and low words
  const next64 = () => {                   // step, then XSL-RR output
    st = add128(mul128(st, MULT), inc);
    const hi = ((st[7] << 16) | st[6]) >>> 0, hl = ((st[5] << 16) | st[4]) >>> 0;
    const lh = ((st[3] << 16) | st[2]) >>> 0, lo = ((st[1] << 16) | st[0]) >>> 0;
    const xh = (hi ^ lh) >>> 0, xl = (hl ^ lo) >>> 0, rot = hi >>> 26;
    if (rot === 0) { H = xh; L = xl; }
    else if (rot < 32) { H = ((xh >>> rot) | (xl << (32 - rot))) >>> 0; L = ((xl >>> rot) | (xh << (32 - rot))) >>> 0; }
    else if (rot === 32) { H = xl; L = xh; }
    else { const r2 = rot - 32; H = ((xl >>> r2) | (xh << (32 - r2))) >>> 0; L = ((xh >>> r2) | (xl << (32 - r2))) >>> 0; }
  };
  const nextDouble = () => { next64(); return (H * 2097152 + (L >>> 11)) / 9007199254740992; };
  const normal = () => {                   // numpy's random_standard_normal
    for (;;) {
      next64();
      const idx = L & 0xff, sign = (L >>> 8) & 1;
      const rabs = (H & 0x1fffffff) * 8388608 + (L >>> 9), bit8 = (L >>> 17) & 1;
      let x = rabs * WI[idx]; if (sign) x = -x;
      if (rabs < KI[idx]) return x;
      if (idx === 0) {
        for (;;) {
          const xx = -(1 / ZR) * Math.log1p(-nextDouble()), yy = -Math.log1p(-nextDouble());
          if (yy + yy > xx * xx) return bit8 ? -(ZR + xx) : ZR + xx;
        }
      } else if ((FI[idx - 1] - FI[idx]) * nextDouble() + FI[idx] < Math.exp(-0.5 * x * x)) return x;
    }
  };
  const Z = new Float64Array(P * D);
  for (let i = 0; i < P * D; i++) Z[i] = normal();
  let a = seed >>> 0;                      // mulberry32, for the extra histogram paths only
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ZX = new Float32Array(E * D);
  for (let i = 0; i < E * D; i += 2) {     // Box-Muller
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    ZX[i] = m * Math.cos(b); ZX[i + 1] = m * Math.sin(b);
  }
  const bet = new Float64Array(P), netd = new Float64Array(P);
  const bet100 = new Float32Array(100), net100 = new Float32Array(100), net = new Float32Array(P + X);
  const idx = new Int32Array(100);
  for (let i = 0; i < 100; i++) idx[i] = i + 1;
  const sd = new Float64Array(D), sq = Math.sqrt(252);

  function run(k) {
    const vol = k.vol, held = k.held, a0 = vol * vol / 504;
    for (let t = 0; t < D; t++) sd[t] = vol * Math.sqrt(1 - t / 252);
    const prem = 200 * Nf(vol / 2);
    let sb = 0, sn = 0;
    for (let p = 0; p < P; p++) {
      // walk the path: w is the running log-price, hedge with N(d) shares before each day's move
      let w = 0, S = 100, hedge = 0; const o = p * D;
      for (let t = 0; t < D; t++) {
        const s = sd[t];
        let d = Math.log(S / 100) / s + s / 2;
        d = d < -8 ? -8 : d > 8 ? 8 : d;
        w += vol * Z[o + t] / sq - a0;
        const S1 = 100 * Math.exp(w);
        hedge += Nf(d) * (S1 - S);
        S = S1;
      }
      const b = Math.max(S - 100, 0) - prem + 100, n = b - held * hedge;
      bet[p] = b; netd[p] = n; net[p] = n;
      sb += b; sn += n;
    }
    for (let p = 0; p < X; p++) {          // the same walk on the extra draws, for the histogram only
      const j = p < E ? p : p - E, o1 = j * D, o2 = (p < E ? j : (j + E / 2) % E) * D;
      let w = 0, S = 100, hedge = 0;
      for (let t = 0; t < D; t++) {
        const s = sd[t], o = t < HALF ? o1 : o2;
        let d = w / s + s / 2;             // log(S/100) = w
        d = d < -8 ? -8 : d > 8 ? 8 : d;
        w += vol * ZX[o + t] / sq - a0;
        const S1 = 100 * Math.exp(w);
        hedge += Nf(d) * (S1 - S);
        S = S1;
      }
      net[P + p] = Math.max(S - 100, 0) - prem + 100 - held * hedge;
    }
    const mb = sb / P, mn = sn / P;        // population std, two passes, as np.std
    let vb = 0, vn = 0;
    for (let p = 0; p < P; p++) { vb += (bet[p] - mb) ** 2; vn += (netd[p] - mn) ** 2; }
    const no_shares = Math.sqrt(vb / P), with_shares = Math.sqrt(vn / P);
    const times_flatter = no_shares / with_shares;
    for (let i = 0; i < 100; i++) { bet100[i] = bet[i]; net100[i] = netd[i]; }
    return {
      out: { no_shares, with_shares, times_flatter },
      data: { "np.arange(1, 101)": idx, "bet[:100]": bet100, "net[:100]": net100, "net": net },
    };
  }
  return { run };
}
