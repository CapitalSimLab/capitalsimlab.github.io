// HAR vs Trees: the page around refit.js, the twin of the short's har_refit.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./refit.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "refit",
  "knobs": [
    {
      "name": "memory",
      "min": 0.1,
      "max": 0.55,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": true,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 200.0,
        "add": 0.0,
        "dec": 0,
        "suf": "%"
      }
    },
    {
      "name": "days",
      "min": 60.0,
      "max": 1000.0,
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
        "suf": " days"
      }
    }
  ],
  "kpis": [
    {
      "value": "once",
      "unit": "",
      "dec": 2
    },
    {
      "value": "roll",
      "unit": "",
      "dec": 2
    },
    {
      "value": "once - roll",
      "unit": "",
      "dec": 2
    }
  ],
  "out": {
    "once": 2,
    "roll": 2
  },
  "code": [
    "import numpy as np, numpy.random as r",
    "L, X = (1, 5, 22), np.ones((1490, 400, 4))",
    "v = r.default_rng(7).gamma(2, {memory}, X.shape[:2])",
    "for t in range(22, len(v)):",
    "  X[t].T[1:] = [v[t-k:t].mean(0) for k in L]  # 3 means",
    "  v[t] *= X[t] @ (.1, t/3.3e3, .3, .1)  # memory drifts",
    "G = (X.mT @ np.dstack([X, v])).cumsum(0)",
    "b = np.array([[1029] * 460, range(1029,1489)])",
    "W = G[b] - G[b - {days}]  # the 630 days each fit sees",
    "B = np.linalg.solve(W[..., :4], W[..., 4:])",
    "z = v[1030:] / (X[1030:] @ B)[..., 0]",
    "ql = (z - np.log(z) - 1).mean(2)  # 0 if perfect",
    "once, roll = ql.mean(1).round(2)",
    "print(once, roll)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 1,
        "hi": 460,
        "ticks": [
          1,
          100,
          200,
          300,
          400
        ]
      },
      "y": {
        "lo": 0.26,
        "hi": 0.29,
        "ticks": [
          0.26,
          0.27,
          0.28,
          0.29
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "list(range(1, len(ql[0]) + 1))",
          "y": "np.cumsum(ql[0]) / np.arange(1, len(ql[0]) + 1)",
          "role": "ember",
          "label": "fit once",
          "tag": "p0-s0",
          "colors": [
            "ember",
            "ember"
          ]
        },
        {
          "x": "list(range(1, len(ql[1]) + 1))",
          "y": "np.cumsum(ql[1]) / np.arange(1, len(ql[1]) + 1)",
          "role": "cream",
          "label": "re-fit daily",
          "tag": "p0-s1",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [],
      "dots": []
    }
  ],
  "predict": {
    "knob": "memory",
    "to": 0.2,
    "kpi": 2,
    "flat": 0.005,
    "label": "memory strength",
    "said": {
      "up": "it grows",
      "flat": "nothing",
      "down": "it shrinks"
    },
    "nudge": "drag “memory strength” toward 40%",
    "why": "Weaker memory has less room to drift, so the frozen fit hardly goes stale and fresh data adds little.",
    "reads": "Fit once scores {0}, re-fit daily {1}, a gap of {2}. Lower is better.",
    "went": "the gap went {a2} → {b2}, with fit once {a0} → {b0} and re-fit daily {a1} → {b1}"
  }
});
