// Flat without guessing: the page around flat.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./flat.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "flat",
  "knobs": [
    {
      "name": "held",
      "min": 0.0,
      "max": 1.5,
      "step": 0.05,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 0,
        "suf": "% of delta"
      }
    },
    {
      "name": "vol",
      "min": 0.05,
      "max": 0.5,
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
        "suf": "% a year"
      }
    }
  ],
  "kpis": [
    {
      "value": "no_shares",
      "unit": "£",
      "dec": 2
    },
    {
      "value": "with_shares",
      "unit": "£",
      "dec": 2
    },
    {
      "value": "times_flatter",
      "unit": "×",
      "dec": 1
    }
  ],
  "out": {
    "no_shares": 4,
    "with_shares": 6,
    "times_flatter": 4
  },
  "code": [
    "import numpy as np",
    "held = {held}",
    "every = 1",
    "vol = {vol}",
    "z = np.random.default_rng(1).standard_normal((500, 252))",
    "w = np.cumsum(vol*z/252**0.5 - vol**2/504, axis=1)",
    "S = 100*np.exp(np.c_[np.zeros(500), w])",
    "N = lambda x: 1/(1 + np.exp(-1.5976*x - 0.07056*x**3))",
    "t = np.arange(252)//every*every",
    "s = vol*np.sqrt(1 - t/252)",
    "d = np.clip(np.log(S[:, t]/100)/s + s/2, -8, 8)",
    "bet = np.maximum(S[:, -1] - 100, 0) - 200*N(vol/2) + 100",
    "net = bet - held*np.sum(N(d)*np.diff(S), axis=1)",
    "no_shares, with_shares = np.std(bet), np.std(net)",
    "times_flatter = no_shares/with_shares",
    "print(no_shares, with_shares, times_flatter)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 1,
        "hi": 100,
        "ticks": [
          1,
          25,
          50,
          75,
          100
        ]
      },
      "y": {
        "lo": -20,
        "hi": 60,
        "ticks": [
          -20,
          0,
          20,
          40,
          60
        ],
        "unit": "£"
      },
      "series": [
        {
          "x": "np.arange(1, 101)",
          "y": "bet[:100]",
          "role": "ember",
          "label": "No shares",
          "tag": "p0-s0",
          "colors": [
            "ember",
            "ember"
          ]
        },
        {
          "x": "np.arange(1, 101)",
          "y": "net[:100]",
          "role": "amber",
          "label": "With shares",
          "tag": "p0-s1",
          "colors": [
            "amber",
            "amber"
          ]
        }
      ],
      "marks": [],
      "dots": [],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "hist",
      "data": "net",
      "bins": 40,
      "lo": -15,
      "hi": 30,
      "ticks": [
        -15,
        0,
        15,
        30
      ],
      "edge": null,
      "side": 0,
      "thin": 0,
      "flag": false,
      "lensSay": "tail ×{x}"
    }
  ],
  "predict": {
    "knob": "held",
    "to": 0.5,
    "kpi": 2,
    "flat": 1.0,
    "label": "shares held",
    "said": {
      "up": "flatter still",
      "flat": "about the same",
      "down": "far less flat"
    },
    "nudge": "drag “shares held” toward 50% of delta",
    "why": "Half the shares cancel only half the swing, so the results are about twice as flat, not fifteen times.",
    "reads": "Now it is {2} times flatter.",
    "went": "times flatter went {a2} → {b2}"
  }
});
