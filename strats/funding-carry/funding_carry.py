"""Funding-rate carry, start to finish: the idea, the data, the backtest, two smarter versions, the backtest again.

The claim: hold a coin, short its perpetual future against it, and collect the funding that longs pay shorts:
"20%+ a year, market-neutral, risk-free."

    pip install numpy polars numba requests
    python funding_carry.py

The first run downloads about 2,800 small monthly files and 70 pages of hourly funding into ./data (allow ten to
fifteen minutes); later runs read them from there, so delete ./data to refresh. It ships no prices: it fetches
them. It writes daily.csv (one row a day, with a header, to explore) and carry_days.csv (the same days as plain
numbers, for short programs). The tables are polars (lazy scans and joins), the maths is numpy, and the two loops
that depend on their own past (the re-hedge and the in/out rule) are compiled by numba.

What this backtest cannot see. Read it before trusting a number:
- Daily bars and one fill a day at the close. A real hedge is two orders on two books; costs here are assumptions
  (the venue's published base taker fees, plus 3 or 6 basis points a side for the spread and impact).
- Liquidation is counted, not simulated: the short is assumed to be topped up every day, and the count of days it
  would have been liquidated unattended is printed beside the returns.
- The exchange can fail, freeze withdrawals or change its rules. None of that is in a price file. At 2x the margin
  is a third of the capital, and it sits at the venue.
- The staked token can trade below what it redeems for, and unstaking takes days. Its discount is not modelled.
- Whether a venue accepts you where you live is not checked. Taxes are not modelled.
- 77 versions were tried on this history in the original study. The best of many flatters itself: the held-out
  year, read once, is the fairer test, and it is one year.
- The archive and the APIs change, so your numbers can differ a little from the video's.

Education only, not financial advice. Nothing here places an order.
"""

# %% Settings: change these and run again
import io
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime
from pathlib import Path

import numpy as np
import polars as pl
import requests
from numba import njit

MAJORS = ("BTC", "ETH", "SOL")
COINS = MAJORS + ("XRP", "DOGE", "BNB", "ADA", "AVAX", "LINK", "LTC")    # the ten-coin basket the in/out rule uses
FIRST = (2020, 1)              # the archive's first month of funding
LAST = (2026, 11)              # keeps the video's sample as new months arrive; None = the last full month
HOLD_OUT = 365                 # days at the end that choose nothing and are read once

PERP_FEE, SPOT_FEE = 0.0005, 0.0010      # taker fees a side, as published for the lowest tier
ONCHAIN_PERP_FEE = 0.00045               # the on-chain venue's
SLIP = {"BTC": 0.0003, "ETH": 0.0003}    # half the spread plus impact, a side
SLIP_OTHER = 0.0006
STAKE_SWAP = 0.0010                      # swapping the coin for its staked token: pool fee and impact, a side

LEVERAGE = 2                   # the short's margin is 1/LEVERAGE of the notional; the spot is paid in full
MAINTENANCE = 0.01             # the margin left when the venue liquidates
RULE = (7, 0.10, 0.10)         # in/out rule: days of trailing funding, get in above (a year), get out below in - gap
GRID = [(k, e, g) for k in (3, 7, 14, 30) for e in (0.0, 0.05, 0.10, 0.20) for g in (0.0, 0.10)]

DAY = 86400
DATA = Path("data")
ARCHIVE = "https://data.binance.vision/data/"          # the exchange's own public archive, published for download
KINDS = {"fund": "futures/um/monthly/fundingRate/{s}/{s}-fundingRate-{y}-{m:02d}.zip",
         "perp": "futures/um/monthly/klines/{s}/1h/{s}-1h-{y}-{m:02d}.zip",
         "spot": "spot/monthly/klines/{s}/1h/{s}-1h-{y}-{m:02d}.zip",
         "mark": "futures/um/monthly/markPriceKlines/{s}/1h/{s}-1h-{y}-{m:02d}.zip"}
ONCHAIN = "https://api.hyperliquid.xyz/info"            # hourly funding since 2023-05
STAKING = "https://kobe.mainnet.jito.network/api/v1/stake_pool_stats"   # what one staked SOL redeems for, daily
BILLS = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DTB3&cosd=2019-12-01"    # the 3-month Treasury bill
WEB = {"User-Agent": "funding-carry-study/1.0"}


