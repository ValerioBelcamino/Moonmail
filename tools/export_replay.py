"""Build the two recorded recoveries for a static host. No model is called."""

import argparse
import json
import shutil
import subprocess
from importlib.metadata import distribution
from pathlib import Path

import relate

from moonmail.inspection import equipment_notes
from moonmail.recordings import QUERIES, recording

ROOT = Path(__file__).resolve().parents[1]


def graph_copy(path):
    """Recreate all node labels, relationships and properties in browser Relate."""
    with relate.connect(str(path), read_only=True) as db:
        nodes = db.execute(
            "MATCH (n) RETURN id(n) AS id, labels(n) AS labels, properties(n) AS props ORDER BY id"
        ).fetchall()
        edges = db.execute(
            "MATCH (a)-[r]->(b) RETURN id(a) AS source, id(b) AS target, "
            "type(r) AS kind, properties(r) AS props ORDER BY id(r)"
        ).fetchall()

    def identifier(name):
        return "`" + name.replace("`", "``") + "`"

    patterns = []
    params = {}
    for node in nodes:
        key = f"n{node['id']}"
        labels = "".join(":" + identifier(label) for label in node["labels"])
        patterns.append(f"({key}{labels} ${key})")
        params[key] = node["props"]
    for index, edge in enumerate(edges):
        kind = identifier(edge["kind"])
        props = ""
        if edge["props"]:
            key = f"r{index}"
            params[key] = edge["props"]
            props = f" ${key}"
        patterns.append(f"(n{edge['source']})-[:{kind}{props}]->(n{edge['target']})")
    return {"create": "CREATE " + ", ".join(patterns), "params": params, "questions": QUERIES}


def export(target):
    viewer = ROOT / "viewer"
    if target.exists() and any(target.iterdir()):
        raise SystemExit("Choose an empty output directory for the replay build.")
    subprocess.run(
        ["npm", "run", "build", "--", "--mode", "replay", "--outDir", str(target)],
        cwd=viewer, check=True,
    )
    episodes = viewer / "public" / "episodes"
    output = target / "episodes"
    output.mkdir()
    for name in ("post", "post-probe"):
        path = episodes / f"{name}.rl"
        shutil.copyfile(path, output / path.name)
        episode = recording(episodes, name)
        graph = graph_copy(path)
        notes = {
            str(event["tick"]): equipment_notes(event["modelInput"])
            for event in episode["events"]
            if event.get("modelInput", {}).get("loading_equipment_by_required_cargo")
        }
        if notes:
            graph["equipment_notes"] = notes
        for filename, data in (
            (f"{name}.json", episode),
            (f"{name}.graph.json", graph),
        ):
            (output / filename).write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    engine = viewer / "node_modules" / "@relate" / "relate-wasm"
    vendor = target / "engine"
    vendor.mkdir()
    for name in ("relate.js", "relate_bg.wasm", "package.json", "README.md"):
        shutil.copyfile(engine / name, vendor / name)
    relate_package = distribution("relate-db")
    license_path = next(p for p in relate_package.files if p.as_posix().endswith("/licenses/LICENSE"))
    shutil.copyfile(relate_package.locate_file(license_path), vendor / "LICENSE")
    shutil.copytree(engine / "snippets", vendor / "snippets")
    shutil.copyfile(viewer / "replay-worker.js", target / "replay-worker.js")
    shutil.copytree(viewer / "public" / "art", target / "art")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    export(parser.parse_args().output.resolve())
