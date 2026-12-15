# Stop-Loss Rules: when selling after a drop actually helps
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/stoploss/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(7)
mu, vol, bond = 0.8, 4.5, 0.4  # monthly % returns
shocks = rng.standard_normal(600_000)
nxt = []
for c in (0.0, 0.15):
    r = mu + vol * np.sqrt(1 - c**2) * shocks
    for t in range(1, len(r)):
        r[t] += c * (r[t-1] - mu)  # drops carry on
    nxt.append(r[1:][r[:-1] < -5])  # after a bad month
gain = [bond - x.mean() for x in nxt]  # what bonds win
random_gain, momentum_gain = np.round(gain, 1)
stopped_pct = round(100 * np.mean(r < -5), 1)
print(random_gain, momentum_gain, stopped_pct)
