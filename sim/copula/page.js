// Gaussian Copula: the page around copula.js, the twin of the short's copula_pool.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./copula.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "copula",
  "knobs": [
    {
      "name": "rho_lo",
      "min": 0.0,
      "max": 0.9,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 1,
      "bare": false,
      "color": "sand",
      "show": {
        "pre": "",
        "mul": 1.0,
        "add": 0.0,
        "dec": 2,
        "suf": ""
      }
    },
    {
      "name": "rho_hi",
      "min": 0.0,
      "max": 0.9,
      "step": 0.01,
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
      "name": "attach",
      "min": 0.05,
      "max": 0.25,
      "step": 0.01,
      "log": false,
      "reverse": false,
      "dec": 2,
      "keep": 2,
      "bare": false,
      "color": "amber",
      "show": {
        "pre": "",
        "mul": 100.0,
        "add": 0.0,
        "dec": 0,
        "suf": "%"
      }
    }
  ],
  "kpis": [
    {
      "value": "avg_hi",
      "unit": "",
      "dec": 1
    },
    {
      "value": "hit_hi",
      "unit": "%",
      "dec": 1
    },
    {
      "value": "hit_hi - hit_lo",
      "unit": "pts",
      "dec": 1
    }
  ],
  "out": {
    "avg_lo": 1,
    "avg_hi": 1,
    "hit_lo": 1,
    "hit_hi": 1
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(7)",
    "n_trials, n_loans, path = 100_000, 100, []",
    "m = rng.standard_normal((n_trials, 1))  # housing luck",
    "e = rng.standard_normal((n_trials, n_loans))",
    "cutoff = np.quantile(e, 0.05)  # defaults 5% of years",
    "for rho in ({rho_lo}, {rho_hi}):  # the input fed in",
    "    z = rho**.5*m + (1-rho)**.5*e  # each loan's luck",
    "    path.append((z < cutoff).sum(1))  # defaults a year",
    "loss = 0.5*np.array(path)/n_loans  # half a loan each",
    "hit = loss > {attach}  # senior loses money",
    "avg_lo, avg_hi = np.mean(path, 1).round(1)",
    "hit_lo, hit_hi = (100*hit.mean(1)).round(1)",
    "print(avg_lo, avg_hi, hit_lo, hit_hi)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "hist",
      "data": "path[0]",
      "bins": 51,
      "lo": -1.5,
      "hi": 100.5,
      "ticks": [
        0,
        20,
        40,
        60,
        80,
        100
      ],
      "edge": "senior_line",
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "senior line · tail ×{x}"
    },
    {
      "id": "p1",
      "type": "hist",
      "data": "path[1]",
      "bins": 51,
      "lo": -1.5,
      "hi": 100.5,
      "ticks": [
        0,
        20,
        40,
        60,
        80,
        100
      ],
      "edge": "senior_line",
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "senior line · tail ×{x}"
    }
  ],
  "predict": {
    "knob": "rho_hi",
    "to": 0.6,
    "kpi": 0,
    "flat": 0.3,
    "label": "high correlation",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “high correlation” toward 0.60",
    "why": "Correlation does not change how often each loan defaults, only whether the defaults land in the same bad years.",
    "reads": "The pool averages {0} defaults a year, and the senior slice loses money in {1} of years.",
    "went": "the average went {a0} → {b0} while the senior slice went {a1} → {b1}"
  }
});
