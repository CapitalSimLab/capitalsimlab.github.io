// The JavaScript twin of model.py, with all 504,000 simulated days (2,000 years). Fixed: target risk T = 0.15, the
// drifting log-volatility, the daily moves m, the 42-day own-swing average. The year-by-year line is one path, so
// the draws reproduce numpy's own stream (default_rng(6): SeedSequence, PCG64, ziggurat normals) instead of
// mulberry32; they are made once per make(), so a slider moves the picture smoothly instead of reshuffling it.
export const VIDEO = { slow: 126, push: 6 };
export const NOTE = '504k days here · 504k in the video';
const T = 0.15, D = 504000, Y = 252, NY = D / Y, PYSEED = 6;

function seedSeq(seed) {                 // numpy SeedSequence(seed).generate_state(8 uint32 words)
  let hc = 0x43b0d7e5;
  const hashmix = (v) => { v = (v ^ hc) >>> 0; hc = Math.imul(hc, 0x931e8875) >>> 0; v = Math.imul(v, hc) >>> 0; return (v ^ (v >>> 16)) >>> 0; };
  const mix = (x, y) => { const r = (Math.imul(0xca01f9dd, x) - Math.imul(0x4973f715, y)) >>> 0; return (r ^ (r >>> 16)) >>> 0; };
  const pool = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) pool[i] = hashmix(i === 0 ? seed >>> 0 : 0);
  for (let s = 0; s < 4; s++) for (let d = 0; d < 4; d++) if (s !== d) pool[d] = mix(pool[d], hashmix(pool[s]));
  let hb = 0x8b51f9dd; const out = [];
  for (let i = 0; i < 8; i++) {
    let v = (pool[i % 4] ^ hb) >>> 0; hb = Math.imul(hb, 0x58f38ded) >>> 0;
    v = Math.imul(v, hb) >>> 0; out.push((v ^ (v >>> 16)) >>> 0);
  }
  return out;
}

