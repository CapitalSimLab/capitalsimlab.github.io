// Tiny errors multiply: the page around chaos.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./chaos.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "chaos",
  "knobs": [
    {
      "name": "digits",
      "min": 0.0,
      "max": 12.0,
      "step": 1.0,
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
        "suf": " zeros"
      }
    },
    {
      "name": "gap",
      "min": 0.0001,
      "max": 0.01,
      "step": 0.0001,
      "log": true,
      "reverse": false,
      "dec": 4,
      "keep": 3,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 4,
        "suf": "°"
      }
    }
  ],
  "kpis": [
    {
      "value": "t_first",
      "unit": "s",
      "dec": 1
    },
    {
      "value": "t_closer",
      "unit": "s",
      "dec": 1
    },
    {
      "value": "bought",
      "unit": "s",
      "dec": 1
    }
  ],
  "out": {
    "t_first": 5,
    "t_closer": 4,
    "bought": 5
  },
  "code": [
    "import numpy as np",
    "gap = {gap}",
    "digits = {digits}",
    "lam = 1.535",
    "start = np.random.default_rng(1).uniform(0, gap, 1000)",
    "g1 = start.max() - start.min()",
    "g2 = g1 / 10**digits",
    "t = np.linspace(0, 25, 251)",
    "far1 = 180 / (1 + (180/g1 - 1) * np.exp(-lam * t))",
    "far2 = 180 / (1 + (180/g2 - 1) * np.exp(-lam * t))",
    "t_first = np.log(180/g1 - 1) / lam",
    "t_closer = np.log(180/g2 - 1) / lam",
    "bought = t_closer - t_first",
    "zeros = np.arange(13)",
    "secs = zeros * np.log(10) / lam",
    "print(t_first, t_closer, bought)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 25,
        "ticks": [
          0,
          5,
          10,
          15,
          20,
          25
        ]
      },
      "y": {
        "lo": 0,
        "hi": 200,
        "ticks": [
          0,
          45,
          90,
          135,
          180
        ],
        "unit": "°"
      },
      "series": [
        {
          "x": "t",
          "y": "far1",
          "role": "ember",
          "label": "first start",
          "tag": "p0-s0",
          "colors": [
            "ember",
            "ember"
          ]
        },
        {
          "x": "t",
          "y": "far2",
          "role": "amber",
          "label": "closer start",
          "tag": "p0-s1",
          "colors": [
            "amber",
            "amber"
          ]
        }
      ],
      "marks": [
        {
          "y": 90,
          "label": "prediction lost",
          "color": "bronze",
          "tag": "p0-m0"
        }
      ],
      "dots": [
        {
          "x": "t_first",
          "y": 90,
          "label": "lost",
          "color": "ember",
          "tag": "p0-d0"
        },
        {
          "x": "t_closer",
          "y": 90,
          "label": "lost later",
          "color": "amber",
          "tag": "p0-d1"
        }
      ],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 12,
        "ticks": [
          0,
          3,
          6,
          9,
          12
        ]
      },
      "y": {
        "lo": 0,
        "hi": 20,
        "ticks": [
          0,
          5,
          10,
          15,
          20
        ],
        "unit": "s"
      },
      "series": [
        {
          "x": "zeros",
          "y": "secs",
          "role": "blue",
          "colors": [
            "blue",
            "amber",
            "amber",
            "blue"
          ]
        }
      ],
      "marks": [],
      "dots": [
        {
          "x": "digits",
          "y": "bought",
          "label": "your start",
          "color": "amber",
          "tag": "p1-d0"
        }
      ],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "digits",
    "to": 12.0,
    "kpi": 2,
    "flat": 0.3,
    "label": "start closer by",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “start closer by” toward 12 zeros",
    "why": "The gap grows by the same factor every second, so each extra zero only adds the same short stretch of time.",
    "reads": "The closer start is now lost after {1}, buying {2}.",
    "went": "time bought went {a2} → {b2}"
  }
});
