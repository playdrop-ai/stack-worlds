"""Carve four registered, transparent pixel views into editable voxels."""

import argparse
from pathlib import Path
import json
import numpy as np
from PIL import Image
from vendor.slicer import carve
import vox


def image(path):
    with Image.open(path) as im:
        if not (1 <= im.width <= 256 and 1 <= im.height <= 256):
            raise ValueError(f"{path} must measure 1 to 256 pixels in each direction.")
        a = np.array(im.convert("RGBA"))
    if not np.isin(a[:, :, 3], [0, 255]).all():
        raise ValueError(
            f"{path} has semitransparent edges. Draw at native resolution."
        )
    if not a[:, :, 3].any() or a[:, :, 3].all():
        raise ValueError(f"{path} needs a visible silhouette and empty space.")
    return a


def from_views(folder, *, shade=0.0, bevel=0, rounded=False):
    """Top points up. The side looks left. Both end views share the top's X coordinates."""
    top, side, front, back = (
        image(folder / f"{name}.png") for name in ("top", "side", "front", "back")
    )
    d, w = top.shape[:2]
    h = side.shape[0]
    if side.shape[1] != d or front.shape[:2] != (h, w) or back.shape != front.shape:
        raise ValueError(
            f"Expected side {d}×{h} and front/back {w}×{h} for top {w}×{d}."
        )
    if not 0 <= shade <= 0.5 or not 0 <= bevel <= 4:
        raise ValueError("Shade must be in [0, 0.5] and bevel in [0, 4].")
    # White's registered front colors land at maximum Y. In this library the front
    # faces negative Y. Exchange the two registered end views to preserve the nose.
    out = carve(top, side, back, front, shade, rounded, bevel)
    if not out[..., 3].any():
        raise ValueError(
            "Empty intersection. Check the alignment of the four silhouettes."
        )
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "views", type=Path, help="Directory with top, side, front and back PNGs"
    )
    p.add_argument("dest", type=Path, help="Destination folder for the new model")
    p.add_argument("--ppm", type=float, default=8)
    p.add_argument("--shade", type=float, default=0)
    p.add_argument("--bevel", type=int, default=0)
    p.add_argument("--rounded", action="store_true")
    p.add_argument(
        "--mesh",
        action="store_true",
        help="Also create GLB and turntable view. Requires a C++17 compiler.",
    )
    p.add_argument(
        "--force",
        action="store_true",
        help="Replace an existing model in the destination",
    )
    args = p.parse_args()
    if not (0 < args.ppm < 1e6):
        p.error("Invalid voxels per meter")
    name = args.dest / "model"
    if not args.force and any(args.dest.glob("model.*")):
        p.error("Destination already has a model. Use a new directory or --force.")
    a = from_views(args.views, shade=args.shade, bevel=args.bevel, rounded=args.rounded)
    args.dest.mkdir(parents=True, exist_ok=True)
    data, colors = vox.encode(a, reduce_palette=True)
    name.with_suffix(".vox").write_bytes(data)
    info = dict(
        size=list(a.shape[:3][::-1]),
        voxelsPerMeter=args.ppm,
        colors=colors,
        cells=int(np.count_nonzero(a[..., 3])),
        file="model.vox",
        master="model.layers.png",
    )
    info["columns"] = vox.layers(a, args.dest / info["master"])
    if colors > 255:
        info["paletteCopy"] = True
    if args.mesh:
        import export
        import render

        export.compile_helper()
        render.prepare()
        export.write(a, args.views.name, args.ppm, name.with_suffix(".glb"))
        render.render(a, side=640).save(name.with_suffix(".png"))
    name.with_suffix(".json").write_text(
        json.dumps(info, indent=2) + "\n", encoding="utf8"
    )
    print(f"Created {args.dest} with {info['cells']:,} voxels and {colors} colors.")


if __name__ == "__main__":
    main()
