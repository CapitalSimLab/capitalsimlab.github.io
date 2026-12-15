// Beta Drifts Toward 1: the page around beta.js, the twin of the short's beta_drift.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./beta.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "beta",
  "knobs": [
    {
      "name": "luck",
      "min": 0.02,
      "max": 0.15,
      "step": 0.005,
      "log": false,
      "reverse": false,
      "dec": 3,
      "keep": 2,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 1,
        "suf": "% a month"
      }
    },
    {
      "name": "spread",
      "min": 0.1,
      "max": 0.6,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": true,
      "color": "sand",
      "show": {
        "pre": "±",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": ""
      }
    },
    {
      "name": "calm",
      "min": 0.0,
      "max": 0.3,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "amber",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 0,
        "suf": "% closer"
      }
    }
  ],
  "kpis": [
    {
      "value": "2 - forecast",
      "unit": "",
      "dec": 1
    },
    {
      "value": "crossing",
      "unit": "",
      "dec": 1
    },
    {
      "value": "forecast",
      "unit": "",
      "dec": 1
    }
  ],
  "out": {
    "crossing": 1,
    "forecast": 1
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(9)",
    "seen, true_beta = [], rng.normal(1, {spread}, 2000)",
    "for window in range(2):",
    "    market = rng.normal(0.008, 0.045, 84)",
    "    luck = rng.normal(0, {luck}, (2000, 84))  # own news",
    "    stock = true_beta[:, None] * market + luck",
    "    m = market - market.mean()",
    "    seen.append(stock @ m / (m @ m))  # swing it showed",
    "    true_beta += {calm} * (1 - true_beta)  # firm calms",
    "fit = np.polyfit(*seen, 1)  # share that stays",
    "crossing = round(np.polyval(fit, 1), 1)",
    "forecast = round(np.polyval(fit, 2), 1)  # next for a 2",
    "print(crossing, forecast)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "hist",
      "data": "seen[0]",
      "bins": 40,
      "lo": -0.5,
      "hi": 2.5,
      "ticks": [
        0,
        1,
        2
      ],
      "edge": null,
      "side": 0,
      "thin": 2,
      "flag": false,
      "lensSay": "tail ×{x}"
    }
  ],
  "predict": {
    "knob": "luck",
    "to": 0.14,
    "kpi": 2,
    "flat": 0.05,
    "label": "own news swings",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “own news swings” toward 14.0% a month",
    "why": "More own news means more lucky timing inside a 2, and luck does not repeat.",
    "reads": "A 2 drops by {0} and drifts toward {1}; its next beta is {2}.",
    "went": "the next beta for a 2 went {a2} → {b2}"
  }
});
