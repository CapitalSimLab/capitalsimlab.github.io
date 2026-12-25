// Every Slope Is Trading: the page around slope.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./slope.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "slope",
  "knobs": [
    {
      "name": "edge",
      "min": -0.01,
      "max": 0.02,
      "step": 0.001,
      "log": false,
      "reverse": false,
      "dec": 3,
      "keep": 3,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 1,
        "suf": "% a step"
      }
    },
    {
      "name": "noise",
      "min": 0.02,
      "max": 0.2,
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
        "suf": "% a month"
      }
    }
  ],
  "kpis": [
    {
      "value": "agree / agree * 240",
      "unit": "",
      "dec": 0
    },
    {
      "value": "ends",
      "unit": "x",
      "dec": 1
    },
    {
      "value": "agree / 240 * 100",
      "unit": "%",
      "dec": 0
    }
  ],
  "out": {
    "agree": 0,
    "ends": 1
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(1)",
    "score = np.linspace(-2, 2, 500)",
    "prem = {edge} + rng.normal(0, 0.02, (240, 1))",
    "noise = rng.normal(0, {noise}, (240, 500))",
    "ret = prem * score + noise",
    "slopes = np.polyfit(score, ret.T, 1)[0]  # pay per step",
    "dev = score - score.mean()",
    "w = dev / (dev @ dev)  # bigger bet further out",
    "profits = ret @ w  # the trade's profit",
    "agree = sum(np.isclose(slopes, profits))  # exact match",
    "ends = round(w[-1] / abs(w).mean(), 1)  # end bet size",
    "print(agree, ends)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 239,
        "ticks": [
          0,
          60,
          120,
          180,
          240
        ]
      },
      "y": {
        "lo": -10.0,
        "hi": 10.0,
        "ticks": [
          -10.0,
          -5.0,
          0.0,
          5.0,
          10.0
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "[0 + (239 - 0) * i / (len(slopes * 100) - 1) for i in range(len(slopes * 100))]",
          "y": "slopes * 100",
          "role": "cream",
          "label": "slope",
          "tag": "p0-s0",
          "colors": [
            "cream",
            "cream"
          ]
        },
        {
          "x": "[0 + (239 - 0) * i / (len(profits * 100) - 1) for i in range(len(profits * 100))]",
          "y": "profits * 100",
          "role": "cream",
          "label": "trade profit",
          "tag": "p0-s1",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": 0,
          "label": "zero",
          "color": "bronze",
          "tag": "p0-m0"
        },
        {
          "y": "profits.mean() * 100",
          "label": "average month",
          "color": "cream",
          "tag": "p0-m1"
        }
      ],
      "dots": [],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "noise",
    "to": 0.16,
    "kpi": 2,
    "flat": 0.5,
    "label": "stock noise",
    "said": {
      "up": "more months",
      "flat": "the same",
      "down": "fewer months"
    },
    "nudge": "drag “stock noise” toward 16% a month",
    "why": "The slope and the trade are the same sum of returns, so noise moves both together.",
    "reads": "The slope matched the trade in {2} of the months.",
    "went": "matching months went {a2} → {b2}, the end bet {a1} → {b1}"
  }
});
