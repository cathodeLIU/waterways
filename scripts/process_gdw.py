"""Create a compact, auditable GDW summary for browser visualisations."""

import csv
import json
from collections import Counter, defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/source/gdw/GDW_v1_0_shp/GDW_barriers_v1_0.txt"
OUTPUT = ROOT / "public/data/gdw-summary.json"


def valid(value: str) -> bool:
    return value.strip() not in {"", "-99", "-99.0", "-99.000000000000000"}


def quality_number(value: str) -> int:
    try:
        return int(value.split(":", 1)[0])
    except (ValueError, IndexError):
        return 9


with SOURCE.open(encoding="utf-8-sig", newline="") as source_file:
    rows = list(csv.DictReader(source_file))

# The public map uses Verified, Good and Fair records. Poor and Unreliable
# records remain counted in metadata but are excluded from spatial summaries.
mapped_rows = [row for row in rows if quality_number(row["QUALITY"]) <= 3]

grid = defaultdict(lambda: {"count": 0, "knownYear": 0, "instream": 0})
country_counts = Counter()
year_counts = Counter()

for row in mapped_rows:
    lon = float(row["LONG_RIV"])
    lat = float(row["LAT_RIV"])
    # Two-degree cells keep the browser payload small and avoid implying that
    # river-snapped coordinates are exact dam locations.
    cell_lon = int((lon + 180) // 2) * 2 - 180
    cell_lat = int((lat + 90) // 2) * 2 - 90
    cell = grid[(cell_lon, cell_lat)]
    cell["count"] += 1
    cell["instream"] += int(row["INSTREAM"] == "Instream")

    country_counts[row["COUNTRY"] or "Unknown"] += 1
    if valid(row["YEAR_DAM"]):
        year = int(float(row["YEAR_DAM"]))
        if 1000 <= year <= 2024:
            year_counts[year] += 1
            cell["knownYear"] += 1

payload = {
    "metadata": {
        "title": "Global Dam Watch v1.0 barriers",
        "sourceRecords": len(rows),
        "mappedRecords": len(mapped_rows),
        "excludedLowQuality": len(rows) - len(mapped_rows),
        "recordsWithConstructionYear": sum(valid(row["YEAR_DAM"]) for row in rows),
        "recordsWithActualDamCoordinates": sum(
            valid(row["LONG_DAM"]) and valid(row["LAT_DAM"]) for row in rows
        ),
        "coordinateNote": "Grid cells use LONG_RIV/LAT_RIV: locations snapped to HydroSHEDS river segments.",
        "qualityIncluded": ["1: Verified", "2: Good", "3: Fair"],
    },
    "grid": [
        {"lon": lon, "lat": lat, **values}
        for (lon, lat), values in sorted(grid.items())
    ],
    "countries": [
        {"country": country, "count": count}
        for country, count in country_counts.most_common()
    ],
    "constructionByYear": [
        {"year": year, "count": year_counts[year]}
        for year in sorted(year_counts)
    ],
}

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(json.dumps(payload["metadata"], ensure_ascii=False, indent=2))
print(f"grid cells: {len(payload['grid'])}; output: {OUTPUT}")
