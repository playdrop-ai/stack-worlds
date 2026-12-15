"""Build a recolored, resized or lower-detail copy without changing a source file."""

import argparse
import json
import math
from pathlib import Path
import re
import tempfile

from PIL import Image
import numpy as np

import animate
import export
from export import ROOT
from lod import reduce_grid
import render
import vox


def colors(mapping):
    parsed = {}
    for token in mapping:
        if not re.fullmatch("[0-9a-fA-F]{6}=[0-9a-fA-F]{6}", token):
            raise ValueError("Use two RGB hex colors, like c91f31=03707f")
        before, after = token.lower().split("=")
        if before in parsed:
            raise ValueError(f"Ambiguous color {before}")
        parsed[before] = after
    return parsed


def recolor(a, pairs, found):
    if not pairs:
        return a
    # Match the input colors once, so A→B and B→A can trade places.
    words = vox.as_cells(a) if a.ndim == 4 else vox.as_cells(a[None, ...])[0]
    out = a.copy()
    for before, after in pairs.items():
        mask = words == int.from_bytes(bytes.fromhex(before + "ff"), "little")
        if np.any(mask):
            found.add(before)
            out[mask, :3] = np.frombuffer(bytes.fromhex(after), dtype=np.uint8)
    return out


def resize_rig(rig, factor):
    """The part pivots are in voxel units. Only meter offsets and their keys scale."""
    rig["voxelsPerMeter"] /= factor
    for part in rig["parts"]:
        part["translation"] = [n * factor for n in part["translation"]]
    for clip in rig["clips"]:
        for track in clip["tracks"]:
            if track["path"] == "translation":
                for k in track["keys"]:
                    k[1:] = [n * factor for n in k[1:]]


def animate_copy(source, out, scale, pairs, found):
    rig = json.loads(source.read_text("utf-8"))
    resize_rig(rig, scale)
    d = out / "rig"
    d.mkdir()
    for part in rig["parts"]:
        key = part["file"]
        if Path(key).name != key or (source.parent / key).is_symlink():
            raise ValueError(key)
        if key.endswith(".vox"):
            a = vox.read_vox(source.parent / key)
            (d / key).write_bytes(vox.encode(recolor(a, pairs, found))[0])
        else:
            a = vox.read_layers(source.parent / key, part["size"])
            vox.layers(recolor(a, pairs, found), d / key)
    path = d / "rig.json"
    path.write_text(
        json.dumps(rig, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    (out / "animated.glb").write_bytes(animate.build(path))


def write_copy(out, row, a, scale, step, pairs, *, from_texture=False):
    found = set()
    a = recolor(a, pairs, found)
    meta = {"source": row["id"], "scale": scale, "step": step, "colors": pairs}
    if row["kind"] == "icon":
        if step != 1 or not float(scale).is_integer():
            raise ValueError("Choose an integer scale and step 1 for an icon")
        icon = Image.fromarray(a)
        icon.resize(
            (int(icon.width * scale), int(icon.height * scale)),
            Image.Resampling.NEAREST,
        ).save(out / "icon.png")
    else:
        if step > 1:
            a = reduce_grid(a, step, colors=255)
        ppm = row["voxelsPerMeter"] / scale / step
        if not np.any(a[..., 3]):
            raise ValueError("This step removed the entire model")
        b, n = vox.encode(a, reduce_palette=True)
        (out / "model.vox").write_bytes(b)
        cols = vox.layers(a, out / "layers.png")
        meta.update(
            voxelsPerMeter=ppm,
            columns=cols,
            size=list(a.shape[:3][::-1]),
            paletteCopy=n > 255,
        )
        render.prepare()
        export.compile_helper()
        export.write(a, row["title"], ppm, out / "model.glb")
        render.render(
            a, side=640, yaw=row.get("yaw", 35), pitch=row.get("pitch", 28)
        ).save(out / "preview.png")
        rig = ROOT / ("rigs/" + row["id"] + "/rig.json")
        if rig.is_file() and step == 1:
            animate_copy(rig, out, scale, pairs, found)
    unused = sorted(set(pairs) - found - ({"000000"} if from_texture else set()))
    if unused:
        raise ValueError("No exact match for " + ", ".join(unused))
    (out / "variant.json").write_text(
        json.dumps(meta, indent=2) + "\n", encoding="utf-8"
    )


def apply_recipe(args, path):
    data = json.loads(path.read_text("utf-8"))
    if not isinstance(data, dict) or data.get("source") != args.key:
        raise ValueError("Use the same model ID as the skin's source")
    if data.get("variant") not in (None, "plain", "static"):
        raise ValueError("Use the gallery GLB for a complete town or close-up")
    if args.paint or args.scale != 1:
        raise ValueError("Choose either --recipe or explicit --paint/--scale values")
    paint = data.get("colors")
    scale = data.get("scale")
    if not isinstance(paint, dict) or not isinstance(scale, (float, int)):
        raise ValueError("Invalid skin recipe")
    # Solid-black padding can be present in a texture but absent in the voxel grid.
    args.paint = [f"{a}={b}" for a, b in paint.items()]
    colors(args.paint)
    args.scale = float(scale)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("key", help="Library ID")
    p.add_argument(
        "output",
        nargs="?",
        type=Path,
        help="New directory. Omit to print the 24 most frequent colors.",
    )
    p.add_argument("--scale", type=float, default=1, help="Physical size multiplier")
    p.add_argument(
        "--step",
        type=int,
        default=1,
        help="Combine voxels into coarser blocks. Values above 1 make a static proxy.",
    )
    p.add_argument("--paint", nargs="+", default=[], metavar="OLD=NEW")
    p.add_argument(
        "--recipe", type=Path, help="Colors JSON from the gallery for this model"
    )
    args = p.parse_args()
    if args.recipe:
        try:
            apply_recipe(args, args.recipe)
        except (ValueError, OSError) as e:
            p.error(str(e))
    if (
        not math.isfinite(args.scale)
        or not 0.01 <= args.scale <= 32
        or not 1 <= args.step <= 8
    ):
        p.error("Use a scale of 0.01–32 and an integer step of 1–8")
    rows = json.loads((ROOT / "library.json").read_text("utf-8"))
    row = next((r for r in rows if r["id"] == args.key), None)
    if not row:
        p.error("Unknown ID. See library.json")
    if row["kind"] == "icon":
        with Image.open(ROOT / row["file"]) as im:
            a = np.asarray(im.convert("RGBA"))
    else:
        a = vox.load(ROOT, row)
    if not args.output:
        preview = a.reshape((-1, 4))
        palette, counts = np.unique(
            preview[preview[:, 3] != 0], axis=0, return_counts=True
        )
        for i in (-counts).argsort()[:24]:
            print(bytes(palette[i, :3]).hex(), counts[i])
        return
    folder = args.output
    if folder.exists() or folder.is_symlink():
        p.error("Choose a new directory")
    folder.parent.mkdir(parents=True, exist_ok=True)
    try:
        with tempfile.TemporaryDirectory(dir=folder.parent) as temp:
            stage = Path(temp) / "output"
            stage.mkdir()
            write_copy(
                stage,
                row,
                a,
                args.scale,
                args.step,
                colors(args.paint),
                from_texture=bool(args.recipe),
            )
            stage.rename(folder)
    except ValueError as err:
        p.error(str(err))
    print("Created", folder)


if __name__ == "__main__":
    main()
