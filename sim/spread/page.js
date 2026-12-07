// Glosten-Milgrom Spread: the page around spread.js, the twin of the short's zero_cost_spread.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./spread.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "spread",
  "knobs": [
    {
      "name": "informed",
      "min": 0.02,
      "max": 0.6,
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
        "suf": "%"
      }
    },
    {
      "name": "odds",
      "min": 0.05,
      "max": 0.95,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 2,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 0,
        "suf": "%"
      }
    }
  ],
  "kpis": [
    {
      "value": "100 * ask",
      "unit": "",
      "dec": 0
    },
    {
      "value": "100 * bid",
      "unit": "",
      "dec": 0
    },
    {
      "value": "100 * (ask - bid)",
      "unit": "",
      "dec": 1
    }
  ],
  "out": {
    "ask": 1,
    "bid": 1,
    "spread": 1,
    "gap": 3
  },
  "code": [
    "import numpy as np",
    "rng, n = np.random.default_rng(7), 5_000_000",
    "def trade(odds):",
    "    value = rng.random(n) < odds  # good news pays $1",
    "    knows = rng.random(n) < {informed}  # have read the news",
    "    guess = rng.random(n) < 0.50  # others are random",
    "    buy = np.where(knows, value, guess)  # who buys",
    "    return value[buy], value[~buy]",
    "bought, sold = trade({odds})  # split buys from sells",
    "ask, bid = bought.mean(), sold.mean()  # average worth",
    "spread = round(ask - bid, 2)  # gap that breaks even",
    "buys, sells = trade(0.90)  # good news is likely",
    "gap = round(buys.mean() - sells.mean(), 3)  # 90% odds",
    "print(round(ask, 2), round(bid, 2), spread, gap)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 20,
        "hi": 10000,
        "ticks": [
          2500,
          5000,
          7500,
          10000
        ]
      },
      "y": {
        "lo": 0,
        "hi": 1,
        "ticks": [
          0,
          0.2,
          0.4,
          0.6,
          0.8,
          1
        ],
        "unit": "$"
      },
      "series": [
        {
          "x": "[20 + (10000 - 20) * i / (len(bought[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)) - 1) for i in range(len(bought[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)))]",
          "y": "bought[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)",
          "role": "blue",
          "label": "dealer sells",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "[20 + (10000 - 20) * i / (len(sold[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)) - 1) for i in range(len(sold[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)))]",
          "y": "sold[:10000].cumsum()[19::20] / np.arange(20, 10001, 20)",
          "role": "cream",
          "label": "dealer buys",
          "tag": "p0-s1",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": "ask",
          "label": "",
          "color": "blue",
          "tag": "p0-m0"
        },
        {
          "y": "bid",
          "label": "",
          "color": "cream",
          "tag": "p0-m1"
        }
      ],
      "dots": [],
      "gaps": [
        {
          "x": 5000,
          "from": "bid",
          "to": "ask",
          "label": "spread",
          "color": "amber",
          "across": true,
          "tag": "p0-g0"
        }
      ]
    }
  ],
  "predict": {
    "knob": "odds",
    "to": 0.9,
    "kpi": 2,
    "flat": 1.0,
    "label": "chance of good news",
    "said": {
      "up": "it grows",
      "flat": "nothing",
      "down": "it shrinks"
    },
    "nudge": "drag “chance of good news” toward 90%",
    "why": "The dealer is already surer of the value, so a buy or a sell order changes the average less.",
    "reads": "The ask is now {0} cents, the bid {1} cents, and the spread {2} cents.",
    "went": "the spread went {a2} → {b2} cents, with the ask {a0} → {b0} and the bid {a1} → {b1}"
  }
});
