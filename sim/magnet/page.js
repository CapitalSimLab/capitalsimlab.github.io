// Halts That Pull Crashes: the page around magnet.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./magnet.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "magnet",
  "knobs": [
    {
      "name": "fear",
      "min": 0.4,
      "max": 0.9,
      "step": 0.05,
      "log": false,
      "reverse": true,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": " pts"
      }
    }
  ],
  "kpis": [
    {
      "value": "halt_level",
      "unit": "",
      "dec": 0
    },
    {
      "value": "3700 - halt_level",
      "unit": "pts",
      "dec": 0
    },
    {
      "value": "ratio",
      "unit": "×",
      "dec": 1
    }
  ],
  "out": {
    "halt_level": 1,
    "ratio": 1
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(2016)",
    "prev_close, halt = 3700, 5  # where trading stops",
    "halt_level = prev_close * (100 - halt) / 100",
    "path = np.zeros((5000, 241))",
    "for t in range(240):",
    "    gap = halt - path[:, t]  # how close the halt is",
    "    push = 0.05 / (gap + {fear})  # rush to get out",
    "    step = rng.normal(push, 0.1) * (gap > 0)",
    "    path[:, t+1] = halt - (gap - step).clip(0)",
    "fall, gap = np.diff(path), halt - path[:, :-1]",
    "near = fall[(gap > 0) & (gap < 1)].mean()",
    "ratio = near / fall[gap > 3].mean()  # times faster",
    "print(halt_level, ratio.round(1))"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 240,
        "ticks": [
          0,
          60,
          120,
          180,
          240
        ]
      },
      "y": {
        "lo": -8.0,
        "hi": 1.0,
        "ticks": [
          -7.5,
          -5.0,
          -2.5,
          0.0
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "[0 + (240 - 0) * i / (len([prev_close - prev_close, 0 * halt]) - 1) for i in range(len([prev_close - prev_close, 0 * halt]))]",
          "y": "[prev_close - prev_close, 0 * halt]",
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
          "y": "-halt",
          "label": "pause at 5% fall",
          "color": "ember",
          "tag": "p0-m0"
        },
        {
          "y": -7.0,
          "label": "7%: shut for day",
          "color": "bronze",
          "tag": "p0-m1"
        }
      ],
      "dots": [],
      "gaps": [
        {
          "x": 180,
          "from": "-halt",
          "to": -7.0,
          "label": "15-min pause",
          "color": "bronze",
          "across": true,
          "tag": "p0-g0"
        }
      ]
    }
  ],
  "predict": {
    "knob": "fear",
    "to": 0.8,
    "kpi": 2,
    "flat": 0.2,
    "label": "rush builds within",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “rush builds within” toward 0.80 pts",
    "why": "When fear spreads out, sellers push less sharply at the line itself, so the last stretch stands out less.",
    "reads": "The index now falls {2} faster near the line.",
    "went": "times faster went {a2} → {b2}"
  }
});
