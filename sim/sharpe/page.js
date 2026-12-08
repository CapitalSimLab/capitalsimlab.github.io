// Sharpe Ratio Test: the page around sharpe.js, the twin of the short's sharpe_test.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./sharpe.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "sharpe",
  "knobs": [
    {
      "name": "count",
      "min": 9.0,
      "max": 499.0,
      "step": 10.0,
      "log": false,
      "reverse": false,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 1.0,
        "dec": 0,
        "suf": " assets"
      }
    },
    {
      "name": "shared_size",
      "min": 0.0,
      "max": 20.0,
      "step": 1.0,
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
        "suf": "%"
      }
    }
  ],
  "kpis": [
    {
      "value": "rate_50",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "rate_500",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "rate_500 - rate_50",
      "unit": "pts",
      "dec": 0
    }
  ],
  "out": {
    "rate_50": 1,
    "rate_500": 1
  },
  "code": [
    "import numpy as np",
    "draw = np.random.default_rng(27).normal",
    "shared_sd = {shared_size}  # shared error's size, our choice",
    "assets, pick = np.arange(1, 501), [{count}, 499]",
    "own_sd = 100 / np.sqrt(assets)  # own noise still left",
    "band = 1.96 * own_sd  # misses the test accepts",
    "shared = draw(0, shared_sd, (40, 1))",
    "own = draw(0, 100, (40, 500))  # each asset's quirks",
    "avg_error = shared + own.cumsum(1) / assets  # it stays",
    "noise = draw(0, own_sd[pick], (400000, 2))",
    "miss = noise + draw(0, shared_sd, (400000, 1))",
    "rate = 100 * (abs(miss) > band[pick]).mean(0)",
    "rate_50, rate_500 = rate.round()  # truth rejected, %",
    "print(rate_50, rate_500)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 50,
        "hi": 500,
        "ticks": [
          50,
          200,
          350,
          500
        ]
      },
      "y": {
        "lo": -30,
        "hi": 30,
        "ticks": [
          -30,
          -15,
          0,
          15,
          30
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "assets[49:]",
          "y": "band[49:]",
          "role": "blue",
          "label": "test's band",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "assets[49:]",
          "y": "-band[49:]",
          "role": "blue",
          "label": "",
          "tag": "p0-s1",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "assets[49:]",
          "y": "avg_error[0][49:]",
          "role": "cream",
          "label": "average error",
          "tag": "p0-s2",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": 0,
          "label": "no error",
          "color": "bronze",
          "tag": "p0-m0"
        }
      ],
      "dots": [],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "line",
      "x": {
        "lo": 50,
        "hi": 500,
        "ticks": [
          50,
          200,
          350,
          500
        ]
      },
      "y": {
        "lo": -30,
        "hi": 30,
        "ticks": [
          -30,
          -15,
          0,
          15,
          30
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "assets[49:]",
          "y": "band[49:]",
          "role": "blue",
          "label": "test's band",
          "tag": "p1-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "assets[49:]",
          "y": "-band[49:]",
          "role": "blue",
          "label": "",
          "tag": "p1-s1",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "assets[49:]",
          "y": "avg_error[0][49:]",
          "role": "cream",
          "label": "average error",
          "tag": "p1-s2",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": 0,
          "label": "no error",
          "color": "bronze",
          "tag": "p1-m0"
        },
        {
          "y": "shared[0, 0]",
          "label": "shared error",
          "color": "cream",
          "tag": "p1-m1"
        }
      ],
      "dots": [],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "count",
    "to": 199.0,
    "kpi": 0,
    "flat": 1.5,
    "label": "the test averages",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “the test averages” toward 200 assets",
    "why": "More assets narrow the test's band, but the error every forecast shares stays the same size.",
    "reads": "The test you set rejects the truth {0} of the time; with 500 assets it is {1}.",
    "went": "false rejections went {a0} → {b0}"
  }
});
