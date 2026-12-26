# Flat without guessing: holding the share cancels most of a bet's swing
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/flat/
# Education only, not financial advice.

import numpy as np
held = 1.0
every = 1
vol = 0.20
z = np.random.default_rng(1).standard_normal((500, 252))
w = np.cumsum(vol*z/252**0.5 - vol**2/504, axis=1)
S = 100*np.exp(np.c_[np.zeros(500), w])
N = lambda x: 1/(1 + np.exp(-1.5976*x - 0.07056*x**3))
t = np.arange(252)//every*every
s = vol*np.sqrt(1 - t/252)
d = np.clip(np.log(S[:, t]/100)/s + s/2, -8, 8)
bet = np.maximum(S[:, -1] - 100, 0) - 200*N(vol/2) + 100
net = bet - held*np.sum(N(d)*np.diff(S), axis=1)
no_shares, with_shares = np.std(bet), np.std(net)
times_flatter = no_shares/with_shares
print(no_shares, with_shares, times_flatter)
