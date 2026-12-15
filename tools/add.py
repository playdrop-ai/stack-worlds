"""Add one original four-view model, single-grid VOX or transparent icon to a theme."""

import argparse
import json
import math
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from PIL import Image
import numpy as np
from carve import from_views
import vox

ROOT = Path(__file__).resolve().parents[1]


def catalog_text(rows):
    return (
        "[\n"
        + ",\n".join(
            json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in rows
        )
        + "\n]\n"
    )


def prepare(args, root, stage):
    key = args.id
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*", key):
        raise ValueError("Use a lowercase family/name ID like harbor/river-taxi")
    if not args.title.strip() or not args.title.isprintable():
        raise ValueError("Give the model a single-line title")
    existing = json.loads((root / "library.json").read_text("utf-8"))
    collections = json.loads((root / "collections.json").read_text("utf-8"))
    if any(row["id"] == key for row in existing):
        raise ValueError("ID already exists")
    theme = next((t for t in collections["themes"] if t["id"] == args.theme), None)
    if theme is None:
        raise ValueError("Unknown theme. See collections.json")
    row = dict(
        id=key,
        title=args.title.strip(),
        kind=args.kind,
        set=key.split("/")[0],
        tier="design",
    )
    assets = []

    def output(name):
        p = root / name
        if p.is_symlink() or p.exists() or p.resolve() != p:
            raise ValueError("Occupied or linked path " + name)
        assets.append(name)
        staged = stage / name
        staged.parent.mkdir(parents=True, exist_ok=True)
        return staged

    if args.kind == "icon":
        if args.ppm is not None:
            raise ValueError("Use pixel size alone for icons")
        with Image.open(args.source) as image:
            if image.format != "PNG" or max(image.size) > 1024:
                raise ValueError("Expected a PNG up to 1024 pixels on its longest side")
            im = image.convert("RGBA")
            lo, hi = im.getchannel("A").getextrema()
            if hi == 0 or lo == 255:
                raise ValueError(
                    "Expected an icon with transparency and visible pixels"
                )
            row.update(size=[*im.size, 1], file=f"icons/{key}.png")
            im.save(output(row["file"]))
    else:
        if args.ppm is None or not math.isfinite(args.ppm) or not 0 < args.ppm < 1e6:
            raise ValueError("Specify --ppm as a positive number of voxels per meter")
        a = (
            from_views(args.source)
            if args.source.is_dir()
            else vox.read_vox(args.source)
        )
        data, colors = vox.encode(a, reduce_palette=True)
        row.update(
            size=list(a.shape[:3][::-1]),
            file=f"models/{key}.vox",
            voxelsPerMeter=args.ppm,
            colors=colors,
            cells=int(np.count_nonzero(a[..., 3])),
        )
        output(row["file"]).write_bytes(data)
        if colors > 255:
            row["master"] = f"masters/{key}.png"
            row["columns"] = vox.layers(a, output(row["master"]))
            row["paletteCopy"] = True

    existing.append(row)
    existing.sort(key=lambda r: r["id"])
    theme["designs"].append(key)
    (stage / "library.json").write_bytes(catalog_text(existing).encode())
    (stage / "collections.json").write_bytes(
        (json.dumps(collections, ensure_ascii=False, indent=2) + "\n").encode()
    )
    return row, assets


def register(args, root=ROOT):
    catalogs = ("library.json", "collections.json")
    before = {p: (root / p).read_bytes() for p in catalogs}
    with TemporaryDirectory(dir=root) as tmp:
        stage = Path(tmp)
        row, assets = prepare(args, root, stage)
        if args.write:
            if any(
                (root / p).is_symlink() or (root / p).read_bytes() != before[p]
                for p in catalogs
            ):
                raise ValueError("Catalog changed while preparing the model")
            installed = []
            changed = []
            try:
                for name in assets:
                    destination = root / name
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    with destination.open("xb") as f:
                        installed.append(destination)
                        f.write((stage / name).read_bytes())
                for name in catalogs:
                    (stage / name).replace(root / name)
                    changed.append(name)
            except BaseException:
                for name in changed:
                    (root / name).write_bytes(before[name])
                for p in installed:
                    p.unlink(missing_ok=True)
                raise
        return row


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "source",
        type=Path,
        help="Views folder, single-grid VOX with RGBA palette, or icon PNG",
    )
    p.add_argument("id", help="Unique ID such as harbor/river-taxi")
    p.add_argument("--title", required=True)
    p.add_argument(
        "--kind", choices=["building", "prop", "actor", "icon"], required=True
    )
    p.add_argument("--theme", required=True, help="Theme ID in collections.json")
    p.add_argument("--ppm", type=float, help="Density, required for a 3D object")
    p.add_argument(
        "--write", action="store_true", help="Copy source and update both catalog files"
    )
    args = p.parse_args()
    try:
        row = register(args)
    except (ValueError, OSError) as err:
        p.error(str(err))
    print(json.dumps(row, ensure_ascii=False, indent=2))
    print(
        "Added to " + args.theme
        if args.write
        else "Preview only. Add --write to install."
    )


if __name__ == "__main__":
    main()
