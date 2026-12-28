# Cancel the big pull: one giant pull hides what all the others do
# Capital Sim Lab · play with it: https://capitalsimlab.com/sim/giant/
# Education only, not financial advice.

import numpy as np
d = np.random.default_rng(24).normal(0, 1, 4000)
giant = 3.0
bet = 1.86
z = [1413,2102,2501,3042,3294,3759,4092,4333,4801,4977,5297,
    5645,5935,6083,6511,6708,6955,7207,7570,7714,7934,8291,
    8474,8743,8881,9249,9465,9587,9883,10132]
u = np.linspace(np.log(1.727), np.log(24), 4000)
s = sum(-np.exp(-(g/11000)**2)*np.cos(g*u/100) for g in z)
size = giant ** np.clip((u - 0.6419) / 0.7606, 0, 1)
pull = (s - (size-1) * 0.95 * np.cos(25.01*u)) / s.max()
false_alarms = np.sum(np.diff(np.sign(pull - 0.6)) > 0) - 9
still_climbs = 100 * (1.29146 / 1.0332**bet - 1)
noise = 100*np.exp(d*np.hypot(.0886,.056*(1.86-bet)))-100
noise_as_high = 100 * np.mean(noise >= still_climbs)
print(false_alarms, noise_as_high, still_climbs)
