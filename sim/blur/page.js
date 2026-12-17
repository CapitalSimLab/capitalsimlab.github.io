// Options As Blurred Payouts: the page around blur.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./blur.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "blur",
  "knobs": [
    {
      "name": "sigma",
      "min": 0.05,
      "max": 0.5,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 2,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 0,
        "suf": "% a year"
      }
    },
    {
      "name": "years",
      "min": 0.25,
      "max": 4.0,
      "step": 0.25,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": " years"
      }
    }
  ],
  "kpis": [
    {
      "value": "inside",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "100 - inside",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "price",
      "unit": "$",
      "dec": 1
    }
  ],
  "out": {
    "inside": 0,
    "price": 0
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(7)",
    "spot = strike = 100.0  # buy at $100, zero interest",
    "sigma, years = {sigma}, {years}  # how jumpy the stock is",
    "z = rng.standard_normal(1_000_000)",
    "width = sigma * np.sqrt(years)  # spread of endings",
    "moves = width * z - 0.5 * sigma**2 * years",
    "growth = np.exp(moves)  # where it ends",
    "inside = 100 * np.mean(abs(moves) < width)",
    "pay = np.maximum(spot*growth-strike, 0)  # what it pays",
    "price = pay.mean()  # average payout is price",
    "grid = np.outer(np.arange(70,131,10), growth)",
    "curve = np.maximum(grid-strike, 0).mean(1)  # no corner",
    "print(round(inside), round(price))"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "hist",
      "data": "(spot*growth)[:20000]",
      "bins": 40,
      "lo": 50,
      "hi": 170,
      "ticks": [
        60,
        80,
        100,
        120,
        140,
        160
      ],
      "edge": "strike",
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "$100 · tail ×{x}"
    },
    {
      "id": "p1",
      "type": "line",
      "x": {
        "lo": 70,
        "hi": 130,
        "ticks": [
          70,
          80,
          90,
          100,
          110,
          120,
          130
        ]
      },
      "y": {
        "lo": 0,
        "hi": 32,
        "ticks": [
          0,
          10,
          20,
          30
        ],
        "unit": "$"
      },
      "series": [
        {
          "x": "np.round(grid.mean(1), -1)",
          "y": "np.maximum(np.round(grid.mean(1), -1)-strike, 0)",
          "role": "cream",
          "label": "payout at the end",
          "tag": "p1-s0",
          "colors": [
            "cream",
            "cream"
          ]
        },
        {
          "x": "np.round(grid.mean(1), -1)",
          "y": "curve",
          "role": "cream",
          "label": "price today",
          "tag": "p1-s1",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [],
      "dots": [
        {
          "x": 90,
          "y": "curve[2]",
          "label": "price today",
          "color": "cream",
          "tag": "p1-d0"
        }
      ],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "sigma",
    "to": 0.4,
    "kpi": 2,
    "flat": 0.3,
    "label": "how jumpy",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “how jumpy” toward 40% a year",
    "why": "Wider endings reach higher payouts, while the losses below $100 stay at zero, so the average payout grows.",
    "reads": "The price today is now {2}, with {0} of endings near the middle.",
    "went": "the price went {a2} → {b2}"
  }
});
