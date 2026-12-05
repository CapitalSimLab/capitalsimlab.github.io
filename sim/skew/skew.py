# Black-Scholes Skew: one volatility cannot price every strike
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/skew/
# Education only, not financial advice.

import numpy as np, statistics as st
S0, K, w = 4360, np.r_[4150, 4575], .5
rng, n = np.random.default_rng(7), 2_000_000
ST = np.exp(rng.normal(0, .1 / 12 ** .5, n))
ST *= .8 ** rng.binomial(21, 1 / 720, n)  # crash days
ST *= S0 / ST.mean()
calls = (ST[:, None] - K).clip(0).mean(0)  # fair price
N = np.vectorize(st.NormalDist().cdf)
for i in range(2, 62):  # halve the range 60 times
    d = np.log(S0 / K) / w + w / 2
    bs = S0 * N(d) - K * N(d - w)  # price at one vol
    w += np.sign(calls - bs) / 2 ** i  # match price
put_iv, call_iv = np.round(100 * w * 12 ** .5)
print(put_iv, call_iv)
