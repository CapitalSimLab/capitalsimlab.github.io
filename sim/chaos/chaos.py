# Tiny errors multiply: a far closer start buys only a few more seconds
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/chaos/
# Education only, not financial advice.

import numpy as np
gap = 0.001
digits = 6
lam = 1.535
start = np.random.default_rng(1).uniform(0, gap, 1000)
g1 = start.max() - start.min()
g2 = g1 / 10**digits
t = np.linspace(0, 25, 251)
far1 = 180 / (1 + (180/g1 - 1) * np.exp(-lam * t))
far2 = 180 / (1 + (180/g2 - 1) * np.exp(-lam * t))
t_first = np.log(180/g1 - 1) / lam
t_closer = np.log(180/g2 - 1) / lam
bought = t_closer - t_first
zeros = np.arange(13)
secs = zeros * np.log(10) / lam
print(t_first, t_closer, bought)
