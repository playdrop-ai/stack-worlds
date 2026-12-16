"""Render a voxel turntable still to a transparent PNG, without a GPU."""

from pathlib import Path
import argparse
import json
import os
import struct
import subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import vox

ROOT = Path(__file__).resolve().parent.parent
LIGHT = ROOT / "build" / ("light.exe" if os.name == "nt" else "light")


def prepare():
    src = ROOT / "tools" / "light.cpp"
    if not LIGHT.exists() or src.stat().st_mtime > LIGHT.stat().st_mtime:
        LIGHT.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                os.environ.get("CXX", "c++"),
                "-O3",
                "-std=c++17",
                str(src),
                "-o",
                str(LIGHT),
            ],
            check=True,
        )


def render(a, side=384, yaw=35, pitch=29, light=None, shading=1, aa=2):
    size = side * aa
    if light is None:
        light = yaw - 57
    grid = vox.as_cells(a)
    buf = struct.pack("<3I", *grid.shape[::-1]) + grid.tobytes()
    img = subprocess.run(
        [str(LIGHT), str(size), str(yaw), str(pitch), str(light), str(shading)],
        input=buf,
        stdout=subprocess.PIPE,
        check=True,
    )
    im = Image.frombytes("RGBA", (size, size), img.stdout)
    return im if aa == 1 else im.resize((side, side), Image.Resampling.LANCZOS)


def icon_preview(image, side):
    """Use integer magnification and centre wide or tall designs."""
    w, h = image.size
    factor = side // max(w, h) or side / max(w, h)
    item = image.resize(
        (max(1, int(w * factor)), max(1, int(h * factor))), Image.Resampling.NEAREST
    )
    out = Image.new("RGBA", (side, side))
    out.paste(item, ((side - item.width) // 2, (side - item.height) // 2))
    return out


def model(row, side=384, yaw=None, pitch=None, aa=2):
    if row["kind"] == "icon":
        with Image.open(ROOT / row["file"]) as source:
            return icon_preview(source.convert("RGBA"), side)
    h = row["size"][2]
    if yaw is None:
        yaw = row.get(
            "yaw",
            35
            if row["kind"] == "building"
            else (44 if row["set"] == "streets" else -38),
        )
    if pitch is None:
        pitch = row.get("pitch", 52 if row["kind"] == "terrain" or h <= 4 else 28)
    return render(vox.load(ROOT, row), side, yaw, pitch, aa=aa)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("entries", nargs="*")
    parser.add_argument("--size", type=int, default=384)
    parser.add_argument("--aa", type=int, default=2)
    parser.add_argument("--yaw", type=float)
    parser.add_argument("--pitch", type=float)
    parser.add_argument("-j", "--jobs", type=int, default=3)
    parser.add_argument("--extras", action="store_true")
    parser.add_argument("--out", type=Path, default=ROOT / "build" / "previews")
    args = parser.parse_args()
    prepare()
    rows = json.loads((ROOT / "library.json").read_text("utf8"))
    selected = [
        r
        for r in rows
        if (args.extras or r["tier"] == "design" or r["id"] in args.entries)
        and (not args.entries or r["set"] in args.entries or r["id"] in args.entries)
    ]
    if not selected:
        parser.error("No matches")

    def still(row):
        dest = args.out / (row["id"] + ".png")
        dest.parent.mkdir(parents=True, exist_ok=True)
        model(row, args.size, args.yaw, args.pitch, args.aa).save(dest)
        return row["id"]

    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for key in pool.map(still, selected):
            print(key, flush=True)


if __name__ == "__main__":
    main()
