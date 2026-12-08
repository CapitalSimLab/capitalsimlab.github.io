# Sharpe Ratio Test: more assets, more false rejections
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/sharpe/
# Education only, not financial advice.

import numpy as np
draw = np.random.default_rng(27).normal
shared_sd = 10  # shared error's size, our choice
assets, pick = np.arange(1, 501), [49, 499]
own_sd = 100 / np.sqrt(assets)  # own noise still left
band = 1.96 * own_sd  # misses the test accepts
shared = draw(0, shared_sd, (40, 1))
own = draw(0, 100, (40, 500))  # each asset's quirks
avg_error = shared + own.cumsum(1) / assets  # it stays
noise = draw(0, own_sd[pick], (400000, 2))
miss = noise + draw(0, shared_sd, (400000, 1))
rate = 100 * (abs(miss) > band[pick]).mean(0)
rate_50, rate_500 = rate.round()  # truth rejected, %
print(rate_50, rate_500)
