"""Fetch Code Red's slow feeds into feeds.json. Each feed fails on its own: the last good value is kept and marked.
Usage: pip install xlrd==2.0.1 && python scripts/fetch_feeds.py feeds.json"""
import csv, datetime as dt, io, json, statistics as st, sys, time, urllib.parse, urllib.request

NOW = dt.datetime.now(dt.timezone.utc)
UA = {"User-Agent": "CodeRed/1.0 (+https://github.com/samuelling/codered)"}
GPR = "https://www.matteoiacoviello.com/"
GDELT = "https://api.gdeltproject.org/api/v2/doc/doc?"
QUERY = "(missile OR airstrike OR sanctions OR cyberattack)"


def get(url, tries=3, wait=10):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read()
        except Exception as e:
            print(f"  try {i + 1}: {e}", file=sys.stderr)
            if i == tries - 1:
                raise
            time.sleep(wait * (i + 1))


def gpr_monthly():
    import xlrd
    book = xlrd.open_workbook(file_contents=get(GPR + "gpr_files/data_gpr_export.xls"))
    s = book.sheet_by_index(0)
    col = s.row_values(0).index("GPR")
    rows = [(s.cell_value(r, 0), s.cell_value(r, col)) for r in range(1, s.nrows)]
    d, v = [x for x in rows if isinstance(x[0], float) and isinstance(x[1], float)][-1]
    return {"gprm": {"value": round(v, 1), "asof": xlrd.xldate_as_datetime(d, book.datemode).strftime("%Y-%m")}}


def gpr_daily():
    """Seven-day means: single days swing with how few articles there are."""
    rows = list(csv.DictReader(io.StringIO(get(GPR + "ai_gpr_files/ai_gpr_data_daily.csv").decode("utf-8-sig"))))[-7:]
    return {k: {"value": round(st.mean(float(r[c]) for r in rows), 1), "asof": rows[-1]["Date"]}
            for k, c in (("thr", "THREATS_GPR_AI"), ("act", "ACTS_GPR_AI"))}


def gdelt_series(mode):
    q = urllib.parse.urlencode({"query": QUERY, "mode": mode, "format": "json", "timespan": "7d"})
    for i in range(3):
        raw = get(GDELT + q, tries=3, wait=20)
        try:
            return json.loads(raw)["timeline"][0]["data"]
        except (ValueError, KeyError, IndexError):
            print("  GDELT said:", raw[:120], file=sys.stderr)
            time.sleep(20 * (i + 1))
    raise RuntimeError("GDELT gave no timeline")


def iso(d):
    return dt.datetime.strptime(d, "%Y%m%dT%H%M%SZ").strftime("%Y-%m-%dT%H:%MZ")


def gdelt_volume():
    """Share of world coverage, last 3 hours, as a z-score against the past week."""
    data = [d for d in gdelt_series("timelinevolraw") if d.get("norm")][:-1]
    share = [d["value"] / d["norm"] for d in data]
    m = [st.mean(share[i - 3:i]) for i in range(3, len(share) + 1)]
    if len(m) < 24:
        raise RuntimeError("too little GDELT history")
    return {"gvol": {"value": round((m[-1] - st.mean(m[:-1])) / (st.stdev(m[:-1]) or 1), 2), "asof": iso(data[-1]["date"])}}


def gdelt_tone():
    data = gdelt_series("timelinetone")[:-1]
    return {"gtone": {"value": round(st.mean(d["value"] for d in data[-3:]), 2), "asof": iso(data[-1]["date"])}}


def main(path):
    try:
        out = json.load(open(path))
    except (OSError, ValueError):
        out = {}
    feeds, stamp = out.get("feeds", {}), NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    good = 0
    for job, ids in ((gpr_monthly, ["gprm"]), (gpr_daily, ["thr", "act"]),
                     (gdelt_volume, ["gvol"]), (gdelt_tone, ["gtone"])):
        try:
            for k, v in job().items():
                feeds[k] = {**v, "fetched": stamp, "ok": True}
                print(k, v["value"], v["asof"])
            good += 1
        except Exception as e:
            print(f"{job.__name__} FAILED: {e}", file=sys.stderr)
            for k in ids:
                if k in feeds:
                    feeds[k]["ok"] = False
        if job is gdelt_volume:
            time.sleep(8)
    if not good:
        sys.exit("every feed failed; keeping the old file")
    json.dump({"run": stamp, "feeds": feeds}, open(path, "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "feeds.json")
