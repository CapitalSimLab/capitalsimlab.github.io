# Beta Drifts Toward 1: why a wild stock's swing usually calms down
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/beta/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(9)
seen, true_beta = [], rng.normal(1, .3, 2000)
for window in range(2):
    market = rng.normal(0.008, 0.045, 84)
    luck = rng.normal(0, 0.07, (2000, 84))  # own news
    stock = true_beta[:, None] * market + luck
    m = market - market.mean()
    seen.append(stock @ m / (m @ m))  # swing it showed
    true_beta += 0.1 * (1 - true_beta)  # firm calms
fit = np.polyfit(*seen, 1)  # share that stays
crossing = round(np.polyval(fit, 1), 1)
forecast = round(np.polyval(fit, 2), 1)  # next for a 2
print(crossing, forecast)
