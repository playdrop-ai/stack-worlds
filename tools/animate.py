"""Bake hinged voxel pieces and transform tracks to animated glTF 2.0."""

import argparse
import json
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from export import ROOT, Scene, compile_helper
from vox import read_layers, read_vox


def vector(x, size):
    a = np.asarray(x, dtype="<f4")
    if a.shape != (size,) or not np.isfinite(a).all():
        raise ValueError("Invalid coordinate")
    return a.tolist()


def assemble(path):
    data = json.loads(path.read_text("utf8"))
    if data["version"] != 1:
        raise ValueError("Unsupported rig format")
    scene = Scene(data["title"])
    parts = data["parts"]
    for index, part in enumerate(parts):
        file = (path.parent / part["file"]).resolve()
        if file.parent != path.parent.resolve():
            raise ValueError("Keep part files in the rig directory")
        a = read_vox(file) if file.suffix == ".vox" else read_layers(file, part["size"])
        name = part["name"]
        mesh = scene.mesh(name, a, data["voxelsPerMeter"], vector(part["pivotXYZ"], 3))
        parent = part["parent"]
        if not -1 <= parent < index:
            raise ValueError(f"{name} needs a preceding parent or -1")
        scene.node(
            name,
            None if parent == -1 else parent,
            mesh=mesh,
            translation=vector(part["translation"], 3),
        )

    inputs = {}
    animations = scene.doc["animations"] = []
    for clip in data["clips"]:
        if not isinstance(clip.get("loop", True), bool):
            raise ValueError("The loop flag must be a boolean")
        samplers, channels = [], []
        seen = set()
        for track in clip["tracks"]:
            index, prop = track["node"], track["path"]
            if not 0 <= index < len(parts) or (index, prop) in seen:
                raise ValueError("Invalid or duplicate channel")
            seen.add((index, prop))
            size = {"translation": 3, "rotation": 4, "scale": 3}[prop]
            keys = np.asarray(track["keys"], dtype="<f4")
            if (
                keys.ndim != 2
                or len(keys) < 2
                or keys.shape[1] != size + 1
                or not np.isfinite(keys).all()
            ):
                raise ValueError("Malformed keys")
            t, values = keys[:, 0], keys[:, 1:]
            if t[0] < 0 or (np.diff(t) <= 0).any():
                raise ValueError("Key times should increase strictly")
            if prop == "rotation":
                lengths = np.linalg.norm(values, axis=1)
                if np.any(lengths < 1e-6):
                    raise ValueError("Zero quaternion")
                values /= lengths[:, None]
            signature = t.tobytes()
            if signature not in inputs:
                inputs[signature] = scene.array(t, bounds=True)
            channels.append(
                {"sampler": len(samplers), "target": {"node": index, "path": prop}}
            )
            samplers.append(
                {
                    "input": inputs[signature],
                    "output": scene.array(values),
                    "interpolation": "LINEAR",
                }
            )
        if not channels:
            raise ValueError("Empty clip")
        animation = {"name": clip["name"], "samplers": samplers, "channels": channels}
        # glTF leaves repeat behavior up to the player. Keep looping files byte-stable.
        if clip.get("loop") is False:
            animation["extras"] = {"loop": False}
        animations.append(animation)
    return scene


def build(path):
    return assemble(path).bytes()


def save(row):
    model = row["id"]
    rig = (ROOT / row["file"]).resolve()
    root = ROOT / "build" / "animated"
    dest = (root / (model + ".glb")).resolve()
    if (
        root.resolve() not in dest.parents
        or (ROOT / "rigs").resolve() not in rig.parents
    ):
        raise ValueError("Unexpected model path")
    binary = build(rig)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(binary)
    return (model, len(binary))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "models",
        nargs="*",
        help="Model IDs like wildlife/zoo-elephant. Default is all rigs.",
    )
    parser.add_argument("-j", "--jobs", default=3, type=int)
    args = parser.parse_args()
    rows = json.loads((ROOT / "rigs" / "index.json").read_text("utf8"))
    if args.models:
        rows = [r for r in rows if r["id"] in args.models]
        if len(rows) != len(set(args.models)):
            parser.error("Unknown model ID. See rigs/index.json")
    compile_helper()
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for model, size in pool.map(save, rows):
            print(model, size, flush=True)


if __name__ == "__main__":
    main()
