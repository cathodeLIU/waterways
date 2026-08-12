"""Build compact freshwater monitoring-coverage grids for the story map."""

import csv
import json
import statistics
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "LPI 2016. Living Planet Index database/LPD_2024_public.csv"
OUTPUT = ROOT / "public/data/lpd-freshwater-grid.json"
YEARS = [str(year) for year in range(1970, 2021)]


def present(value: str) -> bool:
    return value not in {"", "NULL"}


def group_name(class_name: str) -> str:
    if class_name in {"Actinopteri", "Petromyzonti", "Dipneusti", "Elasmobranchii"}:
        return "fish"
    if class_name == "Aves":
        return "birds"
    return "other"


with SOURCE.open(encoding="utf-8-sig", newline="") as source_file:
    rows = list(csv.DictReader(source_file))

eligible = [
    row for row in rows
    if row["System"] == "Freshwater"
    and row["Included in LPR2024"] == "1"
    and row["Replicate"] == "0"
    and sum(present(row[year]) for year in YEARS) >= 2
]
specific = [row for row in eligible if row["Specific_location"] == "1"]

cells = defaultdict(lambda: {
    "records": 0,
    "species": set(),
    "longRecords": 0,
    "lastYears": [],
    "fish": 0,
    "birds": 0,
    "other": 0,
})

for row in specific:
    lon = float(row["Longitude"])
    lat = float(row["Latitude"])
    # Five-degree cells communicate coverage without overstating coordinate precision.
    cell_lon = int((lon + 180) // 5) * 5 - 180
    cell_lat = int((lat + 90) // 5) * 5 - 90
    values = cells[(cell_lon, cell_lat)]
    observed = [int(year) for year in YEARS if present(row[year])]
    values["records"] += 1
    values["species"].add(row["Binomial"])
    values["longRecords"] += int(max(observed) - min(observed) >= 10)
    values["lastYears"].append(max(observed))
    values[group_name(row["Class"])] += 1

payload = {
    "metadata": {
        "eligibleRecords": len(eligible),
        "specificLocationRecords": len(specific),
        "excludedAreaMidpoints": len(eligible) - len(specific),
        "uniqueSpecies": len({row["Binomial"] for row in specific}),
        "gridSizeDegrees": 5,
        "filters": "Freshwater; Included in LPR2024=1; Replicate=0; at least two observations during 1970-2020",
    },
    "cells": [
        {
            "lon": lon,
            "lat": lat,
            "records": values["records"],
            "species": len(values["species"]),
            "longRecords": values["longRecords"],
            "medianLastYear": round(statistics.median(values["lastYears"])),
            "fish": values["fish"],
            "birds": values["birds"],
            "other": values["other"],
        }
        for (lon, lat), values in sorted(cells.items())
    ],
}

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(json.dumps(payload["metadata"], ensure_ascii=False, indent=2))
print(f"cells: {len(payload['cells'])}; output: {OUTPUT}")
