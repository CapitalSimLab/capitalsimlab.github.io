// Bitcoin Traders' Public Wallets: the page around wallets.js, the twin of the short's model.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./wallets.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "wallets",
  "knobs": [
    {
      "name": "luck",
      "min": 0.25,
      "max": 3.0,
      "step": 0.05,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 0,
      "bare": false,
      "color": "ember",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": " × skill"
      }
    },
    {
      "name": "cut",
      "min": 1000.0,
      "max": 1980.0,
      "step": 20.0,
      "log": false,
      "reverse": true,
      "dec": 0,
      "keep": 0,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "top ",
        "mul": -1.0,
        "add": 2000.0,
        "dec": 0,
        "suf": " wallets"
      }
    }
  ],
  "kpis": [
    {
      "value": "rho",
      "unit": "",
      "dec": 1
    },
    {
      "value": "anon",
      "unit": "%",
      "dec": 0
    },
    {
      "value": "wallets",
      "unit": "%",
      "dec": 0
    }
  ],
  "out": {
    "rho": 1,
    "anon": 0,
    "wallets": 0
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(42)",
    "skill = rng.normal(0, 1, 2000)  # each wallet's edge",
    "score = skill + rng.normal(0, {luck}, (2, 2000))",
    "rank = score.argsort(1).argsort(1)  # rank each stretch",
    "rho = round(np.corrcoef(rank)[0, 1], 1)  # ranks hold",
    "top = rank[0] >= {cut}  # the watch list",
    "X = rng.normal(0, 1, (2, 50000, 3))",
    "y0, y1 = X @ [.35, skill[top].mean()/10, 1]",
    "def r2(k):  # 1 no names, 2 plus wallets",
    "    b = np.linalg.lstsq(X[0, :, :k], y0)[0]",
    "    mse = np.mean((y1 - X[1, :, :k] @ b)**2)",
    "    return round(100 - 100 * mse / y1.var())",
    "print(rho, anon := r2(1), wallets := r2(2))"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "hist",
      "data": "score[0]",
      "bins": 40,
      "lo": -6,
      "hi": 6,
      "ticks": [
        -6,
        -3,
        0,
        3,
        6
      ],
      "edge": null,
      "side": 0,
      "thin": null,
      "flag": false,
      "lensSay": "tail ×{x}"
    }
  ],
  "predict": {
    "knob": "luck",
    "to": 2.0,
    "kpi": 0,
    "flat": 0.05,
    "label": "luck in a score",
    "said": {
      "up": "they hold better",
      "flat": "nothing",
      "down": "they hold less"
    },
    "nudge": "drag “luck in a score” toward 2.00 × skill",
    "why": "When luck drowns out skill, a top score days ago says little about the score now.",
    "reads": "Ranks now hold at {0}, and all the orders predict {1} of the swings.",
    "went": "the ranks went {a0} → {b0} and the no-names prediction {a1} → {b1}"
  }
});
