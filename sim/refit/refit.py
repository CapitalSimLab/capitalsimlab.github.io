# HAR vs Trees: fresh fits may beat fancy models
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/refit/
# Education only, not financial advice.

import numpy as np, numpy.random as r
L, X = (1, 5, 22), np.ones((1490, 400, 4))
v = r.default_rng(7).gamma(2, .5, X.shape[:2])
for t in range(22, len(v)):
  X[t].T[1:] = [v[t-k:t].mean(0) for k in L]  # 3 means
  v[t] *= X[t] @ (.1, t/3.3e3, .3, .1)  # memory drifts
G = (X.mT @ np.dstack([X, v])).cumsum(0)
b = np.array([[1029] * 460, range(1029,1489)])
W = G[b] - G[b - 630]  # the 630 days each fit sees
B = np.linalg.solve(W[..., :4], W[..., 4:])
z = v[1030:] / (X[1030:] @ B)[..., 0]
ql = (z - np.log(z) - 1).mean(2)  # 0 if perfect
once, roll = ql.mean(1).round(2)
print(once, roll)
