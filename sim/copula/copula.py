# Gaussian Copula: one number decided senior risk
# Capital Sim Lab · play with it: https://capitalsimlab.github.io/sim/copula/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(7)
n_trials, n_loans, path = 100_000, 100, []
m = rng.standard_normal((n_trials, 1))  # housing luck
e = rng.standard_normal((n_trials, n_loans))
cutoff = np.quantile(e, 0.05)  # defaults 5% of years
for rho in (0.1, 0.4):  # the input fed in
    z = rho**.5*m + (1-rho)**.5*e  # each loan's luck
    path.append((z < cutoff).sum(1))  # defaults a year
loss = 0.5*np.array(path)/n_loans  # half a loan each
hit = loss > 0.10  # senior loses money
avg_lo, avg_hi = np.mean(path, 1).round(1)
hit_lo, hit_hi = (100*hit.mean(1)).round(1)
print(avg_lo, avg_hi, hit_lo, hit_hi)
