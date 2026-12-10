# Stock Order Book Odds: what sets the chance the price rises next?
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/queues/
# Education only, not financial advice.

import numpy as np
rng, N = np.random.default_rng(7), 200_000
dq = np.array([[[1,-1], [-1,1]] * 2,  # switch queues
  [[1,0], [-1,0], [0,1], [0,-1]]]) # one side at a time
q, on = np.full((N,2), [12,4]), np.arange(N) # bid, ask
for _ in range(10_000):
  q[on] += dq[on%2, rng.choice(4, on.size)] # fair pick
  on = on[q[on].min(axis=1) > 0]
end = (q.reshape(-1,2,2) == 0).cumsum(axis=0)
up = 100 * end[..., 1] / end.sum(axis=2) # ask empties
a = np.arccos(-np.array([0, -0.34])) / 2 # how opposed
p = 50 + 50 * np.arctan(np.tan(a) / 2) / a # model odds
swap, apart, real = np.round([up[-1,0], *p])
print(swap, apart, real)
