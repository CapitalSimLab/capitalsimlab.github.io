# Stocks' Hidden Better Prices: why tiny stock orders beat the official price
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/oddlot/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(7)
shape = (5000, 30)
sizes = rng.integers(1, 300, shape)
asks = 300000 + rng.integers(1, 201, shape)
big = np.where(sizes >= 100, asks, np.inf)
official = big.min(axis=1)  # only big orders count
best_any = asks.min(axis=1)  # cheapest of any size
gap = official - best_any
beats = gap > 0  # a small order is cheaper
in_ten = round(beats.mean() * 10)  # moments in 10
avg_cents = round(gap[beats].mean(), 1)
saving = round(10 * 0.30, 2)  # 30 cents on 10 shares
print(in_ten, avg_cents, saving)
