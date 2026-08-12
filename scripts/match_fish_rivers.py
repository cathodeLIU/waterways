"""Match freshwater fish population trends to nearest FFR river reaches.

The trend is an independent, transparent descriptive measure: an OLS slope on
log abundance using every positive observation from 1970-2020. It is not the
official weighted Living Planet Index.
"""

import csv
import json
import math
from collections import defaultdict
from pathlib import Path

import numpy as np
import pyogrio
from shapely import STRtree
from shapely.geometry import Point
from shapely.ops import nearest_points


ROOT = Path(__file__).resolve().parents[1]
LPD = ROOT.parent / "LPI 2016. Living Planet Index database/LPD_2024_public.csv"
GDB = Path("/tmp/ffr_extract/Mapping the worlds free-flowing rivers_Data_Geodatabase/FFR_river_network.gdb")
OUTPUT = ROOT / "public/data/fish-river-matches.json"
YEARS = [str(year) for year in range(1970, 2021)]
FISH_CLASSES = {"Actinopteri", "Petromyzonti", "Dipneusti", "Elasmobranchii"}


def present(value: str) -> bool:
    return value not in {"", "NULL"}


def haversine_km(lon1, lat1, lon2, lat2):
    radius = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(a))


def trend_for(row):
    observed = [(int(year), float(row[year])) for year in YEARS if present(row[year]) and float(row[year]) > 0]
    if len(observed) < 2:
        return None
    x = np.array([item[0] for item in observed], dtype=float)
    y = np.log(np.array([item[1] for item in observed], dtype=float))
    slope = float(np.polyfit(x, y, 1)[0])
    annual_percent = (math.exp(slope) - 1) * 100
    category = "decline" if annual_percent < -1 else "increase" if annual_percent > 1 else "stable"
    return {
        "annual": round(annual_percent, 2),
        "category": category,
        "first": observed[0][0],
        "last": observed[-1][0],
        "observations": len(observed),
    }


with LPD.open(encoding="utf-8-sig", newline="") as source_file:
    raw = list(csv.DictReader(source_file))

fish = []
for row in raw:
    if not (
        row["System"] == "Freshwater"
        and row["Class"] in FISH_CLASSES
        and row["Included in LPR2024"] == "1"
        and row["Replicate"] == "0"
        and row["Specific_location"] == "1"
    ):
        continue
    trend = trend_for(row)
    if trend:
        fish.append((row, trend))

cells = defaultdict(list)
for row, trend in fish:
    lon, lat = float(row["Longitude"]), float(row["Latitude"])
    cells[(math.floor(lon / 10) * 10, math.floor(lat / 10) * 10)].append((row, trend))

matches = []
for cell_number, ((cell_lon, cell_lat), records) in enumerate(cells.items(), start=1):
    # One-degree padding captures nearby river reaches without loading the full
    # 8.5-million-reach geometry layer into memory.
    bbox = (max(-180, cell_lon - 1), max(-90, cell_lat - 1), min(180, cell_lon + 11), min(90, cell_lat + 11))
    reaches = pyogrio.read_dataframe(
        GDB,
        layer="FFR_river_network_v1",
        columns=["REACH_ID", "BB_NAME", "CSI", "DOR", "DOF", "CSI_FF2", "DIS_AV_CMS"],
        bbox=bbox,
    )
    if reaches.empty:
        continue
    geometries = list(reaches.geometry)
    tree = STRtree(geometries)
    for row, trend in records:
        lon, lat = float(row["Longitude"]), float(row["Latitude"])
        point = Point(lon, lat)
        nearest_index = int(tree.nearest(point))
        reach = reaches.iloc[nearest_index]
        nearest_on_reach = nearest_points(point, reach.geometry)[1]
        distance = haversine_km(lon, lat, nearest_on_reach.x, nearest_on_reach.y)
        # Twenty-five kilometres accommodates coordinate rounding and large
        # monitored areas while rejecting clearly implausible river matches.
        if distance > 25:
            continue
        status = {1: "free", 2: "good", 3: "impacted"}.get(int(reach.CSI_FF2), "unknown")
        matches.append({
            "id": int(row["ID"]), "species": row["Binomial"].replace("_", " "), "common": row["Common_name"],
            "region": row["Region"], "country": row["Country"], "lon": round(lon, 4), "lat": round(lat, 4),
            **trend, "distanceKm": round(distance, 1), "reachId": int(reach.REACH_ID),
            "river": reach.BB_NAME or "未命名河流", "csi": round(float(reach.CSI), 1),
            "dor": round(float(reach.DOR), 1), "dof": round(float(reach.DOF), 1),
            "status": status, "flow": round(float(reach.DIS_AV_CMS), 1),
        })
    print(f"cell {cell_number}/{len(cells)}: matches {len(matches)}")


def summary(rows):
    if not rows:
        return {"records": 0}
    trends = sorted(row["annual"] for row in rows)
    return {
        "records": len(rows), "species": len({row["species"] for row in rows}),
        "declining": sum(row["category"] == "decline" for row in rows),
        "stable": sum(row["category"] == "stable" for row in rows),
        "increasing": sum(row["category"] == "increase" for row in rows),
        "medianAnnual": round(float(np.median(trends)), 2),
    }

payload = {
    "metadata": {
        "candidateSeries": len(fish), "matchedWithin25Km": len(matches),
        "unmatched": len(fish) - len(matches), "matchThresholdKm": 25,
        "trendMethod": "OLS slope of log-positive abundance values, 1970-2020",
        "trendCategories": "decline < -1%/year; stable -1% to 1%; increase > 1%/year",
    },
    "summary": {
        "all": summary(matches),
        "free": summary([row for row in matches if row["status"] == "free"]),
        "good": summary([row for row in matches if row["status"] == "good"]),
        "impacted": summary([row for row in matches if row["status"] == "impacted"]),
    },
    "points": matches,
}
OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(json.dumps(payload["metadata"], ensure_ascii=False, indent=2))
print(json.dumps(payload["summary"], ensure_ascii=False, indent=2))
