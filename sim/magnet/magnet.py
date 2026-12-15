# Halts That Pull Crashes: fear of a halt speeds the fall
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/magnet/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(2016)
prev_close, halt = 3700, 5  # where trading stops
halt_level = prev_close * (100 - halt) / 100
path = np.zeros((5000, 241))
for t in range(240):
    gap = halt - path[:, t]  # how close the halt is
    push = 0.05 / (gap + 0.6)  # rush to get out
    step = rng.normal(push, 0.1) * (gap > 0)
    path[:, t+1] = halt - (gap - step).clip(0)
fall, gap = np.diff(path), halt - path[:, :-1]
near = fall[(gap > 0) & (gap < 1)].mean()
ratio = near / fall[gap > 3].mean()  # times faster
print(halt_level, ratio.round(1))
