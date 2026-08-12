"""Attach upstream dam-network metrics to matched LPD fish populations.

Network traversal follows the FFR NOID -> NDOID topology. Distances are sums of
river-reach lengths and should be read as network approximations, not surveyed
distances from the exact monitoring station to a dam wall.
"""

import csv
import json
from collections import deque
from pathlib import Path

import numpy as np
import pyogrio


ROOT = Path(__file__).resolve().parents[1]
GDB = Path("/tmp/ffr_extract/Mapping the worlds free-flowing rivers_Data_Geodatabase/FFR_river_network.gdb")
GDW = ROOT / "data/source/gdw/GDW_v1_0_shp/GDW_barriers_v1_0.txt"
MATCHES = ROOT / "public/data/fish-river-matches.json"
OUTPUT = ROOT / "public/data/fish-river-upstream.json"

print("Reading FFR topology...")
network = pyogrio.read_dataframe(
    GDB,
    layer="FFR_river_network_v1",
    columns=["REACH_ID", "CON_ID", "NOID", "NDOID", "LENGTH_KM"],
    read_geometry=False,
)
reach_id = network.REACH_ID.to_numpy(dtype=np.int64)
continent = network.CON_ID.to_numpy(dtype=np.int64)
noid = network.NOID.to_numpy(dtype=np.int64)
ndoid = network.NDOID.to_numpy(dtype=np.int64)
length = network.LENGTH_KM.to_numpy(dtype=np.float32)
n = len(network)
del network

# Convert each downstream network identifier to its row index. NOID is unique
# within a continent, so the composite key includes CON_ID.
key = continent * 100_000_000 + noid
down_key = continent * 100_000_000 + ndoid
order_key = np.argsort(key)
sorted_key = key[order_key]
positions = np.searchsorted(sorted_key, down_key)
down_index = np.full(n, -1, dtype=np.int32)
valid = (ndoid != 0) & (positions < n)
valid_indices = np.flatnonzero(valid)
matched_positions = positions[valid_indices]
same = sorted_key[matched_positions] == down_key[valid_indices]
down_index[valid_indices[same]] = order_key[matched_positions[same]].astype(np.int32)

# Locate GDW dams on FFR reaches. Use only instream barriers with Fair or better
# quality. Multiple barriers may occupy the same reach.
reach_order = np.argsort(reach_id)
sorted_reach = reach_id[reach_order]
dam_count = np.zeros(n, dtype=np.int32)
known_year_count = np.zeros(n, dtype=np.int32)
earliest_year = np.full(n, 32767, dtype=np.int16)
latest_year = np.zeros(n, dtype=np.int16)

with GDW.open(encoding="utf-8-sig", newline="") as source_file:
    dams = csv.DictReader(source_file)
    for dam in dams:
        if dam["INSTREAM"] != "Instream" or int(dam["QUALITY"].split(":", 1)[0]) > 3:
            continue
        # GDW retains a small number of historical and future records. They
        # should not be counted as currently present upstream barriers.
        if dam["TIMELINE"] in {"Removed", "Destroyed", "Planned", "Under construction", "Replaced", "Subsumed"}:
            continue
        river_value = dam["HYRIV_ID"]
        if river_value in {"", "0", "-99"}:
            continue
        target = int(float(river_value))
        pos = int(np.searchsorted(sorted_reach, target))
        if pos >= n or sorted_reach[pos] != target:
            continue
        idx = int(reach_order[pos])
        dam_count[idx] += 1
        year_value = dam["YEAR_DAM"]
        if year_value not in {"", "-99", "-99.0", "-99.000000000000000"}:
            year = int(float(year_value))
            if 1000 <= year <= 2024:
                known_year_count[idx] += 1
                earliest_year[idx] = min(int(earliest_year[idx]), year)
                latest_year[idx] = max(int(latest_year[idx]), year)

print("Propagating upstream metrics through", n, "reaches...")
indegree = np.zeros(n, dtype=np.int16)
valid_down = down_index >= 0
np.add.at(indegree, down_index[valid_down], 1)
upstream_count = dam_count.copy()
upstream_known_years = known_year_count.copy()
upstream_earliest = earliest_year.copy()
upstream_latest = latest_year.copy()
nearest_distance = np.where(dam_count > 0, 0.0, np.inf).astype(np.float32)

queue = deque(np.flatnonzero(indegree == 0).tolist())
visited = 0
while queue:
    current = queue.popleft()
    visited += 1
    downstream = int(down_index[current])
    if downstream < 0:
        continue
    upstream_count[downstream] += upstream_count[current]
    upstream_known_years[downstream] += upstream_known_years[current]
    upstream_earliest[downstream] = min(upstream_earliest[downstream], upstream_earliest[current])
    upstream_latest[downstream] = max(upstream_latest[downstream], upstream_latest[current])
    candidate_distance = nearest_distance[current] + length[current]
    if candidate_distance < nearest_distance[downstream]:
        nearest_distance[downstream] = candidate_distance
    indegree[downstream] -= 1
    if indegree[downstream] == 0:
        queue.append(downstream)

print("Topology visited:", visited, "of", n)
fish_data = json.loads(MATCHES.read_text(encoding="utf-8"))
enriched = []
for point in fish_data["points"]:
    target = point["reachId"]
    pos = int(np.searchsorted(sorted_reach, target))
    if pos >= n or sorted_reach[pos] != target:
        continue
    idx = int(reach_order[pos])
    count = int(upstream_count[idx])
    point["upstreamDams"] = count
    point["upstreamDamsKnownYear"] = int(upstream_known_years[idx])
    point["nearestUpstreamDamKm"] = None if not np.isfinite(nearest_distance[idx]) else round(float(nearest_distance[idx]), 1)
    point["earliestUpstreamDamYear"] = None if upstream_earliest[idx] == 32767 else int(upstream_earliest[idx])
    point["latestUpstreamDamYear"] = None if upstream_latest[idx] == 0 else int(upstream_latest[idx])
    enriched.append(point)

payload = {
    "metadata": {
        **fish_data["metadata"],
        "topologyVisited": visited,
        "instreamDamRule": "GDW Instream; quality Verified/Good/Fair; excludes Removed, Destroyed, Planned, Under construction, Replaced and Subsumed records",
        "distanceMethod": "Sum of FFR reach lengths to nearest upstream dam; approximate",
    },
    "summary": fish_data["summary"],
    "points": enriched,
}
OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("points:", len(enriched), "with upstream dams:", sum(point["upstreamDams"] > 0 for point in enriched))
print("output:", OUTPUT)
