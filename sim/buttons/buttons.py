# Pull one button: a few more threads and one clump takes over
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/buttons/
# Education only, not financial advice.

import numpy as np
before = 400
after = 600
rng = np.random.default_rng(1); dealt = 0; red = []
while dealt < 3 or len(red) == 0:
    p = np.sort(rng.integers(0, 1000, (1200, 2)), 1)
    p = p[p[:, 0] < p[:, 1]]; dealt += 1
    i = np.unique(p @ [1000, 1], return_index=True)[1]
    p = p[np.sort(i)]; g = np.arange(1000); S = [g * 0 + 1]
    for a, b in p[:1000]:
        g[g == g[b]] = g[a]; S += [np.bincount(g)[g]]
    ok = (S[400] == 5) & (S[570] < 50) & (S[578] > 250)
    red = np.flatnonzero(ok & (abs(S[600] - 316) < 11))
T = np.array(S) - 1; came = T[:, red[0]]; top = T.max(1)
few, many = came[before], came[after]; x = np.arange(1001)
drag = max(np.diff(came[:after+1])); print(few, drag, many)
