// Time moves the hedge: the page around charm.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./charm.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "charm",
  "knobs": [
    {
      "name": "days",
      "min": 0.5,
      "max": 21.0,
      "step": 0.5,
      "log": true,
      "reverse": true,
      "dec": 1,
      "keep": 1,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 1,
        "suf": ""
      }
    },
    {
      "name": "gap",
      "min": 0.5,
      "max": 6.0,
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
        "suf": "%"
      }
    },
    {
      "name": "vol",
      "min": 10.0,
      "max": 45.0,
      "step": 1.0,
      "log": false,
      "reverse": false,
      "dec": 1,
      "keep": 1,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 0,
        "suf": "% a year"
      }
    }
  ],
  "kpis": [
    {
      "value": "month_out",
      "unit": "shares",
      "dec": 0
    },
    {
      "value": "now",
      "unit": "shares",
      "dec": 0
    },
    {
      "value": "buy_back",
      "unit": "shares",
      "dec": 0
    }
  ],
  "out": {
    "month_out": 0,
    "now": 0,
    "buy_back": 0
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(1)  # nothing here is random",
    "days = {days}",
    "gap = {gap}",
    "vol = {vol}",
    "def h(p, t):  # shares short: SPY p% off, t days left",
    "    s = vol/100 * np.sqrt(np.maximum(t, .001)/252)",
    "    d = np.log((1 + p/100) / (1 - gap/100)) / s + s/2",
    "    k = 1 / (1 + .33267*np.abs(d))",
    "    q = np.exp(-d*d/2)*k*(.1740121-k*(.0479399-k*.3739278))",
    "    return 10000 * np.where(d > 0, q, 1 - q)",
    "price, gone = np.linspace(-8,6,281), np.linspace(0,21,211)",
    "hill, old, path = h(price,days), h(price,21), h(0,21-gone)",
    "month_out, now = np.round([path[0], h(0, days)], -2)",
    "buy_back = month_out - now",
    "print(month_out, now, buy_back)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": -8,
        "hi": 6,
        "ticks": [
          -8,
          -6,
          -4,
          -2,
          0,
          2,
          4,
          6
        ]
      },
      "y": {
        "lo": 0,
        "hi": 10000,
        "ticks": [
          0,
          2500,
          5000,
          7500,
          10000
        ],
        "unit": "shares"
      },
      "series": [
        {
          "x": "price",
          "y": "old",
          "role": "blue",
          "label": "21 days left",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "price",
          "y": "hill",
          "role": "amber",
          "label": "Hedge now",
          "tag": "p0-s1",
          "colors": [
            "amber",
            "amber"
          ]
        }
      ],
      "marks": [],
      "dots": [
        {
          "x": 0.0,
          "y": "month_out",
          "label": "A month out",
          "color": "blue",
          "tag": "p0-d0"
        },
        {
          "x": 0.0,
          "y": "now",
          "label": "Price held still",
          "color": "amber",
          "tag": "p0-d1"
        },
        {
          "x": "-gap",
          "y": 0.0,
          "label": "Strike",
          "color": "ember",
          "tag": "p0-d2"
        }
      ],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 21,
        "ticks": [
          0,
          7,
          14,
          21
        ]
      },
      "y": {
        "lo": 0,
        "hi": 5000,
        "ticks": [
          0,
          1000,
          2000,
          3000,
          4000,
          5000
        ],
        "unit": "shares"
      },
      "series": [
        {
          "x": "gone",
          "y": "path",
          "role": "amber",
          "colors": [
            "amber",
            "amber",
            "amber",
            "amber"
          ]
        }
      ],
      "marks": [
        {
          "y": "month_out",
          "label": "Never adjusted",
          "color": "ember",
          "tag": "p1-m0"
        }
      ],
      "dots": [
        {
          "x": "21-days",
          "y": "now",
          "label": "Now",
          "color": "cream",
          "tag": "p1-d0"
        }
      ],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "vol",
    "to": 40.0,
    "kpi": 2,
    "flat": 100.0,
    "label": "SPY's volatility",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “SPY's volatility” toward 40% a year",
    "why": "With bigger daily moves, one day is still enough time to fall past the strike, so he keeps more of the hedge.",
    "reads": "A month out he shorts {0}. Now he needs {1}, so he buys back {2}.",
    "went": "the hedge needed now went {a1} → {b1} and the shares to buy back {a2} → {b2}"
  }
});
