// Stocks' Hidden Better Prices: the page around oddlot.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./oddlot.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "oddlot",
  "knobs": [
    {
      "name": "lot",
      "min": 70.0,
      "max": 150.0,
      "step": 10.0,
      "log": false,
      "reverse": false,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "amber",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 0,
        "suf": "+ shares"
      }
    }
  ],
  "kpis": [
    {
      "value": "avg_cents",
      "unit": "¢",
      "dec": 1
    },
    {
      "value": "avg_cents * 10 / 100",
      "unit": "$",
      "dec": 2
    },
    {
      "value": "in_ten",
      "unit": "",
      "dec": 0
    }
  ],
  "out": {
    "in_ten": 0,
    "avg_cents": 1,
    "saving": 1
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(7)",
    "shape = (5000, 30)",
    "sizes = rng.integers(1, 300, shape)",
    "asks = 300000 + rng.integers(1, 201, shape)",
    "big = np.where(sizes >= {lot}, asks, np.inf)",
    "official = big.min(axis=1)  # only big orders count",
    "best_any = asks.min(axis=1)  # cheapest of any size",
    "gap = official - best_any",
    "beats = gap > 0  # a small order is cheaper",
    "in_ten = round(beats.mean() * 10)  # moments in 10",
    "avg_cents = round(gap[beats].mean(), 1)",
    "saving = round(10 * 0.30, 2)  # 30 cents on 10 shares",
    "print(in_ten, avg_cents, saving)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "hist",
      "data": "gap",
      "bins": 30,
      "lo": -0.5,
      "hi": "float(gap.max()) + 0.5",
      "ticks": null,
      "edge": 0.5,
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "official price · tail ×{x}"
    }
  ],
  "predict": {
    "knob": "lot",
    "to": 150.0,
    "kpi": 2,
    "flat": 0.5,
    "label": "official counts",
    "said": {
      "up": "more often",
      "flat": "no change",
      "down": "less often"
    },
    "nudge": "drag “official counts” toward 150+ shares",
    "why": "More sellers fall under the line, so the cheapest seller is more often one the official price skips.",
    "reads": "A small order is now cheaper {2} times in 10, by {0} cents on average.",
    "went": "cheaper in 10 went {a2} → {b2} and the average gap {a0} → {b0}"
  }
});
