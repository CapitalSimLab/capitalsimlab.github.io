# Pick a ball: coin flips make a bell and price an option
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/pegs-2/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(11)
rows = 11
move = 2.0
line = 100.0
n = int(rows); ways = np.ones(n + 1)
for k in range(n): ways[k+1] = ways[k] * (n-k) / (k+1)
paths, middle = ways.sum(), ways.max()
net = 2 * np.arange(n + 1) - n
step = np.where(rng.random((3000, n + 1)) < 0.5, -1, 1)
step[:, 0] = 0; walk = np.cumsum(step, axis=1)
share = [100*np.mean(walk[:, n] == s) for s in net]
x = np.linspace(60, 140, 201)
bell = 79.79/n**0.5*np.exp(-((x-100)/move)**2/(2*n))
option = ways @ np.maximum(100+move*net-line, 0) / paths
print(paths, middle, option)