export function make(seed = 7) {
  // PCG64 (XSL-RR) on a 128-bit state held as eight 16-bit limbs, low first
  const MUL = [0xf645, 0x9fcc, 0xdf64, 0x4385, 0x5da4, 0x1fc6, 0xed05, 0x2360];
  const S = new Float64Array(8), INC = new Float64Array(8), ACC = new Float64Array(8);
  const step = () => {
    for (let i = 0; i < 8; i++) ACC[i] = 0;
    for (let i = 0; i < 8; i++) { const si = S[i]; for (let j = 0; i + j < 8; j++) ACC[i + j] += si * MUL[j]; }
    let c = 0;
    for (let i = 0; i < 8; i++) { const v = ACC[i] + INC[i] + c; c = Math.floor(v / 65536); S[i] = v - c * 65536; }
  };
  const w = seedSeq(PYSEED);             // the video's seed; seed is not used so the path is Python's
  const st = [w[2] & 0xffff, w[2] >>> 16, w[3] & 0xffff, w[3] >>> 16, w[0] & 0xffff, w[0] >>> 16, w[1] & 0xffff, w[1] >>> 16];
  const sq = [w[6] & 0xffff, w[6] >>> 16, w[7] & 0xffff, w[7] >>> 16, w[4] & 0xffff, w[4] >>> 16, w[5] & 0xffff, w[5] >>> 16];
  let cr = 1;                              // inc = (initseq << 1) | 1
  for (let i = 0; i < 8; i++) { const v = sq[i] * 2 + cr; INC[i] = v & 0xffff; cr = v >>> 16; }
  step();
  { let c = 0; for (let i = 0; i < 8; i++) { const v = S[i] + st[i] + c; c = v >= 65536 ? 1 : 0; S[i] = v - c * 65536; } }
  step();
  let HI = 0, LO = 0;
  const next64 = () => {
    step();
    let h = ((((S[7] << 16) | S[6]) ^ ((S[3] << 16) | S[2])) >>> 0), l = ((((S[5] << 16) | S[4]) ^ ((S[1] << 16) | S[0])) >>> 0);
    let rot = S[7] >>> 10;
    if (rot >= 32) { const t = h; h = l; l = t; rot -= 32; }
    if (rot > 0) { const nl = ((l >>> rot) | (h << (32 - rot))) >>> 0, nh = ((h >>> rot) | (l << (32 - rot))) >>> 0; l = nl; h = nh; }
    HI = h; LO = l;
  };
  const nextDouble = () => { next64(); return (HI * 2097152 + (LO >>> 11)) / 9007199254740992; };

  // numpy's 256-level ziggurat tables, rebuilt by the Marsaglia-Tsang recursion with 52-bit scaling
  const KI = new Float64Array(256), WI = new Float64Array(256), FI = new Float64Array(256), M52 = 4503599627370496;
  const ZR = 3.6541528853610088, VN = 0.00492867323399;
  { let dn = ZR, tn = dn; const q = VN / Math.exp(-0.5 * dn * dn);
    KI[0] = Math.floor(dn / q * M52); KI[1] = 0; WI[0] = q / M52; WI[255] = dn / M52; FI[0] = 1; FI[255] = Math.exp(-0.5 * dn * dn);
    for (let i = 254; i >= 1; i--) { dn = Math.sqrt(-2 * Math.log(VN / dn + Math.exp(-0.5 * dn * dn)));
      KI[i + 1] = Math.floor(dn / tn * M52); tn = dn; FI[i] = Math.exp(-0.5 * dn * dn); WI[i] = dn / M52; } }
  const gauss = () => {                    // numpy random_standard_normal
    for (;;) {
      next64();
      const idx = LO & 0xff, sign = (LO >>> 8) & 1, rabs = (HI & 0x1fffffff) * 8388608 + (LO >>> 9), b17 = (LO >>> 17) & 1;
      let x = rabs * WI[idx]; if (sign) x = -x;
      if (rabs < KI[idx]) return x;
      if (idx === 0) {
        for (;;) {
          const xx = -(1 / ZR) * Math.log1p(-nextDouble()), yy = -Math.log1p(-nextDouble());
          if (yy + yy > xx * xx) return b17 ? -(ZR + xx) : ZR + xx;
        }
      } else if ((FI[idx - 1] - FI[idx]) * nextDouble() + FI[idx] < Math.exp(-0.5 * x * x)) return x;
    }
  };

  const M = new Float64Array(D);           // the day's move m; it does not depend on any knob
  let lv = 0;
  for (let t = 0; t < D; t++) {
    lv = 0.995 * lv + 0.03 * gauss();
    M[t] = 0.01 * Math.exp(lv) * gauss();
  }
  const R0 = new Float64Array(D), R1 = new Float64Array(D);
  const V0 = new Float64Array(NY), V1 = new Float64Array(NY);

  function std(R, i0) {                    // population std of one 252-day year, two-pass like numpy
    let s = 0; for (let i = i0; i < i0 + Y; i++) s += R[i];
    const mu = s / Y; let q = 0;
    for (let i = i0; i < i0 + Y; i++) { const d = R[i] - mu; q += d * d; }
    return Math.sqrt(q / Y);
  }

  function run(k) {
    const slow = k.slow, push = k.push;
    let fc = T * T, own = T * T;
    for (let t = 0; t < D; t++) {
      const m = M[t];
      const w = Math.min(T / Math.sqrt(fc), 1.5);
      const fw = Math.min(w * Math.pow(T / Math.sqrt(own), push), 1.5);
      const r1 = fw * m;
      R0[t] = w * m; R1[t] = r1;
      fc += (252 * m * m - fc) / slow;
      own += (252 * r1 * r1 - own) / 42;
    }
    let e0 = 0, e1 = 0;
    for (let y = 0; y < NY; y++) {
      V0[y] = std(R0, y * Y) * Math.sqrt(252); V1[y] = std(R1, y * Y) * Math.sqrt(252);
      e0 += Math.abs(V0[y] - T); e1 += Math.abs(V1[y] - T);
    }
    const fcast = e0 / NY * 100, fback = e1 / NY * 100;   // not rounded
    const idx = [], v60 = [];
    let mx = -Infinity, am = 0;
    for (let y = 0; y < 60; y++) {
      idx.push(y + 1); v60.push(V0[y] * 100);
      if (V0[y] > mx) { mx = V0[y]; am = y; }
    }
    return {
      out: { fcast, fback },
      data: { 'list(range(1, len(vol[0][:60]) + 1))': idx, 'vol[0][:60] * 100': v60, 'T * 100': T * 100,
        'int(vol[0][:60].argmax()) + 1': am + 1, 'float(vol[0][:60].max() * 100)': mx * 100 },
    };
  }
  return { run };
}
