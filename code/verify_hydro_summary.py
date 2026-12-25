"""Verify arithmetic and internal consistency of the hydropower summary tables."""
import csv
from decimal import Decimal as D
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def read(name):
    with (ROOT / name).open(encoding="utf-8", newline="") as source:
        return list(csv.reader(source))

def d(value):
    return D(value.replace(",","").replace("−","-").replace("+",""))

checks=0
def close(got, expected, tolerance=D("0")):
    global checks
    assert abs(got-expected)<=tolerance, (got,expected,tolerance)
    checks+=1

panel=read("hydro_operating_panel.csv")
for column in (1,3):
    close(sum(d(row[column]) for row in panel[1:-1]), d(panel[-1][column]))
close(D(312)/D(5484),D("0.0569"),D(".00001"))

july=read("hydro_july_revenue.csv")
for col in (2,3,4):
    # Totals use the source study's unrounded calculations.
    close(sum(d(row[col]) for row in july[1:-1]),d(july[-1][col]),D(".04"))
close(d(july[-1][4]),D("111.68"))

claims=read("hydro_teesta_claims.csv")
for row in claims[1:]:
    close(d(row[1])-d(row[2])-d(row[3]),d(row[4]))
for col in range(1,5):
    close(sum(d(row[col]) for row in claims[1:-1]),d(claims[-1][col]))
close(D("429.55")-D("150.00")-D("42.87"),D("236.68"))
close(D("517.02")+D("488.08"),D("1005.10"))

clocks=read("hydro_issuer_clocks.csv")
for col in (2,3,4):
    close(sum(d(row[col]) for row in clocks[1:-1])/D(6),d(clocks[-1][col]),D(".001"))
next_returns=sorted(d(row[4]) for row in clocks[1:-1])
close((next_returns[2]+next_returns[3])/D(2),D("-.29"),D(".005"))
leave_out=[(sum(next_returns)-value)/D(5) for value in next_returns]
close(min(leave_out),D("-.79"),D(".005"))
close(max(leave_out),D(".31"),D(".005"))

cause=read("hydro_outage_cause_check.csv")
for row in cause[1:]:
    close(d(row[2])+d(row[3]),d(row[1]))

weighted={r[0]: tuple(d(v) for v in r[1:]) for r in read("hydro_weighting.csv")[1:]}
earlier=weighted["Earlier ensemble"]
expanded=weighted["Expanded ensemble"]
station=weighted["Station and region"]
assert expanded[0] < earlier[0] and expanded[1] < earlier[1] and expanded[2] > earlier[2]
assert all(s < x and s < y for s,x,y in zip(station,earlier,expanded))
print(f"Verified {checks} numeric identities and both weighting-order checks.")
print("These checks do not re-estimate the hydropower models or issuer returns.")
