// Pick a ball: the page around pegs-2.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./pegs-2.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "pegs-2",
  "knobs": [
    {
      "name": "rows",
      "min": 2.0,
      "max": 20.0,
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
        "suf": ""
      }
    },
    {
      "name": "move",
      "min": 0.5,
      "max": 4.0,
      "step": 0.25,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "$",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": ""
      }
    },
    {
      "name": "line",
      "min": 80.0,
      "max": 120.0,
      "step": 1.0,
      "log": false,
      "reverse": false,
      "dec": 1,
      "keep": 1,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "$",
        "mul": 1.0,
        "add": 0.0,
        "dec": 0,
        "suf": ""
      }
    }
  ],
  "kpis": [
    {
      "value": "paths",
      "unit": "",
      "dec": 0
    },
    {
      "value": "middle",
      "unit": "paths",
      "dec": 0
    },
    {
      "value": "option",
      "unit": "$",
      "dec": 2
    }
  ],
  "out": {
    "paths": 0,
    "middle": 0,
    "option": 5
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(11)",
    "rows = {rows}",
    "move = {move}",
    "line = {line}",
    "n = int(rows); ways = np.ones(n + 1)",
    "for k in range(n): ways[k+1] = ways[k] * (n-k) / (k+1)",
    "paths, middle = ways.sum(), ways.max()",
    "net = 2 * np.arange(n + 1) - n",
    "step = np.where(rng.random((3000, n + 1)) < 0.5, -1, 1)",
    "step[:, 0] = 0; walk = np.cumsum(step, axis=1)",
    "share = [100*np.mean(walk[:, n] == s) for s in net]",
    "x = np.linspace(60, 140, 201)",
    "bell = 79.79/n**0.5*np.exp(-((x-100)/move)**2/(2*n))",
    "option = ways @ np.maximum(100+move*net-line, 0) / paths",
    "print(paths, middle, option)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "line",
      "x": {
        "lo": 60,
        "hi": 140,
        "ticks": [
          60,
          80,
          100,
          120,
          140
        ]
      },
      "y": {
        "lo": 0,
        "hi": 40,
        "ticks": [
          0,
          10,
          20,
          30,
          40
        ],
        "unit": "%"
      },
      "series": [
        {
          "x": "x",
          "y": "bell",
          "role": "blue",
          "label": "Bell curve",
          "tag": "p0-s0",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "100 + move * net",
          "y": "share",
          "role": "amber",
          "label": "3,000 balls",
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
          "x": "line",
          "y": 0,
          "label": "The line",
          "color": "cream",
          "tag": "p0-d0"
        }
      ],
      "gaps": []
    },
    {
      "id": "p1",
      "type": "line",
      "x": {
        "lo": 0,
        "hi": 20,
        "ticks": [
          0,
          5,
          10,
          15,
          20
        ]
      },
      "y": {
        "lo": 60,
        "hi": 140,
        "ticks": [
          60,
          80,
          100,
          120,
          140
        ],
        "unit": ""
      },
      "series": [
        {
          "x": "np.arange(n + 1)",
          "y": "100 + move * np.arange(n + 1)",
          "role": "bronze",
          "label": "Up every day",
          "tag": "p1-s0",
          "colors": [
            "bronze",
            "bronze"
          ]
        },
        {
          "x": "np.arange(n + 1)",
          "y": "100 - move * np.arange(n + 1)",
          "role": "bronze",
          "label": "Down every day",
          "tag": "p1-s1",
          "colors": [
            "bronze",
            "bronze"
          ]
        },
        {
          "x": "np.arange(n + 1)",
          "y": "100 + move * walk[0]",
          "role": "blue",
          "label": "One path",
          "tag": "p1-s2",
          "colors": [
            "blue",
            "blue"
          ]
        },
        {
          "x": "np.arange(n + 1)",
          "y": "100 + move * walk[1]",
          "role": "cream",
          "label": "Another path",
          "tag": "p1-s3",
          "colors": [
            "cream",
            "cream"
          ]
        }
      ],
      "marks": [
        {
          "y": "line",
          "label": "The line",
          "color": "amber",
          "tag": "p1-m0"
        }
      ],
      "dots": [],
      "gaps": []
    }
  ],
  "predict": {
    "knob": "move",
    "to": 4.0,
    "kpi": 2,
    "flat": 0.1,
    "label": "each flip moves",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “each flip moves” toward $4.00",
    "why": "Bigger moves spread the paths wider, so the ones that end above the line end further above it. With the line at $100, the price doubles.",
    "reads": "The option now costs {2}.",
    "went": "the option went {a2} → {b2}"
  }
});
