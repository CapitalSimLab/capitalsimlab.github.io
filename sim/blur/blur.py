# Options As Blurred Payouts: today's price is the average payout
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/blur/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(7)
spot = strike = 100.0  # buy at $100, zero interest
sigma, years = 0.20, 1.0  # how jumpy the stock is
z = rng.standard_normal(1_000_000)
width = sigma * np.sqrt(years)  # spread of endings
moves = width * z - 0.5 * sigma**2 * years
growth = np.exp(moves)  # where it ends
inside = 100 * np.mean(abs(moves) < width)
pay = np.maximum(spot*growth-strike, 0)  # what it pays
price = pay.mean()  # average payout is price
grid = np.outer(np.arange(70,131,10), growth)
curve = np.maximum(grid-strike, 0).mean(1)  # no corner
print(round(inside), round(price))
