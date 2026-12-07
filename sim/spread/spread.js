// The JavaScript twin of the short's zero_cost_spread.py, with 800,000 random traders per market instead of
// 5,000,000. Same steps: draw the news, who has read it and the others' coin flip, split buys from sells, average
// what each side was worth. Fixed: the 50% coin flip and the second market's 90% odds. The random draws are made
// once per make(), so a slider moves the picture smoothly instead of reshuffling it.
// The plotted lines are one short random path each, so their shape depends on the very draws. The first 60,000
// traders therefore come from a port of numpy's default_rng(seed), the program's own generator; every other draw
// is mulberry32.
export const VIDEO = { informed: 0.2, odds: 0.5 };
export const NOTE = "800k trades here · 5m in the video";
const N = 800000, ODDS2 = 0.90, FIRST = 10000, STEP = 20, POINTS = FIRST / STEP;
const PY_N = 5000000;                      // n in Python: how far apart its value, knows and guess draws sit
const HEAD = 60000;                        // enough for 10,000 buys and 10,000 sells anywhere on the sliders

// numpy's default_rng(seed): SeedSequence, then PCG64 (XSL-RR). 128-bit numbers are eight 16-bit limbs, lowest first.
function numpyRng(seed) {
  const pool = new Uint32Array(4), w = new Uint32Array(8);
  let h = 0x43b0d7e5;
  const hash = (v) => { v ^= h; h = Math.imul(h, 0x931e8875); v = Math.imul(v, h); return v ^ v >>> 16; };
  for (let i = 0; i < 4; i++) pool[i] = hash(i === 0 ? seed >>> 0 : 0);
  for (let s = 0; s < 4; s++) for (let d = 0; d < 4; d++) if (s !== d) {
    const m = Math.imul(0xca01f9dd, pool[d]) - Math.imul(0x4973f715, hash(pool[s])) | 0;
    pool[d] = m ^ m >>> 16;
  }
  let g = 0x8b51f9dd;
  for (let i = 0; i < 8; i++) {
    let v = pool[i & 3] ^ g;
    g = Math.imul(g, 0x58f38ded); v = Math.imul(v, g); w[i] = v ^ v >>> 16;
  }

  const tmp = new Uint16Array(8);
  const mulAdd = (x, m, c, out) => {       // out = x * m + c, modulo 2^128
    let carry = 0;
    for (let i = 0; i < 8; i++) {
      let t = carry + c[i];
      for (let j = 0; j <= i; j++) t += x[j] * m[i - j];
      const low = t % 65536;
      tmp[i] = low; carry = (t - low) / 65536;
    }
    out.set(tmp);
  };
  const limbs = (a, b, c, d) => Uint16Array.of(a & 65535, a >>> 16, b & 65535, b >>> 16,
    c & 65535, c >>> 16, d & 65535, d >>> 16);
  const MULT = Uint16Array.of(0xf645, 0x9fcc, 0xdf64, 0x4385, 0x5da4, 0x1fc6, 0xed05, 0x2360);
  const ONE = Uint16Array.of(1, 0, 0, 0, 0, 0, 0, 0), TWO = Uint16Array.of(2, 0, 0, 0, 0, 0, 0, 0);
  const start = limbs(w[2], w[3], w[0], w[1]), inc = limbs(w[6], w[7], w[4], w[5]);
  mulAdd(inc, TWO, ONE, inc);
  mulAdd(start, ONE, inc, start);
  mulAdd(start, MULT, inc, start);

  return function from(skip) {             // a reader that starts after `skip` draws
    const s = start.slice(), m = MULT.slice(), c = inc.slice();
    for (let left = skip; left > 0; left >>>= 1) {   // jump ahead by repeated squaring
      if (left & 1) mulAdd(s, m, c, s);
      mulAdd(c, m, c, c);
      mulAdd(m, m, new Uint16Array(8), m);
    }
    return () => {
      mulAdd(s, MULT, inc, s);
      let lo = (s[0] ^ s[4]) | (s[1] ^ s[5]) << 16, hi = (s[2] ^ s[6]) | (s[3] ^ s[7]) << 16;
      const rot = s[7] >>> 10, b = rot & 31;
      if (rot & 32) { const t = lo; lo = hi; hi = t; }
      if (b) {
        const l = lo >>> b | hi << 32 - b, u = hi >>> b | lo << 32 - b;
        lo = l; hi = u;
      }
      return ((hi >>> 0) * 2097152 + (lo >>> 11)) / 9007199254740992;   // top 53 bits, as rng.random()
    };
  };
}

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // First market: three independent draws per trader, as in Python. The coin flip has no knob, so keep only its result.
  const V = new Float32Array(N), K = new Float32Array(N), G = new Uint8Array(N);
  const from = numpyRng(seed), value = from(0), knowing = from(PY_N), guess = from(2 * PY_N);
  for (let i = 0; i < HEAD; i++) { V[i] = value(); K[i] = knowing(); G[i] = guess() < 0.50 ? 1 : 0; }
  for (let i = HEAD; i < N; i++) { V[i] = r(); K[i] = r(); G[i] = r() < 0.50 ? 1 : 0; }

  // Second market (90% odds): no coin flip is drawn. run() counts every trader once with each side of the coin,
  // which has the same average and much less noise; the gap is printed to three decimals and needs that.
  const V2 = new Uint8Array(N), K2 = new Float32Array(N);
  let good2 = 0;
  for (let i = 0; i < N; i++) { V2[i] = r() < ODDS2 ? 1 : 0; K2[i] = r(); good2 += V2[i]; }

  const buyX = new Float32Array(POINTS), sellX = new Float32Array(POINTS);
  for (let i = 0; i < POINTS; i++) buyX[i] = sellX[i] = STEP + (FIRST - STEP) * i / (POINTS - 1);
  const buyY = new Float32Array(POINTS), sellY = new Float32Array(POINTS);   // running averages, reused

  function run(k) {
    const informed = k.informed, odds = k.odds;

    // trade(odds): only counts are needed, since every value is 0 or 1
    let good = 0, nBuy = 0, goodBuy = 0;
    for (let i = 0; i < N; i++) {
      const v = V[i] < odds ? 1 : 0, knows = K[i] < informed ? 1 : 0;
      const buy = (knows & v) | ((knows ^ 1) & G[i]);   // np.where(knows, value, guess)
      good += v; nBuy += buy; goodBuy += buy & v;
    }
    const ask = goodBuy / nBuy, bid = (good - goodBuy) / (N - nBuy);
    const spread = ask - bid;              // not rounded

    // running average worth of the first 10,000 buys and the first 10,000 sells, every 20th point
    let nb = 0, sb = 0, ns = 0, ss = 0;
    for (let i = 0; i < N && (nb < FIRST || ns < FIRST); i++) {
      const v = V[i] < odds ? 1 : 0, buy = K[i] < informed ? v : G[i];
      if (buy) {
        if (nb < FIRST) { nb++; sb += v; if (nb % STEP === 0) buyY[nb / STEP - 1] = sb / nb; }
      } else if (ns < FIRST) { ns++; ss += v; if (ns % STEP === 0) sellY[ns / STEP - 1] = ss / ns; }
    }

    // trade(0.90), each trader counted twice: the informed do the same thing both times, the others buy once
    // and sell once
    let know = 0, knowGood = 0;
    for (let i = 0; i < N; i++) {
      const knows = K2[i] < informed ? 1 : 0;
      know += knows; knowGood += knows & V2[i];
    }
    const nBuys = 2 * knowGood + (N - know), goodBuys = 2 * knowGood + (good2 - knowGood);
    const nSells = 2 * N - nBuys, goodSells = 2 * good2 - goodBuys;
    const gap = goodBuys / nBuys - goodSells / nSells;   // not rounded

    return {
      out: { ask, bid, spread, gap },
      data: {
        "[20 + (10000 - 20) * i / (len(bought[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)) - 1) for i in range(len(bought[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)))]": buyX,
        "bought[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)": buyY,
        "[20 + (10000 - 20) * i / (len(sold[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)) - 1) for i in range(len(sold[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)))]": sellX,
        "sold[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)": sellY,
        "ask": ask,
        "bid": bid,
        "(ask + bid) / 2": (ask + bid) / 2,
      },
    };
  }
  return { run };
}
