# Copied Trading Signal Profits: how fast does a copied signal's profit fade
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/crowding/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(7)
years = np.arange(31)
crowds, rate, pool = 5000, 0.2, 1.0
joins = rng.poisson(rate, (crowds, 31))  # new copiers
joins[:, 0] = 0
crowd = 1 + joins.cumsum(axis=1)  # copiers so far
avg_crowd = crowd.mean(axis=0)
share = pool / avg_crowd  # each copier's slice
expo = pool * 0.5 ** (years / 5)  # halves each 5 years
share_y5 = round(share[5], 1)
share_y20 = round(share[20], 2)
expo_y20 = round(expo[20], 2)
print(share_y5, share_y20, expo_y20)
