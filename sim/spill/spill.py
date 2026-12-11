# Ethereum Price-Gap Arbitrage: why one-second blocks multiply smaller arbitrage trades
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/spill/
# Education only, not financial advice.

import numpy as np
rng, days = np.random.default_rng(7), 40
wait, fee = np.repeat([[12], [1]], days, 1), 5
path, size = [np.zeros((2, days))], []
for t in range(1, 86401):  # every second of a day
    gap = path[-1] + rng.normal(0, 1.07, days)
    spill = np.maximum(abs(gap) - fee, 0)  # past fee
    p = 0.35 * (t % wait == 0)  # when a try comes
    size.append(spill * rng.binomial(1, p))  # skim gap
    path.append(gap - np.sign(gap) * size[-1])
won = [s[s > 0] for s in np.hstack(size)]
big, small = [round(s.mean(),1) for s in won]
more = round(len(won[1])/len(won[0]), 1)  # more trades
print(big, small, more, np.mean(won[1]<1))  # tiny ones
