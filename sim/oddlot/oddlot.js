// The JavaScript twin of the short's model.py, with 40,000 moments of 30 resting orders instead of 5,000.
// Fixed: order sizes 1..299 shares, asks 300001..300200 cents, 10 shares at 30 cents. The draws are made
// once per make(), so moving the lot slider moves the picture smoothly instead of reshuffling it.
export const VIDEO = { lot: 100 };
export const NOTE = "40k moments here · 5k in the video";
const ROWS = 40000, COLS = 30, BASE = 300000;

export function make(seed = 7) {
  let a = seed >>> 0;                      // mulberry32
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const n = ROWS * COLS, sizes = new Uint16Array(n), asks = new Uint8Array(n);   // asks stored minus BASE
  for (let i = 0; i < n; i++) sizes[i] = 1 + Math.floor(r() * 299);   // integers(1, 300)
  for (let i = 0; i < n; i++) asks[i] = 1 + Math.floor(r() * 200);    // integers(1, 201)
  const gap = new Float32Array(ROWS);

  function run(k) {
    const lot = k.lot;
    let nb = 0, sum = 0;
    for (let i = 0; i < ROWS; i++) {
      let off = Infinity, any = Infinity;
      for (let j = i * COLS, e = j + COLS; j < e; j++) {
        const v = asks[j];
        if (v < any) any = v;
        if (sizes[j] >= lot && v < off) off = v;   // only big orders count
      }
      const g = (off + BASE) - (any + BASE);       // inf when no order is big enough
      gap[i] = g;
      if (g > 0) { nb++; sum += g; }
    }
    const in_ten = nb / ROWS * 10, avg_cents = nb ? sum / nb : NaN, saving = 10 * 0.30;
    return { out: { in_ten, avg_cents, saving }, data: { "gap": gap } };
  }
  return { run };
}
