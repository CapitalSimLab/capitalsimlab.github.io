// The JavaScript twin of the short's model.py. Same steps: sum the waves of the
// 30 zeta zeros, subtract the giant's own wave, count the false alarms, then ask how often noise climbs as high as
// what is left after the bet.
// Fixed: the zeros, the grid of u, the wave sum and its peak, and the noise draws.
// TWO sets of draws. noise_as_high uses the video's own: its share comes from one small set of draws, default_rng(24), and sits about
// 0.2 of a point under the long-run value (1.2 against 1.39). Fresh draws, however many, settle on 1.39, so this
// module rebuilds numpy's generator and gets those same 4,000 numbers; that share ignores make's seed and
// carries the video's own sampling error. The noise samples returned for the histogram are 200,000 fresh seeded
// draws of the same distribution, so the part of the histogram past still_climbs is near 1.39, not 1.2.
export const VIDEO = { giant: 3, bet: 1.86 };
export const NOTE = "200k drawn here · share from the 4k in the video";
const N = 4000, H = 200000, M = 4000, NUMPY_SEED = 24;   // video's draws, histogram draws, grid points
const ZEROS = [1413, 2102, 2501, 3042, 3294, 3759, 4092, 4333, 4801, 4977, 5297,
  5645, 5935, 6083, 6511, 6708, 6955, 7207, 7570, 7714, 7934, 8291,
  8474, 8743, 8881, 9249, 9465, 9587, 9883, 10132];

// numpy's SeedSequence(seed).generate_state: eight 32-bit words
function seedWords(seed) {
  const pool = new Uint32Array(4), words = new Uint32Array(8);
  let h = 0x43b0d7e5;
  const hash = (v) => { v ^= h; h = Math.imul(h, 0x931e8875); v = Math.imul(v, h); return v ^ v >>> 16; };
  for (let i = 0; i < 4; i++) pool[i] = hash(i === 0 ? seed : 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) {
    const v = Math.imul(0xca01f9dd, pool[j]) - Math.imul(0x4973f715, hash(pool[i])) | 0;
    pool[j] = v ^ v >>> 16;
  }
  h = 0x8b51f9dd;
  for (let i = 0; i < 8; i++) {
    let v = pool[i % 4] ^ h;
    h = Math.imul(h, 0x58f38ded); v = Math.imul(v, h);
    words[i] = v ^ v >>> 16;
  }
  return words;
}

// numpy's PCG64. The 128-bit state is eight 16-bit limbs, lowest first; next() leaves 64 random bits in o[0..3]
function pcg64(seed) {
  const MULT = [0xf645, 0x9fcc, 0xdf64, 0x4385, 0x5da4, 0x1fc6, 0xed05, 0x2360];
  const w = seedWords(seed), o = new Uint16Array(4), x = new Uint16Array(4);
  const state = new Uint16Array(8), inc = new Uint16Array(8), start = new Uint16Array(8), t = new Uint16Array(8);
  const order = [2, 3, 0, 1];              // words come as (high 64, low 64), each low half first
  for (let i = 0; i < 4; i++) {
    const a = w[order[i]], b = w[4 + order[i]];
    start[2 * i] = a & 0xffff; start[2 * i + 1] = a >>> 16;
    inc[2 * i] = b & 0xffff; inc[2 * i + 1] = b >>> 16;
  }
  for (let i = 7; i >= 0; i--) inc[i] = inc[i] << 1 | (i > 0 ? inc[i - 1] >>> 15 : 1);   // inc = 2 inc + 1
  const step = () => {                     // state = state * MULT + inc, modulo 2^128
    let c = 0;
    for (let i = 0; i < 8; i++) {
      c += inc[i];
      for (let j = 0; j <= i; j++) c += state[j] * MULT[i - j];
      t[i] = c % 65536; c = Math.floor(c / 65536);
    }
    state.set(t);
  };
  step();
  for (let i = 0, c = 0; i < 8; i++) { c += state[i] + start[i]; state[i] = c & 0xffff; c >>>= 16; }
  step();
  const next = () => {                     // fold the halves together, rotate right by the top six bits
    step();
    for (let i = 0; i < 4; i++) x[i] = state[i] ^ state[i + 4];
    const q = state[7] >>> 14, b = state[7] >>> 10 & 15;
    for (let i = 0; i < 4; i++) o[i] = x[i + q & 3] >>> b | x[i + q + 1 & 3] << 16 - b;
  };
  const uniform = () => { next(); return ((o[0] >>> 11) + o[1] * 2 ** 5 + o[2] * 2 ** 21 + o[3] * 2 ** 37) / 2 ** 53; };
  return { o, next, uniform };
}

