"""Extract a compact major-river connectivity layer from the global FFR geodatabase."""

import json
from pathlib import Path

import pyogrio


ROOT = Path(__file__).resolve().parents[1]
GDB = Path("/tmp/ffr_extract/Mapping the worlds free-flowing rivers_Data_Geodatabase/FFR_river_network.gdb")
OUTPUT = ROOT / "public/data/ffr-major-rivers.json"


def project(lon: float, lat: float) -> tuple[float, float]:
    return 20 + ((lon + 180) / 360) * 960, 20 + ((90 - lat) / 180) * 470


def path_for_geometry(geometry) -> str:
    if geometry is None:
        return ""
    parts = geometry.geoms if geometry.geom_type == "MultiLineString" else [geometry]
    commands = []
    for part in parts:
        coords = list(part.coords)
        if len(coords) < 2:
            continue
        projected = [project(lon, lat) for lon, lat in coords]
        commands.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in projected))
    return "".join(commands)


# Display layer: major rivers only. The threshold is a cartographic choice, not
# an analytical filter. Geometry is simplified only after selecting the reaches.
major = pyogrio.read_dataframe(
    GDB,
    layer="FFR_river_network_v1",
    columns=["REACH_ID", "BB_NAME", "LENGTH_KM", "DIS_AV_CMS", "CSI", "DOR", "DOF", "CSI_FF2"],
    where="DIS_AV_CMS >= 1000",
)
major["geometry"] = major.geometry.simplify(0.035, preserve_topology=False)


def status_group(row) -> str:
    return {1: "free", 2: "good", 3: "impacted"}.get(int(row.CSI_FF2), "unknown")


def csi_group(row) -> str:
    return "high" if row.CSI >= 95 else "medium" if row.CSI >= 70 else "low"


def dor_group(row) -> str:
    return "low" if row.DOR < 10 else "medium" if row.DOR < 50 else "high"


groupers = {"status": status_group, "csi": csi_group, "dor": dor_group}
paths = {}
for metric, grouper in groupers.items():
    metric_paths = {key: [] for key in {grouper(row) for _, row in major.iterrows()}}
    for _, row in major.iterrows():
        path = path_for_geometry(row.geometry)
        if path:
            metric_paths[grouper(row)].append(path)
    paths[metric] = {key: "".join(value) for key, value in metric_paths.items()}

# A small labelled sample supports hover details without creating tens of
# thousands of interactive SVG elements.
labelled = major[(major.BB_NAME.notna()) & (major.BB_NAME != "")].nlargest(350, "DIS_AV_CMS")
samples = []
for _, row in labelled.iterrows():
    point = row.geometry.interpolate(0.5, normalized=True)
    x, y = project(point.x, point.y)
    samples.append({
        "id": int(row.REACH_ID), "name": row.BB_NAME, "x": round(x, 1), "y": round(y, 1),
        "csi": round(float(row.CSI), 1), "dor": round(float(row.DOR), 1),
        "dof": round(float(row.DOF), 1), "flow": round(float(row.DIS_AV_CMS)),
        "status": status_group(row),
    })

payload = {
    "metadata": {
        "sourceReaches": 8_477_883,
        "displayReaches": len(major),
        "displayThreshold": "Mean annual discharge >= 1000 m3/s",
        "geometrySimplificationDegrees": 0.035,
    },
    "paths": paths,
    "samples": samples,
}
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(json.dumps(payload["metadata"], ensure_ascii=False, indent=2))
print(f"output: {OUTPUT}; size: {OUTPUT.stat().st_size / 1024 / 1024:.1f} MB")
