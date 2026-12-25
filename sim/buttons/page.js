// Pull one button: the page around buttons.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./buttons.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "buttons",
  "knobs": [
    {
      "name": "before",
      "min": 50.0,
      "max": 950.0,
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
        "add": 0.0,
        "dec": 0,
        "suf": " threads"
      }
    },
    {
      "name": "after",
      "min": 100.0,
      "max": 1000.0,
      "step": 10.0,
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
        "suf": " threads"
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
      "value": "drag",
      "unit": "",
      "dec": 0
    },
    {
      "value": "many",
      "unit": "",
      "dec": 0
    }
  ],
  "out": {
    "few": 0,
    "drag": 0,
    "many": 0
  },
  "code": [
    "import numpy as np",
    "before = {before}",
    "after = {after}",
    "rng = np.random.default_rng(1); dealt = 0; red = []",
    "while dealt < 3 or len(red) == 0:",
    "    p = np.sort(rng.integers(0, 1000, (1200, 2)), 1)",
    "    p = p[p[:, 0] < p[:, 1]]; dealt += 1",
    "    i = np.unique(p @ [1000, 1], return_index=True)[1]",
    "    p = p[np.sort(i)]; g = np.arange(1000); S = [g * 0 + 1]",
    "    for a, b in p[:1000]:",
    "        g[g == g[b]] = g[a]; S += [np.bincount(g)[g]]",
    "    ok = (S[400] == 5) & (S[570] < 50) & (S[578] > 250)",
    "    red = np.flatnonzero(ok & (abs(S[600] - 316) < 11))",
    "T = np.array(S) - 1; came = T[:, red[0]]; top = T.max(1)",
    "few, many = came[before], came[after]; x = np.arange(1001)",
    "drag = max(np.diff(came[:after+1])); print(few, drag, many)"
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
        "lo": 0,
        "hi": 900,
        "ticks": [
          0,
          200,
          400,
          600,
          800
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "x[::4]",
          "y": "top[::4]",
          "role": "blue",
          "label": "largest clump",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "x[::4]",
          "y": "came[::4]",
          "role": "amber",
          "label": "red button",
          "tag": "p0-s1",
          "colors": [
            "amber",
            "amber"
          ]
        }
      ],
      "marks": [],
      "dots": [
        {
          "x": 500,
          "y": 0,
          "label": "tipping point",
          "color": "bronze",
          "tag": "p0-d0"
        },
        {
          "x": "before",
          "y": "few",
          "label": "first pull",
          "color": "cream",
          "tag": "p0-d1"
        },
        {
          "x": "after",
          "y": "many",
          "label": "second pull",
          "color": "amber",
          "tag": "p0-d2"
        }
      ],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "hist",
      "data": "T[after]",
      "bins": 40,
      "lo": 0,
      "hi": 840,
      "ticks": [
        0,
        200,
        400,
        600,
        800
      ],
      "edge": null,
      "side": 0,
      "thin": "many",
      "flag": false,
      "lensSay": "tail ×{x}"
    }
  ],
  "predict": {
    "knob": "after",
    "to": 500.0,
    "kpi": 2,
    "flat": 20.0,
    "label": "second pull at",
    "said": {
      "up": "more",
      "flat": "about the same",
      "down": "far fewer"
    },
    "nudge": "drag “second pull at” toward 500 threads",
    "why": "Below the tipping point no clump has taken over yet, so the red button is still in a small one.",
    "reads": "The second pull now brings up {2}.",
    "went": "the second pull went {a2} → {b2}"
  }
});
