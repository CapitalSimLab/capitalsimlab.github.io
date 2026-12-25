# Every Slope Is Trading: each month's slope is one trade's profit
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/slope/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(1)
score = np.linspace(-2, 2, 500)
prem = 0.004 + rng.normal(0, 0.02, (240, 1))
noise = rng.normal(0, 0.08, (240, 500))
ret = prem * score + noise
slopes = np.polyfit(score, ret.T, 1)[0]  # pay per step
dev = score - score.mean()
w = dev / (dev @ dev)  # bigger bet further out
profits = ret @ w  # the trade's profit
agree = sum(np.isclose(slopes, profits))  # exact match
ends = round(w[-1] / abs(w).mean(), 1)  # end bet size
print(agree, ends)
