// Ethereum Price-Gap Arbitrage: the page around spill.js, the twin of the short's subslots.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./spill.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "spill",
  "knobs": [
    {
      "name": "slot",
      "min": 2.0,
      "max": 24.0,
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
        "suf": " s"
      }
    },
    {
      "name": "fee",
      "min": 1.0,
      "max": 10.0,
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
        "suf": " basis pts"
      }
    },
    {
      "name": "move",
      "min": 0.47,
      "max": 2.07,
      "step": 0.05,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 2,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": " basis pts"
      }
    }
  ],
  "kpis": [
    {
      "value": "big",
      "unit": "pts",
      "dec": 1
    },
    {
      "value": "small",
      "unit": "pts",
      "dec": 1
    },
    {
      "value": "more",
      "unit": "×",
      "dec": 1
    }
  ],
  "out": {
    "big": 1,
    "small": 1,
    "more": 1
  },
  "code": [
    "import numpy as np",
    "rng, days = np.random.default_rng(7), 40",
    "wait, fee = np.repeat([[{slot}], [1]], days, 1), {fee}",
    "path, size = [np.zeros((2, days))], []",
    "for t in range(1, 86401):  # every second of a day",
    "    gap = path[-1] + rng.normal(0, {move}, days)",
    "    spill = np.maximum(abs(gap) - fee, 0)  # past fee",
    "    p = 0.35 * (t % wait == 0)  # when a try comes",
    "    size.append(spill * rng.binomial(1, p))  # skim gap",
    "    path.append(gap - np.sign(gap) * size[-1])",
    "won = [s[s > 0] for s in np.hstack(size)]",
    "big, small = [round(s.mean(),1) for s in won]",
    "more = round(len(won[1])/len(won[0]), 1)  # more trades",
    "print(big, small, more, np.mean(won[1]<1))  # tiny ones"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 120,
        "ticks": [
          0,
          30,
          60,
          90,
          120
        ]
      },
      "y": {
        "lo": -10.0,
        "hi": 20.0,
        "ticks": [
          -10.0,
          0.0,
          10.0,
          20.0
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "[0 + (120 - 0) * i / (len([float(p[0][0]) for p in path[47928:48049]]) - 1) for i in range(len([float(p[0][0]) for p in path[47928:48049]]))]",
          "y": "[float(p[0][0]) for p in path[47928:48049]]",
          "role": "cream",
          "label": "12 s slots",
          "tag": "p0-s0",
          "colors": [
            "cream",
            "cream"
          ]
        },
        {
          "x": "[0 + (120 - 0) * i / (len([float(p[1][0]) for p in path[47928:48049]]) - 1) for i in range(len([float(p[1][0]) for p in path[47928:48049]]))]",
          "y": "[float(p[1][0]) for p in path[47928:48049]]",
          "role": "amber",
          "label": "1 s subslots",
          "tag": "p0-s1",
          "colors": [
            "amber",
            "amber"
          ]
        }
      ],
      "marks": [
        {
          "y": "fee",
          "label": "fee",
          "color": "cream",
          "tag": "p0-m0"
        }
      ],
      "dots": [],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "slot",
    "to": 6.0,
    "kpi": 0,
    "flat": 0.3,
    "label": "one chance every",
    "said": {
      "up": "it grows",
      "flat": "nothing",
      "down": "it shrinks"
    },
    "nudge": "drag “one chance every” toward 6 s",
    "why": "Less time between chances means less spill past the fee when one comes.",
    "reads": "The average slot trade closes {0} of gap, the one-second trade {1}, and one-second tries make {2} as many trades.",
    "went": "the average slot trade went {a0} → {b0}, and the one-second lead in trades went {a2} → {b2}"
  }
});