// numpy's normal(0, 1): a 256-layer ziggurat, its tables worked out here instead of listed
function numpyNormals(seed, n) {
  const R = 3.6541528853610088, f = (x) => Math.exp(-0.5 * x * x);
  let tail = R;
  for (let i = 200; i > 0; i--) tail = R + i / tail;                  // continued fraction for the area beyond R
  const V = R * f(R) + f(R) / tail;                                  // the area of every layer
  const X = new Float64Array(256), F = new Float64Array(256), K = new Float64Array(256);
  X[255] = R;
  for (let i = 255; i > 1; i--) X[i - 1] = Math.sqrt(-2 * Math.log(V / X[i] + f(X[i])));
  X[0] = V / f(R);
  for (let i = 0; i < 256; i++) F[i] = i === 0 ? 1 : f(X[i]);
  K[0] = R / X[0];                                                   // K[1] stays 0
  for (let i = 2; i < 256; i++) K[i] = X[i - 1] / X[i];
  const { o, next, uniform } = pcg64(seed), out = new Float64Array(n);
  for (let i = 0; i < n;) {
    next();
    const layer = o[0] & 255, sign = o[0] >>> 8 & 1, flip = o[1] >>> 1 & 1;
    const part = ((o[0] >>> 9) + o[1] * 2 ** 7 + o[2] * 2 ** 23 + (o[3] & 0x1fff) * 2 ** 39) / 2 ** 52;
    const x = (sign ? -part : part) * X[layer];
    if (part < K[layer]) out[i++] = x;
    else if (layer === 0) {
      let xx, yy;
      do { xx = -Math.log1p(-uniform()) / R; yy = -Math.log1p(-uniform()); } while (yy + yy <= xx * xx);
      out[i++] = flip ? -(R + xx) : R + xx;
    } else if ((F[layer - 1] - F[layer]) * uniform() + F[layer] < f(x)) out[i++] = x;
  }
  return out;
}

export function make(seed = 7) {
  const D = numpyNormals(NUMPY_SEED, N);   // the video's draws, for the share
  let a = seed >>> 0;                      // mulberry32, for the histogram
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const Z = new Float32Array(H);
  for (let i = 0; i < H; i += 2) {         // Box-Muller
    const m = Math.sqrt(-2 * Math.log(1 - r())), b = 2 * Math.PI * r();
    Z[i] = m * Math.cos(b); Z[i + 1] = m * Math.sin(b);
  }

  // no knob touches u, s or s.max(), so they are worked out here, once
  const u = new Float64Array(M), s = new Float64Array(M), wave = new Float64Array(M), power = new Float64Array(M);
  const lo = Math.log(1.727), hi = Math.log(24), step = (hi - lo) / (M - 1);
  let top = -Infinity;
  for (let i = 0; i < M; i++) u[i] = i === M - 1 ? hi : lo + i * step;
  for (const g of ZEROS) {
    const w = Math.exp(-((g / 11000) ** 2));
    for (let i = 0; i < M; i++) s[i] -= w * Math.cos(g * u[i] / 100);
  }
  for (let i = 0; i < M; i++) {
    if (s[i] > top) top = s[i];
    wave[i] = 0.95 * Math.cos(25.01 * u[i]);                          // the giant's wave, before its size
    power[i] = Math.min(1, Math.max(0, (u[i] - 0.6419) / 0.7606));    // the clipped exponent of giant
  }
  const x10 = new Float32Array(M / 10);    // every tenth point, for the drawn line
  for (let i = 0; i < M / 10; i++) x10[i] = Math.exp(u[10 * i]);

  const pull = new Float64Array(M), pull10 = new Float32Array(M / 10), noise = new Float32Array(H);

  function run(k) {
    let rises = 0, before = 0;
    for (let i = 0; i < M; i++) {
      pull[i] = (s[i] - (Math.pow(k.giant, power[i]) - 1) * wave[i]) / top;
      const sign = Math.sign(pull[i] - 0.6);
      if (i > 0 && sign > before) rises++;                            // np.diff(np.sign(...)) > 0
      before = sign;
    }
    for (let i = 0; i < M / 10; i++) pull10[i] = pull[10 * i];
    const false_alarms = rises - 9;

    const still_climbs = 100 * (1.29146 / Math.pow(1.0332, k.bet) - 1);
    const sd = Math.hypot(0.0886, 0.056 * (1.86 - k.bet));
    let high = 0;
    for (let i = 0; i < N; i++) if (100 * Math.exp(D[i] * sd) - 100 >= still_climbs) high++;
    for (let i = 0; i < H; i++) noise[i] = 100 * Math.exp(Z[i] * sd) - 100;
    const noise_as_high = 100 * high / N;  // not rounded
    return {
      out: { false_alarms, noise_as_high, still_climbs },
      data: { "np.exp(u[::10])": x10, "pull[::10]": pull10, "pull[1276]": pull[1276], "noise": noise,
        "still_climbs": still_climbs },
    };
  }
  return { run };
}
