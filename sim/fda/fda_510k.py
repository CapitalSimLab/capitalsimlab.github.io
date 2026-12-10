"""The viral FDA clearance trade, start to finish: the idea, the data, the backtest, two filters, the backtest again.

The claim: the FDA's public database shows a small company's 510(k) clearance before its press release does, so buy a
stock under $5 when the record appears and sell the next morning's jump.

    pip install numpy pandas requests yfinance
    python fda_510k.py

The first run downloads everything into ./data (allow about ten minutes); later runs read it from there,
so delete data/clearances.csv and data/prices to refresh them. It writes
trades.csv (one row per trade, to explore) and fda_trades.csv (the same trades as plain numbers, for short programs).

What this backtest cannot see. Read it before trusting a number:
- Only companies listed today, matched by exact name. Failed companies and subsidiaries are missing.
- No source gives the day a past record appeared. The FDA says its database is updated once a week, so we ASSUME
  the first Monday after the decision, holiday or not. If that is wrong, the results are wrong.
- The best trade makes the whole average, and it is shaky. It was bought the morning after a Monday holiday, so it
  needs the record to have been public by then, which nobody can confirm. It was up 64% by that day's close,
  before the company's press release; the rest came overnight, around the release.
- "First in two years" counts a company's first clearance in this data as a first, even if it had one in 2018.
- A 510(k) that is not a "Special" is not always a new device. Filter B only skips the Specials.
- Daily opening prices from one source. A real order in a stock this thin may fill far worse.
- The filters were chosen after seeing the first result, on the same trades. That flatters them.
- openFDA, the SEC's list and Yahoo all change, so your counts can differ a little from the video's.

Education only, not financial advice. Nothing here places an order.
"""

# %% Settings: change these and run again
import json
import os
import re
import time
from datetime import timedelta
from pathlib import Path

import numpy as np
import pandas as pd
import requests
import yfinance as yf

FIRST_YEAR = 2019
LAST_DECISION = "2026-11-23"   # keeps the video's sample as new records arrive; None = everything up to today
MAX_PRICE = 5.00               # dollars, just before we buy
COST = 0.5                     # percent lost to fees and the spread on each side, buying and selling (a guess)
FLAT = 5.0                     # filter A: the stock moved no more than this many percent before we bought
QUIET_DAYS = 730               # filter B: the company's first clearance in this many days

# The SEC asks every script to say who is calling. Put your own name and email here, or in SEC_USER_AGENT.
SEC_USER_AGENT = os.environ.get("SEC_USER_AGENT", "")

DATA = Path("data")


# %% Step 1. The clearances, from openFDA (free, no key)
def clearances() -> pd.DataFrame:
    """Every cleared 510(k) since FIRST_YEAR: the applicant, the decision date and the type of submission."""
    path = DATA / "clearances.csv"
    if not path.exists():
        rows = []
        for year in range(FIRST_YEAR, pd.Timestamp.today().year + 1):
            skip = 0
            while True:
                r = requests.get("https://api.fda.gov/device/510k.json", timeout=60, params={
                    "search": f"decision_date:[{year}0101 TO {year}1231]", "limit": 1000, "skip": skip})
                if r.status_code == 404:      # openFDA's way of saying "no more records"
                    break
                r.raise_for_status()
                page = r.json()["results"]
                rows += [{"k_number": x["k_number"], "applicant": x.get("applicant", ""),
                          "decision": x["decision_date"], "code": x.get("decision_code", ""),
                          "type": x.get("clearance_type", "")} for x in page]
                skip += 1000
                if len(page) < 1000:
                    break
                time.sleep(0.3)
            print(f"  openFDA {year}: {len(rows):,} records so far")
        pd.DataFrame(rows).to_csv(path, index=False)
    f = pd.read_csv(path, dtype=str, keep_default_na=False)
    f = f[f["code"].str.startswith("SE")].drop_duplicates("k_number")     # SE.. = cleared
    f["decision"] = pd.to_datetime(f["decision"]).dt.date
    if LAST_DECISION:
        f = f[f["decision"] <= pd.Timestamp(LAST_DECISION).date()]
    return f


# %% Step 2. Which applicants are listed companies?
LEGAL = re.compile(r"\b(incorporated|inc|corporation|corp|company|co|ltd|limited|llc|plc|holdings?|group|sa|ag|nv|"
                   r"the|de|com)\b")


def plain(name: str) -> str:
    """A company name without capitals, punctuation or legal words, so 'Acme, Inc.' equals 'ACME CORP'."""
    s = re.sub(r"[^a-z0-9 ]", " ", name.lower().replace("&", " and "))
    return " ".join(LEGAL.sub(" ", s).split())


def listed() -> dict:
    """{plain company name: ticker} from the SEC's list. A name that two companies share is left out."""
    path = DATA / "company_tickers.json"
    if not path.exists():
        if "@" not in SEC_USER_AGENT:
            raise SystemExit("The SEC wants to know who is calling: set SEC_USER_AGENT to 'Your Name you@example.com'.")
        r = requests.get("https://www.sec.gov/files/company_tickers.json", timeout=60,
                         headers={"User-Agent": SEC_USER_AGENT})
        r.raise_for_status()
        path.write_text(r.text, encoding="utf-8")
    sec = pd.DataFrame(json.loads(path.read_text(encoding="utf-8")).values())
    sec["name"] = sec["title"].map(plain)
    sec = sec[sec["name"] != ""]
    one_owner = sec.groupby("name")["cik_str"].transform("nunique") == 1
    return sec[one_owner].drop_duplicates("name").set_index("name")["ticker"].str.upper().to_dict()


