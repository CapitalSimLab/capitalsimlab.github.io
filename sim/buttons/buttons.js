// The JavaScript twin of model.py. Nothing is sampled more thinly: numpy's default_rng(1) (SeedSequence + PCG64)
// and its integers(0, 1000) (buffered Lemire) are rebuilt exactly, so make() deals the very same random graphs,
// keeps dealing until one has a node that matches the video, and stores that graph's history. The knobs only
// pick which steps of that fixed history are read off, so run() is lookups.
export const VIDEO = { before: 400, after: 600 };
export const NOTE = "the same arithmetic as the video";
const NODES = 1000, PAIRS = 1200, EDGES = 1000;

function numpyRng() {                     // np.random.default_rng(1)
  let hc = 0x43b0d7e5;                    // SeedSequence(1).generate_state(4, uint64)
  const hm = v => { v = (v ^ hc) >>> 0; hc = Math.imul(hc, 0x931e8875) >>> 0; v = Math.imul(v, hc) >>> 0; return (v ^ (v >>> 16)) >>> 0; };
  const mix = (x, y) => { const r = (Math.imul(0xca01f9dd, x) - Math.imul(0x4973f715, y)) >>> 0; return (r ^ (r >>> 16)) >>> 0; };
  const pool = [hm(1), hm(0), hm(0), hm(0)];
  for (let s = 0; s < 4; s++) for (let d = 0; d < 4; d++) if (s !== d) pool[d] = mix(pool[d], hm(pool[s]));
  let hb = 0x8b51f9dd; const w = [];
  for (let i = 0; i < 8; i++) { let d = (pool[i % 4] ^ hb) >>> 0; hb = Math.imul(hb, 0x58f38ded) >>> 0;
    d = Math.imul(d, hb) >>> 0; w.push(BigInt((d ^ (d >>> 16)) >>> 0)); }
  const v = [0, 1, 2, 3].map(j => w[2 * j] | (w[2 * j + 1] << 32n));
  const M = (1n << 128n) - 1n, M64 = (1n << 64n) - 1n;
  const MULT = (2549297995355413924n << 64n) + 4865540595714422341n;
  const inc = (((v[2] << 64n) | v[3]) << 1n | 1n) & M;   // PCG64 srandom
  let st = 0n; st = (st * MULT + inc) & M; st = (st + ((v[0] << 64n) | v[1])) & M; st = (st * MULT + inc) & M;
  let has = false, keep = 0;
  const next32 = () => {                  // PCG64 XSL-RR, 64 bits handed out low half first
    if (has) { has = false; return keep; }
    st = (st * MULT + inc) & M;
    const x = ((st >> 64n) ^ st) & M64, r = st >> 122n;
    const o = ((x >> r) | (x << (64n - r))) & M64;
    has = true; keep = Number(o >> 32n); return Number(o & 0xffffffffn);
  };
  return () => {                          // integers(0, 1000): buffered Lemire with rejection
    let m = next32() * 1000, left = m % 4294967296;
    if (left < 1000) while (left < 296) { m = next32() * 1000; left = m % 4294967296; }
    return Math.floor(m / 4294967296);
  };
}

export function make(seed = 7) {          // seed unused: the program's own seed 1 is reproduced exactly
  const draw = numpyRng();
  const ea = new Int32Array(EDGES), eb = new Int32Array(EDGES), seen = new Uint8Array(NODES * NODES);
  const par = new Int32Array(NODES), sz = new Int32Array(NODES);
  const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const s400 = new Int32Array(NODES), s570 = new Int32Array(NODES), s578 = new Int32Array(NODES);
  let dealt = 0, red = -1, ne = 0;
  while (dealt < 3 || red < 0) {
    const raw = new Int32Array(2 * PAIRS);
    for (let i = 0; i < 2 * PAIRS; i++) raw[i] = draw();
    dealt++; seen.fill(0); ne = 0;
    for (let r = 0; r < PAIRS && ne < EDGES; r++) {   // sort rows, drop loops, keep first copy of each pair
      const a = Math.min(raw[2 * r], raw[2 * r + 1]), b = Math.max(raw[2 * r], raw[2 * r + 1]);
      if (a >= b || seen[a * NODES + b]) continue;
      seen[a * NODES + b] = 1; ea[ne] = a; eb[ne] = b; ne++;
    }
    for (let i = 0; i < NODES; i++) { par[i] = i; sz[i] = 1; }
    red = -1;
    for (let t = 1; t <= ne; t++) {       // union-find gives the same component sizes as the relabelling
      const x = find(ea[t - 1]), y = find(eb[t - 1]);
      if (x !== y) { par[y] = x; sz[x] += sz[y]; }
      if (t === 400) for (let i = 0; i < NODES; i++) s400[i] = sz[find(i)];
      if (t === 570) for (let i = 0; i < NODES; i++) s570[i] = sz[find(i)];
      if (t === 578) for (let i = 0; i < NODES; i++) s578[i] = sz[find(i)];
      if (t === 600) { for (let i = 0; i < NODES; i++) {
        const s = sz[find(i)];
        if (s400[i] === 5 && s570[i] < 50 && s578[i] > 250 && Math.abs(s - 316) < 11) { red = i; break; }
      } break; }
    }
  }
  const T = new Int16Array((ne + 1) * NODES), top = new Int32Array(ne + 1), came = new Int32Array(ne + 1);
  for (let i = 0; i < NODES; i++) { par[i] = i; sz[i] = 1; }
  for (let t = 1; t <= ne; t++) {
    const x = find(ea[t - 1]), y = find(eb[t - 1]);
    if (x !== y) { par[y] = x; sz[x] += sz[y]; }
    let mx = 0;
    for (let i = 0; i < NODES; i++) { const s = sz[find(i)] - 1; T[t * NODES + i] = s; if (s > mx) mx = s; }
    top[t] = mx;
  }
  for (let t = 0; t <= ne; t++) came[t] = T[t * NODES + red];
  const n4 = Math.floor(ne / 4) + 1, x4 = new Int32Array(n4), top4 = new Int32Array(n4), came4 = new Int32Array(n4);
  for (let j = 0; j < n4; j++) { x4[j] = 4 * j; top4[j] = top[4 * j]; came4[j] = came[4 * j]; }
  const REP = 20, row = new Int32Array(REP * NODES);   // T[after] is 1000 nodes; laid out 20 times over so the
  // page's histogram gets 20,000 entries with exactly the same proportions

  function run(k) {
    const before = k.before, after = k.after;
    const few = came[before], many = came[after];
    let drag = -Infinity;
    for (let t = 1; t <= after; t++) { const d = came[t] - came[t - 1]; if (d > drag) drag = d; }
    for (let i = 0; i < NODES; i++) for (let r = 0; r < REP; r++) row[r * NODES + i] = T[after * NODES + i];
    return {
      out: { few, drag, many },
      data: { "x[::4]": x4, "top[::4]": top4, "came[::4]": came4, "before": before, "few": few,
        "after": after, "many": many, "T[after]": row },
    };
  }
  return { run };
}