# %% Step 1. The data: funding, hourly prices, the staking rate, Treasury bills (all public, no key)
def get(url: str, **kw) -> requests.Response | None:
    """The response, None for a 404 (a month before the coin was listed). Anything else is tried three times."""
    method = kw.pop("method", "GET")
    for wait in (2, 6, 0):
        try:
            r = requests.request(method, url, timeout=60, headers=WEB, **kw)
            if r.status_code == 404:
                return None
            r.raise_for_status()
            return r
        except requests.RequestException:
            if not wait:
                raise
            time.sleep(wait)


def month(kind: str, coin: str, y: int, m: int) -> pl.DataFrame | None:
    """One monthly zip as a table. `t` is in seconds; the archive mixes milliseconds and microseconds."""
    r = get(ARCHIVE + KINDS[kind].format(s=f"{coin}USDT", y=y, m=m))
    if r is None:
        return None
    z = zipfile.ZipFile(io.BytesIO(r.content))
    raw = pl.read_csv(z.read(z.namelist()[0]), has_header=False, infer_schema=False)
    raw = raw.filter(pl.nth(0).str.contains(r"^-?\d"))                   # some months carry a header line
    num = lambda i: pl.nth(i).cast(pl.Float64)  # noqa: E731  (columns by place: time first)
    sec = pl.when(num(0) > 1e14).then(num(0) / 1e6).otherwise(num(0) / 1e3)
    if kind == "fund":
        return raw.select(t=((sec / 3600).round() * 3600).cast(pl.Int64), rate=num(2))
    return raw.select(t=sec.cast(pl.Int64), h=num(2), c=num(4))


def months() -> list[tuple[int, int]]:
    today = date.today()
    y, m = FIRST
    end = LAST or ((today.year, today.month - 1) if today.month > 1 else (today.year - 1, 12))
    out = []
    while (y, m) <= end:
        out.append((y, m))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def keep(path: Path, parts: list) -> None:
    parts = [p for p in parts if p is not None and len(p)]
    if not parts:
        raise SystemExit(f"nothing came back for {path.stem}")
    pl.concat(parts).unique("t", keep="last").sort("t").write_parquet(path)