def events(f: pd.DataFrame, names: dict) -> pd.DataFrame:
    """One row per company and decision day, with what filter B needs."""
    f = f.assign(ticker=f["applicant"].map(lambda a: names.get(plain(a)))).dropna(subset=["ticker"])
    f["not_special"] = f["type"].str.lower() != "special"    # "Special" = a change to the maker's own cleared device
    f = f.groupby(["ticker", "decision"], as_index=False)["not_special"].max()
    gap = pd.to_datetime(f["decision"]).groupby(f["ticker"]).diff().dt.days
    f["first_in_2y"] = gap.isna() | (gap > QUIET_DAYS)      # a company's first row in the data counts as a first
    return f


# %% Step 3. Daily prices, from Yahoo through yfinance (for your own research: check Yahoo's terms)
def prices(ticker: str) -> pd.DataFrame:
    """Daily open and close, adjusted for splits, and `traded`: the close as it was really quoted that day."""
    path = DATA / "prices" / f"{ticker}.csv"
    if not path.exists():
        b = yf.Ticker(ticker.replace(".", "-")).history(start=f"{FIRST_YEAR - 1}-12-01", auto_adjust=False)
        if b.empty:
            return pd.DataFrame()                           # not saved: the next run asks again
        b = b[["Open", "Close", "Stock Splits"]].set_axis(["open", "close", "split"], axis=1)
        b.index = pd.Index(b.index.date, name="day")
        b.to_csv(path)
        time.sleep(0.2)
    b = pd.read_csv(path, index_col="day")
    b.index = pd.to_datetime(b.index).date
    # A later 1-for-10 reverse split makes an old $0.50 close read $5.00 today. Undo every split that came after.
    ratio = b["split"].replace(0, 1.0).fillna(1.0)
    b["traded"] = b["close"] * (ratio[::-1].cumprod()[::-1] / ratio)
    return b.dropna(subset=["open", "close"])


# %% Step 4. The trades: buy the open after the first Monday after the decision, sell the next open
def trades(ev: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for ticker, group in ev.groupby("ticker"):
        b = prices(ticker)
        if b.empty:
            print(f"  no prices for {ticker}")
            continue
        days, opens, closes, traded = np.array(b.index), b["open"].values, b["close"].values, b["traded"].values
        for e in group.itertuples():
            monday = e.decision + timedelta(days=7 - e.decision.weekday())
            known = np.searchsorted(days, e.decision)               # the decision day, or the next trading day
            buy = np.searchsorted(days, monday, side="right")       # the first trading day after that Monday
            if not 0 < known < buy < len(days) - 1 or (days[buy] - e.decision).days > 14:
                continue
            if traded[buy - 1] >= MAX_PRICE:
                continue
            rows.append({"ticker": ticker, "decision": e.decision, "bought": days[buy], "sold": days[buy + 1],
                         "price": traded[buy - 1],
                         "gross": 100 * (opens[buy + 1] / opens[buy] - 1),
                         "moved_before": 100 * (opens[buy] / closes[known] - 1),
                         "not_special": e.not_special, "first_in_2y": e.first_in_2y})
    t = pd.DataFrame(rows).sort_values(["decision", "ticker"], ignore_index=True)
    t["net"] = t["gross"] - 2 * COST
    return t


# %% Step 5. The backtest. The last column is the one to watch
def report(name: str, t: pd.DataFrame) -> None:
    r = np.sort(t["net"].values)
    if len(r) < 2:
        print(f"{name:34}{len(r):>7}   too few trades")
        return
    print(f"{name:34}{len(r):>7}{r.mean():>+9.1f}%{np.median(r):>+9.1f}%{100 * (r > 0).mean():>8.0f}%"
          f"{r[:-1].mean():>+15.1f}%")


def main() -> pd.DataFrame:
    (DATA / "prices").mkdir(parents=True, exist_ok=True)
    f = clearances()
    ev = events(f, listed())
    print(f"{len(f):,} clearances, {len(ev):,} of them decision days of {ev['ticker'].nunique()} listed companies")
    t = trades(ev)
    t.to_csv("trades.csv", index=False)
    np.savetxt("fda_trades.csv", t[["gross", "moved_before", "not_special", "first_in_2y"]].astype(float).values,
               fmt=["%.4f", "%.4f", "%d", "%d"], delimiter=",")

    flat = t["moved_before"].abs() <= FLAT
    fresh = t["not_special"] & t["first_in_2y"]
    print(f"\n{'after costs':34}{'trades':>7}{'mean':>10}{'median':>10}{'won':>9}{'without best':>16}")
    report("the viral rule", t)
    report("A: barely moved yet", t[flat])
    report("B: no Specials, first in 2 years", t[fresh])
    # What would you add next? A model? More signals to score each clearance? Add a column in trades(), filter on it
    # here, and look at the last column first. Better: get more years
    # of clearances first. Every trade here was already used to choose the filters, so none is left for a fair test.
    return t


if __name__ == "__main__":
    main()
