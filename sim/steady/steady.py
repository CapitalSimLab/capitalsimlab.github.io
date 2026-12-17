# Volatility Targeting, Corrected: check your own swings, then correct
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/steady/
# Education only, not financial advice.

import numpy as np
rng, T, lv = np.random.default_rng(6), 0.15, 0
r, fc, own = np.zeros((2, 504000)), T**2, T**2
for t in range(r.shape[1]):
    lv = 0.995 * lv + rng.normal(0, 0.03)
    m = rng.normal(0, 0.01 * np.exp(lv))
    w = min(T / fc**0.5, 1.5)  # hold less when jumpy
    fw = min(w*(T/own**.5)**6, 1.5)  # trim when hot
    r[:, t] = w * m, fw * m
    fc += (252 * m * m - fc) / 126  # slow to notice
    own += (252 * r[1, t]**2 - own) / 42  # own swings
vol = r.reshape(2,-1,252).std(2)*252**.5  # yearly risk
fcast, fback = (abs(vol-T).mean(1)*100).round(1)
print(fcast, fback)
