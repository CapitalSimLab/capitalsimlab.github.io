// Cancel the big pull: the page around giant.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./giant.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "giant",
  "knobs": [
    {
      "name": "giant",
      "min": 1.0,
      "max": 4.0,
      "step": 0.1,
      "log": false,
      "reverse": false,
      "dec": 1,
      "keep": 1,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 1,
        "suf": "×"
      }
    },
    {
      "name": "bet",
      "min": 0.5,
      "max": 3.0,
      "step": 0.02,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 2,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "$",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": ""
      }
    }
  ],
  "kpis": [
    {
      "value": "false_alarms",
      "unit": "",
      "dec": 0
    },
    {
      "value": "29.146 - still_climbs",
      "unit": "pts",
      "dec": 1
    },
    {
      "value": "still_climbs",
      "unit": "%",
      "dec": 1
    }
  ],
  "out": {
    "false_alarms": 0,
    "noise_as_high": 1,
    "still_climbs": 4
  },
  "code": [
    "import numpy as np",
    "d = np.random.default_rng(24).normal(0, 1, 4000)",
    "giant = {giant}",
    "bet = {bet}",
    "z = [1413,2102,2501,3042,3294,3759,4092,4333,4801,4977,5297,",
    "    5645,5935,6083,6511,6708,6955,7207,7570,7714,7934,8291,",
    "    8474,8743,8881,9249,9465,9587,9883,10132]",
    "u = np.linspace(np.log(1.727), np.log(24), 4000)",
    "s = sum(-np.exp(-(g/11000)**2)*np.cos(g*u/100) for g in z)",
    "size = giant ** np.clip((u - 0.6419) / 0.7606, 0, 1)",
    "pull = (s - (size-1) * 0.95 * np.cos(25.01*u)) / s.max()",
    "false_alarms = np.sum(np.diff(np.sign(pull - 0.6)) > 0) - 9",
    "still_climbs = 100 * (1.29146 / 1.0332**bet - 1)",
    "noise = 100*np.exp(d*np.hypot(.0886,.056*(1.86-bet)))-100",
    "noise_as_high = 100 * np.mean(noise >= still_climbs)",
    "print(false_alarms, noise_as_high, still_climbs)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 1,
        "hi": 24,
        "ticks": [
          2,
          5,
          7,
          11,
          13,
          17,
          19,
          23
        ]
      },
      "y": {
        "lo": -1,
        "hi": 1.5,
        "ticks": [
          -1,
          -0.5,
          0,
          0.5,
          1,
          1.5
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "np.exp(u[::10])",
          "y": "pull[::10]",
          "role": "blue",
          "colors": [
            "blue",
            "amber",
            "amber",
            "blue"
          ]
        }
      ],
      "marks": [
        {
          "y": 0.6,
          "label": "the bell",
          "color": "cream",
          "tag": "p0-m0"
        }
      ],
      "dots": [
        {
          "x": 4,
          "y": "pull[1276]",
          "label": "at 4",
          "color": "ember",
          "tag": "p0-d0"
        }
      ],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "hist",
      "data": "noise",
      "bins": 40,
      "lo": -40,
      "hi": 50,
      "ticks": [
        -40,
        -20,
        0,
        20,
        40
      ],
      "edge": "still_climbs",
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "still climbs · tail ×{x}"
    }
  ],
  "predict": {
    "knob": "giant",
    "to": 1.0,
    "kpi": 0,
    "flat": 0.3,
    "label": "the big wheel's size",
    "said": {
      "up": "more of them",
      "flat": "the same",
      "down": "fewer"
    },
    "nudge": "drag “the big wheel's size” down to 1.0×",
    "why": "The bell at 4 came from one oversized pull. Take the extra away and the other wheels are heard again, ringing only at primes.",
    "reads": "False alarms now: {0}.",
    "went": "false alarms went {a0} → {b0}"
  }
});
