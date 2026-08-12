"""Prepare freshwater bird monitoring trends and regional summaries from LPD."""
import csv, json, math, statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "LPI 2016. Living Planet Index database/LPD_2024_public.csv"
OUTPUT = ROOT / "public/data/freshwater-birds.json"
YEARS = [str(y) for y in range(1970, 2021)]

def number(value):
    try:
        result = float(value)
        return result if result > 0 else None
    except (ValueError, TypeError):
        return None

def slope(points):
    xs = [x for x, _ in points]; ys = [math.log(y) for _, y in points]
    xm, ym = statistics.mean(xs), statistics.mean(ys)
    den = sum((x-xm)**2 for x in xs)
    if not den: return 0
    beta = sum((x-xm)*(y-ym) for x,y in zip(xs,ys)) / den
    return (math.exp(beta)-1)*100

with SOURCE.open(encoding="utf-8-sig", newline="") as fh:
    rows = list(csv.DictReader(fh))

points=[]; all_trends=[]
for row in rows:
    if not (row["System"]=="Freshwater" and row["Class"]=="Aves" and row["Included in LPR2024"]=="1" and row["Replicate"]=="0"): continue
    values=[(int(y), number(row[y])) for y in YEARS]
    values=[v for v in values if v[1] is not None]
    if len(values)<2: continue
    annual=round(slope(values),2)
    category="decline" if annual < -1 else "increase" if annual > 1 else "stable"
    item={"species":row["Binomial"].replace("_"," "),"common":row["Common_name"],"order":row["Order"],"location":row["Location"],"country":row["Country"],"region":row["Region"],"annual":annual,"category":category,"first":values[0][0],"last":values[-1][0],"observations":len(values),"span":values[-1][0]-values[0][0]}
    all_trends.append(item)
    if row["Specific_location"]=="1":
        try:
            item={**item,"id":len(points),"lat":float(row["Latitude"]),"lon":float(row["Longitude"])}
            points.append(item)
        except ValueError: pass

regions=[]
for region in sorted({x["region"] for x in all_trends}):
    subset=[x for x in all_trends if x["region"]==region]
    regions.append({"region":region,"records":len(subset),"species":len({x["species"] for x in subset}),"declining":sum(x["category"]=="decline" for x in subset),"declineShare":round(100*sum(x["category"]=="decline" for x in subset)/len(subset),1),"medianSpan":round(statistics.median(x["span"] for x in subset),1)})

payload={"metadata":{"records":len(all_trends),"specificRecords":len(points),"species":len({x["species"] for x in all_trends}),"method":"OLS slope of log-positive values, 1970-2020"},"regions":regions,"points":points}
OUTPUT.write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
print(json.dumps(payload["metadata"],ensure_ascii=False)); print(regions)
