# Glosten-Milgrom Spread: a spread with zero costs
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/spread/
# Education only, not financial advice.

import numpy as np
rng, n = np.random.default_rng(7), 5_000_000
def trade(odds):
    value = rng.random(n) < odds  # good news pays $1
    knows = rng.random(n) < 0.20  # have read the news
    guess = rng.random(n) < 0.50  # others are random
    buy = np.where(knows, value, guess)  # who buys
    return value[buy], value[~buy]
bought, sold = trade(0.50)  # split buys from sells
ask, bid = bought.mean(), sold.mean()  # average worth
spread = round(ask - bid, 2)  # gap that breaks even
buys, sells = trade(0.90)  # good news is likely
gap = round(buys.mean() - sells.mean(), 3)  # 90% odds
print(round(ask, 2), round(bid, 2), spread, gap)
