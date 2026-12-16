# Crypto Funding Carry Trade: the program on screen in the short. Run funding_carry.py first: it writes the data file this reads.
# https://capitalsimlab.com/strats/funding-carry/
# Education only, not financial advice.

import numpy as np
days = np.loadtxt("carry_days.csv",
                  delimiter=",")
year = (days[:, 0] // 10000).astype(int)
net = days[:, 2]  # each day's take, after costs
path = np.cumsum(net)  # money piling up, day by day
sums = np.bincount(year - 2020, net)
by_year = 365 * sums / np.bincount(year-2020)
average = round(365 * net.mean(), 2)  # yearly average
share = round(100*sums[1]/sums.sum(), 1)  # from 2021
held = round(365 * net[-365:].mean(), 1)  # past year
bills = round(days[-365:, 6].mean(), 1)  # bills paid
print(average, share, held, bills)
