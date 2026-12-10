# FDA Clearance Stock Trick: the program on screen in the short. Run fda_510k.py first: it writes the data file this reads.
# https://capitalsimlab.github.io/strats/fda/
# Education only, not financial advice.

import numpy as np
d = np.loadtxt("fda_trades.csv",  # real price moves
               delimiter=",")
net = d[:, 0] - 1  # % per trade, after 1% costs
avg = round(net.mean(), 1)  # average of every trade
others = np.delete(net, net.argmax())
avg_others = round(others.mean(), 1)  # winner removed
kept = net[d[:, 2] * d[:, 3] == 1]  # aims at big news
kept_avg = round(kept.mean(), 1)  # looks much better
share = net.max() / net.size  # winner's part at first
kept_share = kept.max() / kept.size  # split by fewer
rest = np.delete(kept, kept.argmax())
kept_rest = round(rest.mean(), 1)  # winner removed
print(avg, avg_others, kept_avg, kept_rest)
