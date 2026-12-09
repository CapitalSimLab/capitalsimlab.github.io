# Stock Signals for Sale: if a trading signal works, why sell it?
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/crowd/
# Education only, not financial advice.

import numpy as np
edge, spread = 0.01, 0.002  # assumed, not measured
net = edge - spread
vol, volume = 0.03, 5_000_000  # one small stock
order, fee = 2_000, 50
crowd = np.arange(1, 1001)
ahead = order * (crowd - 1) / volume  # orders ahead
impact = vol * np.cumsum(ahead**0.5) / crowd
profit = order * (net - impact)  # the crowd eats it
few = round(profit[99])
even = round(int(crowd[profit > 0][-1]), -1)
income = fee * even  # counts heads, not results
deep = order * (net - impact / 100**0.5)  # big stock
print(few, even, income)
