// Volatility Targeting, Corrected: the page around steady.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./steady.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "steady",
  "knobs": [
    {
      "name": "slow",
      "min": 21.0,
      "max": 504.0,
      "step": 21.0,
      "log": false,
      "reverse": false,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 0,
        "suf": " days"
      }
    },
    {
      "name": "push",
      "min": 0.0,
      "max": 12.0,
      "step": 1.0,
      "log": false,
      "reverse": false,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 0,
        "suf": ""
      }
    }
  ],
  "kpis": [
    {
      "value": "fcast",
      "unit": "pts",
      "dec": 1
    },
    {
      "value": "fcast - fback",
      "unit": "pts",
      "dec": 1
    },
    {
      "value": "fback",
      "unit": "pts",
      "dec": 1
    }
  ],
  "out": {
    "fcast": 1,
    "fback": 1
  },
  "code": [
    "import numpy as np",
    "rng, T, lv = np.random.default_rng(6), 0.15, 0",
    "r, fc, own = np.zeros((2, 504000)), T**2, T**2",
    "for t in range(r.shape[1]):",
    "    lv = 0.995 * lv + rng.normal(0, 0.03)",
    "    m = rng.normal(0, 0.01 * np.exp(lv))",
    "    w = min(T / fc**0.5, 1.5)  # hold less when jumpy",
    "    fw = min(w*(T/own**.5)**{push}, 1.5)  # trim when hot",
    "    r[:, t] = w * m, fw * m",
    "    fc += (252 * m * m - fc) / {slow}  # slow to notice",
    "    own += (252 * r[1, t]**2 - own) / 42  # own swings",
    "vol = r.reshape(2,-1,252).std(2)*252**.5  # yearly risk",
    "fcast, fback = (abs(vol-T).mean(1)*100).round(1)",
    "print(fcast, fback)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 1,
        "hi": 60,
        "ticks": [
          1,
          20,
          40,
          60
        ]
      },
      "y": {
        "lo": 5.0,
        "hi": 20.0,
        "ticks": [
          5.0,
          10.0,
          15.0,
          20.0
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "list(range(1, len(vol[0][:60]) + 1))",
          "y": "vol[0][:60] * 100",
          "role": "cream",
          "colors": [
            "cream",
            "amber",
            "amber",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": "T * 100",
          "label": "target 15%",
          "color": "blue",
          "tag": "p0-m0"
        }
      ],
      "dots": [],
      "gaps": [
        {
          "x": "int(vol[0][:60].argmax()) + 1",
          "from": "T * 100",
          "to": "float(vol[0][:60].max() * 100)",
          "label": "running hot",
          "color": "ember",
          "across": false,
          "tag": "p0-g0"
        }
      ]
    }
  ],
  "predict": {
    "knob": "push",
    "to": 0.0,
    "kpi": 2,
    "flat": 0.1,
    "label": "feedback strength",
    "said": {
      "up": "it misses more",
      "flat": "nothing",
      "down": "it misses less"
    },
    "nudge": "drag “feedback strength” down to 0",
    "why": "With no correction by the gap, the fund is back to the forecast alone, and the forecast notices late.",
    "reads": "The forecast alone misses by {0}, the fund with feedback by {2}.",
    "went": "the fund with feedback went {a2} → {b2}, the forecast alone stayed {b0}"
  }
});
