# Bitcoin Traders' Public Wallets: does who's buying predict Bitcoin's next-second price
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/wallets/
# Education only, not financial advice.

import numpy as np
rng = np.random.default_rng(42)
skill = rng.normal(0, 1, 2000)  # each wallet's edge
score = skill + rng.normal(0, 1, (2, 2000))
rank = score.argsort(1).argsort(1)  # rank each stretch
rho = round(np.corrcoef(rank)[0, 1], 1)  # ranks hold
top = rank[0] >= 1800  # the watch list
X = rng.normal(0, 1, (2, 50000, 3))
y0, y1 = X @ [.35, skill[top].mean()/10, 1]
def r2(k):  # 1 no names, 2 plus wallets
    b = np.linalg.lstsq(X[0, :, :k], y0)[0]
    mse = np.mean((y1 - X[1, :, :k] @ b)**2)
    return round(100 - 100 * mse / y1.var())
print(rho, anon := r2(1), wallets := r2(2))
