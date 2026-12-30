# Time moves the hedge: the price stands still and the hedge shrinks
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/charm/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(1)  # nothing here is random
days = 1.0
gap = 2.0
vol = 20.0
def h(p, t):  # shares short: SPY p% off, t days left
    s = vol/100 * np.sqrt(np.maximum(t, .001)/252)
    d = np.log((1 + p/100) / (1 - gap/100)) / s + s/2
    k = 1 / (1 + .33267*np.abs(d))
    q = np.exp(-d*d/2)*k*(.1740121-k*(.0479399-k*.3739278))
    return 10000 * np.where(d > 0, q, 1 - q)
price, gone = np.linspace(-8,6,281), np.linspace(0,21,211)
hill, old, path = h(price,days), h(price,21), h(0,21-gone)
month_out, now = np.round([path[0], h(0, days)], -2)
buy_back = month_out - now
print(month_out, now, buy_back)
