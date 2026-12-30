// The JavaScript twin of the short's model.py. Same steps: the hedge (shares short) by price with some days left,
// the same curve with a month left, and the hedge at an unmoved price as the month runs out. Nothing is random.
// Fixed: 10,000 shares, a 21-day month, 252 trading days a year, and the price and time grids.
export const VIDEO = { days: 1, gap: 2, vol: 20 };
export const NOTE = "the same arithmetic as the video";
const MONTH = 21, NP = 281, NT = 211;

function h(p, t, gap, vol) {               // shares short: SPY p% off, t days left
  const s = vol / 100 * Math.sqrt(Math.max(t, 0.001) / 252);
  const d = Math.log((1 + p / 100) / (1 - gap / 100)) / s + s / 2;
  const k = 1 / (1 + 0.33267 * Math.abs(d));   // normal tail, Abramowitz-Stegun 26.2.16
  const q = Math.exp(-d * d / 2) * k * (0.1740121 - k * (0.0479399 - k * 0.3739278));
  return 10000 * (d > 0 ? q : 1 - q);
}

export function make(seed = 7) {           // seed is unused: the program draws nothing
  const price = new Float32Array(NP), gone = new Float32Array(NT);
  const hill = new Float32Array(NP), old = new Float32Array(NP), path = new Float32Array(NT);
  const priceAt = i => -8 + 14 * i / (NP - 1), goneAt = i => MONTH * i / (NT - 1);   // the two linspaces, in full precision
  for (let i = 0; i < NP; i++) price[i] = priceAt(i);
  for (let i = 0; i < NT; i++) gone[i] = goneAt(i);

  function run(k) {
    const { days, gap, vol } = k;
    for (let i = 0; i < NP; i++) {
      const p = priceAt(i);
      hill[i] = h(p, days, gap, vol);
      old[i] = h(p, MONTH, gap, vol);
    }
    for (let i = 0; i < NT; i++) path[i] = h(0, MONTH - goneAt(i), gap, vol);
    // the model itself works in lots of 100 shares: both are rounded before the subtraction, so the step stays here
    const month_out = 100 * Math.round(h(0, MONTH, gap, vol) / 100), now = 100 * Math.round(h(0, days, gap, vol) / 100);
    const buy_back = month_out - now;
    return {
      out: { month_out, now, buy_back },
      data: { "price": price, "old": old, "hill": hill, "month_out": month_out, "now": now, "-gap": -gap,
        "gone": gone, "path": path, "21-days": MONTH - days },
    };
  }
  return { run };
}
