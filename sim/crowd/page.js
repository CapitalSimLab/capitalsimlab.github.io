// Stock Signals for Sale: the page around crowd.js, the twin of the short's crowding.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./crowd.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "crowd",
  "knobs": [
    {
      "name": "edge",
      "min": 0.005,
      "max": 0.012,
      "step": 0.0005,
      "log": false,
      "reverse": false,
      "dec": 4,
      "keep": 2,
      "bare": false,
      "color": "amber",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 2,
        "suf": "%"
      }
    },
    {
      "name": "volume",
      "min": 2000000.0,
      "max": 7500000.0,
      "step": 100000.0,
      "log": false,
      "reverse": false,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "$",
        "mul": 1e-06,
        "add": 0.0,
        "dec": 1,
        "suf": "m a day"
      }
    },
    {
      "name": "fee",
      "min": 10.0,
      "max": 150.0,
      "step": 5.0,
      "log": false,
      "reverse": false,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "$",
        "mul": 1.0,
        "add": 0.0,
        "dec": 0,
        "suf": " a month"
      }
    }
  ],
  "kpis": [
    {
      "value": "few",
      "unit": "",
      "dec": 0
    },
    {
      "value": "even",
      "unit": "",
      "dec": 0
    },
    {
      "value": "income",
      "unit": "",
      "dec": 0
    }
  ],
  "out": {
    "few": 0,
    "even": 0,
    "income": 0
  },
  "code": [
    "import numpy as np",
    "edge, spread = {edge}, 0.002  # assumed, not measured",
    "net = edge - spread",
    "vol, volume = 0.03, {volume}  # one small stock",
    "order, fee = 2_000, {fee}",
    "crowd = np.arange(1, 1001)",
    "ahead = order * (crowd - 1) / volume  # orders ahead",
    "impact = vol * np.cumsum(ahead**0.5) / crowd",
    "profit = order * (net - impact)  # the crowd eats it",
    "few = round(profit[99])",
    "even = round(int(crowd[profit > 0][-1]), -1)",
    "income = fee * even  # counts heads, not results",
    "deep = order * (net - impact / 100**0.5)  # big stock",
    "print(few, even, income)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 1000,
        "ticks": [
          0,
          200,
          400,
          600,
          800,
          1000
        ]
      },
      "y": {
        "lo": -10,
        "hi": 20,
        "ticks": [
          -10,
          0,
          10,
          20
        ],
        "unit": "$"
      },
      "series": [
        {
          "x": "crowd[::3]",
          "y": "profit[::3]",
          "role": "blue",
          "label": "",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "crowd[even-1::3]",
          "y": "profit[even-1::3]",
          "role": "ember",
          "label": "",
          "tag": "p0-s1",
          "colors": [
            "ember",
            "ember"
          ]
        }
      ],
      "marks": [
        {
          "y": 0,
          "label": "",
          "color": "cream",
          "tag": "p0-m0"
        }
      ],
      "dots": [],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "edge",
    "to": 0.012,
    "kpi": 2,
    "flat": 500.0,
    "label": "the alert's edge",
    "said": {
      "up": "they rise",
      "flat": "nothing",
      "down": "they fall"
    },
    "nudge": "drag “the alert's edge” toward 1.20%",
    "why": "A stronger edge takes a bigger crowd to use up, and the fee counts heads, not results.",
    "reads": "With 100 subscribers, each averages {0} dollars per alert. At about {1} subscribers the average is zero before fees, and the seller collects {2} dollars a month.",
    "went": "the crowd at zero profit went {a1} → {b1} and the monthly fees went {a2} → {b2} dollars"
  }
});