def download() -> None:
    DATA.mkdir(exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        for coin in COINS:
            for kind in KINDS:
                path = DATA / f"{kind}_{coin}.parquet"
                if path.exists() or (kind == "mark" and coin not in MAJORS):
                    continue
                keep(path, list(pool.map(lambda ym: month(kind, coin, *ym), months())))
                print(f"  {path.stem}: {pl.scan_parquet(path).select(pl.len()).collect().item():,} rows")
    path = DATA / "onchain_SOL.parquet"
    if not path.exists():       # 500 hours a call, oldest first
        rows, start = [], int(datetime(2023, 5, 1, tzinfo=UTC).timestamp() * 1000)
        while True:
            page = get(ONCHAIN, method="POST", json={"type": "fundingHistory", "coin": "SOL", "startTime": start}).json()
            rows += [(round(x["time"] / 3.6e6) * 3600, float(x["fundingRate"]), float(x["premium"])) for x in page]
            if len(page) < 500:
                break
            start = page[-1]["time"] + 1
            time.sleep(1.5)
        keep(path, [pl.DataFrame(rows, schema=["t", "rate", "premium"], orient="row")])
        print(f"  {path.stem}: {len(rows):,} rows")
    path = DATA / "staked_SOL.parquet"
    if not path.exists():       # the pool's SOL divided by its tokens: what one token redeems for
        now = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        j = get(STAKING, method="POST", json={"bucket_type": "Daily", "sort_by": {"field": "BlockTime", "order": "Asc"},
                                              "range_filter": {"start": "2023-01-01T00:00:00Z", "end": now}}).json()
        side = lambda k, name: pl.DataFrame({"t": [int(datetime.fromisoformat(x["date"].replace("Z", "+00:00")).timestamp())  # noqa: E731
                                                   // DAY * DAY for x in j[k]], name: [float(x["data"]) for x in j[k]]})
        both = side("tvl", "sol").unique("t", keep="last").join(side("supply", "tokens").unique("t", keep="last"), on="t")
        keep(path, [both.filter(pl.col("tokens") > 0).select("t", ratio=pl.col("sol") / 1e9 / pl.col("tokens"))])
    path = DATA / "bills.parquet"
    if not path.exists():
        raw = pl.read_csv(get(BILLS).content, has_header=True, infer_schema=False)
        raw = raw.select(t=pl.nth(0).str.to_date().cast(pl.Datetime("ms", "UTC")).dt.epoch("s"),
                         rate=pl.nth(1).cast(pl.Float64, strict=False) / 100).drop_nulls()
        keep(path, [raw])


# %% Step 2. Daily tables. A position for day d is decided on data through d-1 and earns day d
def by_day(frame: pl.LazyFrame, **cols) -> pl.LazyFrame:
    return frame.sort("t").group_by(day=pl.col("t") // DAY, maintain_order=True).agg(**cols)


def funding(names: dict) -> pl.LazyFrame:
    """day, coin, fund: the funding paid to shorts each UTC day. The first and last days may be partial: dropped."""
    f = pl.concat([by_day(pl.scan_parquet(DATA / f"{stem}.parquet"), fund=pl.col("rate").sum())
                  .with_columns(coin=pl.lit(coin)) for coin, stem in names.items()])
    return f.filter((pl.col("day") > pl.col("day").min()) & (pl.col("day") < pl.col("day").max()))


def spot_days(coin: str) -> pl.LazyFrame:
    return by_day(pl.scan_parquet(DATA / f"spot_{coin}.parquet"), spot=pl.col("c").last())


def hours(coin: str) -> pl.LazyFrame:
    """The hours both the spot and the perpetual traded, with the mark price beside them where there is one."""
    h = pl.scan_parquet(DATA / f"spot_{coin}.parquet").join(pl.scan_parquet(DATA / f"perp_{coin}.parquet"), on="t", suffix="_p")
    if (DATA / f"mark_{coin}.parquet").exists():
        h = h.join(pl.scan_parquet(DATA / f"mark_{coin}.parquet"), on="t", how="left", suffix="_m")
    return h.sort("t")


def coin_days(fund: pl.LazyFrame, coin: str, basis: pl.LazyFrame) -> pl.DataFrame:
    """One coin's days: `gross` is what the hedge earns before costs, the funding plus the basis it gives back
    (perp/spot - 1 at the close, yesterday's minus today's); `spot` is the price the re-hedge watches."""
    return (fund.filter(pl.col("coin") == coin).join(basis, on="day", how="left").join(spot_days(coin), on="day", how="left")
            .sort("day").with_columns(pl.col("basis", "spot").forward_fill())
            .with_columns(gross=pl.col("fund") + (pl.col("basis").shift(1) - pl.col("basis")).fill_null(0.0))
            .collect())


def exchange_days(fund: pl.LazyFrame, coin: str) -> pl.DataFrame:
    return coin_days(fund, coin, by_day(hours(coin), basis=(pl.col("c_p") / pl.col("c") - 1).last()))


# %% Step 3. The hedge, with costs
def liquidation_move(leverage: float) -> float:
    """The rally that liquidates a short opened with margin 1/leverage of its notional."""
    return (1 / leverage - MAINTENANCE) / (1 + MAINTENANCE)


def side_cost(coin: str, perp_fee: float = PERP_FEE, spot_leg: float | None = None) -> float:
    """One side of the hedge: a perpetual trade and a spot trade (or the swap into the staked token)."""
    slip = SLIP.get(coin, SLIP_OTHER)
    return perp_fee + slip + (SPOT_FEE + slip if spot_leg is None else spot_leg)


@njit(cache=True)
def hedge(gross, pos, px, cost, band):
    """Each day's return on notional, after costs, and the costs. `cost` is paid on every unit opened or closed,
    and on the notional re-hedged once the price has moved more than `band` since the hedge was last squared."""
    n = len(gross)
    net, paid = np.zeros(n), np.zeros(n)
    prev, ref = 0.0, np.nan
    for i in range(n):
        fee = abs(pos[i] - prev) * cost
        if pos[i] != 0.0 and np.isfinite(px[i]):
            if np.isnan(ref) or prev == 0.0:
                ref = px[i]
            elif abs(px[i] / ref - 1) > band:
                fee += abs(px[i] / ref - 1) * cost * pos[i]
                ref = px[i]
        if pos[i] == 0.0:
            ref = np.nan
        paid[i] = fee
        net[i] = pos[i] * gross[i] - fee
        prev = pos[i]
    return net, paid


@njit(cache=True)
def in_or_out(trail, enter, gap):
    """1 on the days the trailing funding (through yesterday) is above `enter`; once in, out below enter - gap."""
    out, on = np.zeros(len(trail)), False
    for i in range(len(trail)):
        on = np.isfinite(trail[i]) and trail[i] > (enter - gap if on else enter)
        out[i] = on
    return out


def run(d: pl.DataFrame, cost: float, rule: tuple | None = None, extra: str | None = None) -> pl.DataFrame:
    """day, before, after: one coin's hedge, always held or held by the in/out rule. `extra` adds a column to gross."""
    gross = d["gross"].to_numpy() + (d[extra].to_numpy() if extra else 0.0)
    pos = np.ones(len(d))
    if rule:
        k, enter, gap = rule
        trail = d.select((pl.col("fund").rolling_mean(k).shift(1) * 365).fill_null(np.nan))
        pos = in_or_out(trail.to_series().to_numpy(), enter, gap)
    net, _ = hedge(gross, pos, d["spot"].fill_null(np.nan).to_numpy(), cost, 0.5 * liquidation_move(LEVERAGE))
    return pl.DataFrame({"day": d["day"], "before": pos * gross, "after": net, "held": pos})


def pooled(parts: list) -> pl.DataFrame:
    """Equal weights across the coins that have a row that day."""
    return (pl.concat(parts).lazy().group_by("day").agg(pl.col("before", "after", "held").mean()).sort("day").collect())


# %% Step 4. Liquidation: the days a short left alone would have been closed by the venue
def liquidation_days(coin: str, hours_alone: int, leverage: float) -> tuple[int, float]:
    """On the hourly mark price (the price that liquidates): the days on which a short with fresh margin at some
    hour would have been liquidated within `hours_alone`, and the worst rise over that stretch."""
    h = hours(coin).drop_nulls(["h_m", "c_m"]).select("t", "h_m", "c_m").collect()
    high, close, t = h["h_m"].to_numpy(), h["c_m"].to_numpy(), h["t"].to_numpy()
    ahead = np.concatenate([high[1:], np.full(hours_alone, -np.inf)])
    rise = np.lib.stride_tricks.sliding_window_view(ahead, hours_alone).max(axis=1)[:len(close) - 1] / close[:-1] - 1
    return len(np.unique(t[:-1][rise >= liquidation_move(leverage)] // DAY)), float(rise.max())


# %% Step 5. The backtest
def yearly(x: np.ndarray) -> float:
    return 100 * x.mean() * 365 if len(x) else float("nan")


def report(name: str, r: pl.DataFrame, start: int, on_capital: float) -> None:
    after, late = r["after"].to_numpy(), r.filter(pl.col("day") >= start)["after"].to_numpy()
    path = np.cumsum(after)
    print(f"{name:42}{yearly(r['before'].to_numpy()):>+8.1f}%{yearly(after):>+8.1f}%{yearly(late):>+10.1f}%"
          f"{on_capital * yearly(late):>+12.1f}%{100 * on_capital * (path - np.maximum.accumulate(path)).min():>+11.1f}%"
          f"{100 * r['held'].mean():>7.0f}%")


def main() -> pl.DataFrame:
    download()
    fund = funding({c: f"fund_{c}" for c in COINS})
    end = fund.select(pl.col("day").max()).collect().item()
    start = end - HOLD_OUT + 1                                    # the first held-out day
    days = {c: exchange_days(fund, c) for c in COINS}
    on_capital = 1 / (1 + 1 / LEVERAGE)                           # spot in full plus margin: a yield on notional shrinks

    plain = pooled([run(days[c], side_cost(c)) for c in MAJORS])
    rule = pooled([run(days[c], side_cost(c), RULE) for c in COINS])
    early = lambda r: r.filter(pl.col("day") < start)["after"].mean()  # noqa: E731
    grid = {g: pooled([run(days[c], side_cost(c), g) for c in COINS]) for g in GRID}
    best = max(grid, key=lambda g: early(grid[g]))                # chosen on the earlier years only

    # the staked version: SOL earning its staking yield, under a short on the on-chain venue's perpetual
    chain = funding({"SOL": "onchain_SOL"})
    premium = by_day(pl.scan_parquet(DATA / "onchain_SOL.parquet"), basis=pl.col("premium").last())
    stake = (pl.scan_parquet(DATA / "staked_SOL.parquet").sort("t")
             .select(day=pl.col("t") // DAY, stake=pl.col("ratio").log().diff()).drop_nulls())
    staked_days = coin_days(chain, "SOL", premium).lazy().join(stake, on="day").filter(pl.col("day") <= end).sort("day").collect()
    staked = run(staked_days, side_cost("SOL", ONCHAIN_PERP_FEE, STAKE_SWAP), extra="stake")

    bills = (pl.scan_parquet(DATA / "bills.parquet").select(day=pl.col("t") // DAY, bills=pl.col("rate")).sort("day").collect())
    out = (plain.select("day", plain_before="before", plain_after="after")
           .join(rule.select("day", rule_after="after"), on="day", how="left")
           .join(staked.select("day", staked_after="after", staked_on=pl.lit(1)), on="day", how="left")
           .join_asof(bills, on="day").with_columns(pl.col("rule_after", "staked_after", "staked_on", "bills").fill_null(0)))
    ymd = pl.from_epoch(pl.col("day") * DAY, time_unit="s").dt.strftime("%Y%m%d").cast(pl.Int64)
    out = out.select(ymd.alias("date"),                           # in this order: polars puts keyword columns last
                     *[(pl.col(c) * 100).alias(c) for c in ("plain_before", "plain_after", "rule_after", "staked_after")],
                     pl.col("staked_on"), (pl.col("bills") * 100).alias("bills"))
    out.write_csv("daily.csv")
    np.savetxt("carry_days.csv", out.to_numpy(), fmt=["%d", "%.5f", "%.5f", "%.5f", "%.5f", "%d", "%.2f"], delimiter=",")

    iso = lambda d: datetime.fromtimestamp(d * DAY, UTC).strftime("%Y-%m-%d")  # noqa: E731
    print(f"\n{len(plain):,} days, {iso(plain['day'][0])} to {iso(end)}; held out from {iso(start)}. A year, on notional:\n")
    print(f"{'':42}{'before':>9}{'after':>9}{'held-out':>11}{'held-out':>13}{'worst fall':>12}{'time':>8}")
    print(f"{'':42}{'costs':>9}{'costs':>9}{'after':>11}{'on capital':>13}{'on capital':>12}{'held':>8}")
    report("the plain hedge (BTC, ETH, SOL)", plain, start, on_capital)
    for c in MAJORS:
        report(f"   {c} alone", run(days[c], side_cost(c)), start, on_capital)
    report(f"held when {RULE[0]}-day funding is above {RULE[1]:.0%}", rule, start, on_capital)
    report(f"   best of {len(GRID)} on the earlier years {best}", grid[best], start, on_capital)
    report("staked SOL under the short (from 2023)", staked, start, on_capital)
    late = out.filter(pl.col("date") >= int(iso(start).replace("-", "")))
    print(f"{'3-month Treasury bills':42}{'':>9}{out['bills'].mean():>+8.1f}%{late['bills'].mean():>+10.1f}%{late['bills'].mean():>+12.1f}%")

    print("\nthe plain hedge by year, after costs, with bills beside it:")
    for (year,), g in out.group_by(pl.col("date") // 10000, maintain_order=True):
        print(f"  {year}  {365 * g['plain_after'].mean():>+6.1f}%   bills {g['bills'].mean():.1f}%")

    print(f"\ndays a {LEVERAGE}x short left alone would have been liquidated (it liquidates at "
          f"{liquidation_move(LEVERAGE):+.1%}; the hedge re-squares at half that):")
    for c in MAJORS:
        (d24, worst24), (d72, worst72) = liquidation_days(c, 24, LEVERAGE), liquidation_days(c, 72, LEVERAGE)
        print(f"  {c}: {d24} days if nobody looks for 24 hours (worst rise {worst24:+.1%}), {d72} for 72 hours ({worst72:+.1%})")
    # What would bring it back? The yield is the funding, and the funding fell. Is there a signal for when it
    # returns? Add a column in coin_days(), turn it into a position like in_or_out() does, and read the held-out
    # column last. Every day before it has already been used to choose.
    return out


if __name__ == "__main__":
    main()
