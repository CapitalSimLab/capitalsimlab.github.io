// Stop-Loss Rules: the page around stoploss.js, the twin of the short's stop_loss.py. What can be
// dragged, which numbers are shown and what each plot reads; sim/kit.js does the drawing.
import * as twin from "./stoploss.js";
import { start } from "../kit.js";

start(twin, {
  "slug": "stoploss",
  "knobs": [
    {
      "name": "carry",
      "min": -0.2,
      "max": 0.4,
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
        "suf": "%"
      }
    },
    {
      "name": "bond",
      "min": 0.0,
      "max": 1.0,
      "step": 0.05,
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
        "suf": "% a month"
      }
    }
  ],
  "kpis": [
    {
      "value": "random_gain",
      "unit": "%",
      "dec": 1
    },
    {
      "value": "stopped_pct",
      "unit": "%",
      "dec": 1
    },
    {
      "value": "momentum_gain",
      "unit": "%",
      "dec": 1
    }
  ],
  "out": {
    "random_gain": 1,
    "momentum_gain": 1,
    "stopped_pct": 1
  },
  "code": [
    "import numpy as np",
    "rng = np.random.default_rng(7)",
    "mu, vol, bond = 0.8, 4.5, {bond}  # monthly % returns",
    "shocks = rng.standard_normal(600_000)",
    "nxt = []",
    "for c in (0.0, {carry}):",
    "    r = mu + vol * np.sqrt(1 - c**2) * shocks",
    "    for t in range(1, len(r)):",
    "        r[t] += c * (r[t-1] - mu)  # drops carry on",
    "    nxt.append(r[1:][r[:-1] < -5])  # after a bad month",
    "gain = [bond - x.mean() for x in nxt]  # what bonds win",
    "random_gain, momentum_gain = np.round(gain, 1)",
    "stopped_pct = round(100 * np.mean(r < -5), 1)",
    "print(random_gain, momentum_gain, stopped_pct)"
  ],
  "plots": [
    {
      "id": "p0",
      "type": "hist",
      "data": "nxt[0]",
      "bins": 40,
      "lo": -15,
      "hi": 15,
      "ticks": [
        -15,
        -10,
        -5,
        0,
        5,
        10,
        15
      ],
      "edge": "bond",
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "bonds 0.4% · tail ×{x}"
    },
    {
      "id": "p1",
      "type": "hist",
      "data": "nxt[1]",
      "bins": 40,
      "lo": -15,
      "hi": 15,
      "ticks": [
        -15,
        -10,
        -5,
        0,
        5,
        10,
        15
      ],
      "edge": "bond",
      "side": 1,
      "thin": null,
      "flag": false,
      "lensSay": "bonds 0.4% · tail ×{x}"
    }
  ],
  "predict": {
    "knob": "carry",
    "to": 0.05,
    "kpi": 2,
    "flat": 0.2,
    "label": "a drop carries on",
    "said": {
      "up": "it rises",
      "flat": "nothing",
      "down": "it falls"
    },
    "nudge": "drag “a drop carries on” toward 5%",
    "why": "With weaker momentum the month after a drop earns nearly what stocks usually do, so sitting it out in the safe place stops paying.",
    "reads": "Under pure luck the stop-loss earns {0} a month, under momentum {2}.",
    "went": "the stop-loss under momentum went {a2} → {b2}"
  }
});
