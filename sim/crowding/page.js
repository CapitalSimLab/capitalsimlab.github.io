// Copied Trading Signal Profits: the page around crowding.js, the twin of the short's crowding.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./crowding.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "crowding",
  "knobs": [
    {
      "name": "rate",
      "min": 0.05,
      "max": 1.0,
      "step": 0.05,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": ""
      }
    },
    {
      "name": "half",
      "min": 2.0,
      "max": 15.0,
      "step": 0.5,
      "log": false,
      "reverse": false,
      "dec": 1,
      "keep": 0,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 1,
        "suf": " years"
      }
    }
  ],
  "kpis": [
    {
      "value": "share_y20",
      "unit": "",
      "dec": 2
    },
    {
      "value": "expo_y20",
      "unit": "",
      "dec": 2
    },
    {
      "value": "share_y20 - expo_y20",
      "unit": "",
      "dec": 2
    }
  ],
  "out": {
    "share_y5": 1,
    "share_y20": 1,
    "expo_y20": 2
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(7)",
    "years = np.arange(31)",
    "crowds, rate, pool = 5000, {rate}, 1.0",
    "joins = rng.poisson(rate, (crowds, 31))  # new copiers",
    "joins[:, 0] = 0",
    "crowd = 1 + joins.cumsum(axis=1)  # copiers so far",
    "avg_crowd = crowd.mean(axis=0)",
    "share = pool / avg_crowd  # each copier's slice",
    "expo = pool * 0.5 ** (years / 5)  # halves each {half} years",
    "share_y5 = round(share[5], 1)",
    "share_y20 = round(share[20], 2)",
    "expo_y20 = round(expo[20], 2)",
    "print(share_y5, share_y20, expo_y20)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 30,
        "ticks": [
          0,
          5,
          10,
          20,
          30
        ]
      },
      "y": {
        "lo": 0,
        "hi": 1,
        "ticks": [
          0,
          0.25,
          0.5,
          0.75,
          1
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "years",
          "y": "share",
          "role": "blue",
          "label": "shared",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "years",
          "y": "expo",
          "role": "cream",
          "label": "exponential",
          "tag": "p0-s1",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [],
      "dots": [],
      "gaps": [
        {
          "x": 20,
          "from": "expo[20]",
          "to": "share[20]",
          "label": "gap",
          "color": "amber",
          "across": false,
          "tag": "p0-g0"
        }
      ]
    },
    {
      "id": "p1",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 30,
        "ticks": [
          0,
          5,
          10,
          20,
          30
        ]
      },
      "y": {
        "lo": 0,
        "hi": 1,
        "ticks": [
          0,
          0.25,
          0.5,
          0.75,
          1
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "years",
          "y": "share",
          "role": "blue",
          "label": "shared",
          "tag": "p1-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "years",
          "y": "expo",
          "role": "cream",
          "label": "exponential",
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
          "x": 5,
          "y": "share_y5",
          "label": "0.5",
          "color": "amber",
          "tag": "p1-d0"
        },
        {
          "x": 20,
          "y": "share[20]",
          "label": "0.2",
          "color": "amber",
          "tag": "p1-d1"
        },
        {
          "x": 20,
          "y": "expo[20]",
          "label": "0.06",
          "color": "amber",
          "tag": "p1-d2"
        }
      ],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "rate",
    "to": 0.4,
    "kpi": 2,
    "flat": 0.01,
    "label": "new copiers a year",
    "said": {
      "up": "it grows",
      "flat": "nothing",
      "down": "it shrinks"
    },
    "nudge": "drag “new copiers a year” toward 0.40",
    "why": "A bigger crowd splits the pool into thinner slices, while the exponential curve keeps halving on its own clock.",
    "reads": "At year 20 the shared slice holds {0}, exponential {1}, a gap of {2}.",
    "went": "the gap went {a0} → {b0}"
  }
});
