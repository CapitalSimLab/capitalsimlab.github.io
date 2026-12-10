// Stock Order Book Odds: the page around queues.js, the twin of the short's queue_race.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./queues.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "queues",
  "knobs": [
    {
      "name": "bid",
      "min": 9.0,
      "max": 16.0,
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
        "suf": ""
      }
    },
    {
      "name": "rho",
      "min": 0.02,
      "max": 0.9,
      "step": 0.02,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 2,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "−",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": ""
      }
    }
  ],
  "kpis": [
    {
      "value": "swap",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "apart",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "real",
      "unit": "%",
      "dec": 0
    }
  ],
  "out": {
    "swap": 1,
    "apart": 1,
    "real": 1
  },
  "code": [
    "import numpy as np",
    "rng, N = np.random.default_rng(7), 200_000",
    "dq = np.array([[[1,-1], [-1,1]] * 2,  # switch queues",
    "  [[1,0], [-1,0], [0,1], [0,-1]]]) # one side at a time",
    "q, on = np.full((N,2), [{bid},4]), np.arange(N) # bid, ask",
    "for _ in range(10_000):",
    "  q[on] += dq[on%2, rng.choice(4, on.size)] # fair pick",
    "  on = on[q[on].min(axis=1) > 0]",
    "end = (q.reshape(-1,2,2) == 0).cumsum(axis=0)",
    "up = 100 * end[..., 1] / end.sum(axis=2) # ask empties",
    "a = np.arccos(-np.array([0, -{rho}])) / 2 # how opposed",
    "p = 50 + 50 * np.arctan(np.tan(a) / 2) / a # model odds",
    "swap, apart, real = np.round([up[-1,0], *p])",
    "print(swap, apart, real)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0.5,
        "hi": 100,
        "ticks": [
          25,
          50,
          75,
          100
        ]
      },
      "y": {
        "lo": 70,
        "hi": 85,
        "ticks": [
          70,
          75,
          80,
          85
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "[0.5 + (100 - 0.5) * i / (len(up[499::500, 0]) - 1) for i in range(len(up[499::500, 0]))]",
          "y": "up[499::500, 0]",
          "role": "blue",
          "label": "",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "[0.5 + (100 - 0.5) * i / (len(up[499::500, 1]) - 1) for i in range(len(up[499::500, 1]))]",
          "y": "up[499::500, 1]",
          "role": "cream",
          "label": "",
          "tag": "p0-s1",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": "p[0]",
          "label": "model 80%",
          "color": "amber",
          "tag": "p0-m0"
        }
      ],
      "dots": [
        {
          "x": 100,
          "y": "swap",
          "label": "75%",
          "color": "amber",
          "tag": "p0-d0"
        }
      ],
      "gaps": [
        {
          "x": 60,
          "from": "swap",
          "to": "p[0]",
          "label": "why the gap?",
          "color": "amber",
          "across": false,
          "tag": "p0-g0"
        }
      ]
    }
  ],
  "predict": {
    "knob": "rho",
    "to": 0.9,
    "kpi": 2,
    "flat": 0.5,
    "label": "correlation of the queues",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “correlation of the queues” toward −0.90",
    "why": "The more one queue's losses feed the other, the closer the odds sit to the bid's share of the book.",
    "reads": "A fixed total gives {0}, independent queues {1}, and the measured correlation {2}.",
    "went": "the uptick chance went {a2} → {b2}"
  }
});
