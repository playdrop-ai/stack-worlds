"""Check model metadata, gallery downloads or release archives against the sources."""

import argparse
import gzip
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
import re

import numpy as np
from PIL import Image
import vox

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"


def expect(condition, name):
    if not condition:
        raise ValueError(name)


def read(path):
    return json.loads((ROOT / path).read_text("utf-8"))


def check_source(r):
    path = ROOT / r["file"]
    key = r["id"]
    expect(re.fullmatch("[a-z0-9-]+/[a-z0-9-]+", key), key)
    expect(path.is_file() and path.resolve() == path and ROOT in path.parents, path)
    if r["kind"] == "icon":
        with Image.open(path) as icon:
            expect(list(icon.size) == r["size"][:2], key)
            expect(icon.convert("RGBA").getchannel("A").getbbox(), key)
        return
    volume = vox.load(ROOT, r)
    expect(list(volume.shape[:3][::-1]) == r["size"], key)
    expect(0 < r["voxelsPerMeter"] < 1e6, key)
    pix = vox.as_cells(volume)
    expect(np.count_nonzero(volume[..., 3]) == r["cells"], key + " count")
    expect(np.isin(volume[..., 3], [0, 255]).all(), key + " alpha")
    expect(len(np.unique(pix[volume[..., 3] > 0])) == r["colors"], key + " colors")
    if r.get("paletteCopy") and not r.get("scene"):
        copy = vox.read_vox(path)
        expect(np.array_equal(copy[..., 3], volume[..., 3]), key + " occupancy")


def check_gallery(designs, rigs):
    site = BUILD / "site"
    lib = (site / "library.json").read_bytes()
    expect(gzip.decompress((site / "library.bin").read_bytes()) == lib, "index")
    index = json.loads(lib)["designs"]
    expect(sorted(r["id"] for r in index) == sorted(designs), "index coverage")

    def compare(src, dst):
        b = (site / dst).read_bytes()
        expect(
            src.read_bytes() == (gzip.decompress(b) if dst.endswith(".bin") else b), dst
        )

    for entry in index:
        key = entry["id"]
        r = designs[key]
        with Image.open(site / f"thumbs/{key}.webp") as im:
            expect(max(im.size) <= 224 and im.getbbox(), key)
        if r["kind"] == "icon":
            compare(ROOT / r["file"], f"icon/{key}.png")
            continue
        compare(ROOT / r["file"], f"vox/{key}.bin")
        compare(BUILD / f"glb/{key}.glb", f"glb/{key}.bin")
        if "master" in r:
            compare(ROOT / r["master"], f"master/{key}.png")
        if key in rigs:
            compare(BUILD / f"animated/{key}.glb", f"motion/{key}.bin")
        if "closeUp" in r:
            compare(BUILD / f"detail/{key}.glb", f"detail/{key}.bin")
            compare(ROOT / r["closeUp"]["master"], f"detail/{key}.png")
    for town in (BUILD / "towns").glob("moru-*.glb"):
        compare(town, "town/" + town.stem[5:] + ".bin")
    print("Gallery assets verified", len(designs), flush=True)


def checksum(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def sums(raw):
    pairs = [line.split("  ", 1) for line in raw.splitlines()]
    values = {name: value for value, name in pairs}
    expect(len(pairs) == len(values), "Repeated file in SHA256SUMS")
    return values


def check_archives(rows, themes, rigs):
    out = BUILD / "release"
    files = sums((out / "SHA256SUMS").read_text("ascii"))
    groups = {
        "all": set(rows),
        "icons": {k for k, r in rows.items() if r["kind"] == "icon"},
        "motion": set(rigs),
        "extras": {k for k, r in rows.items() if r["tier"] != "design"},
        "tiles": {r["id"] for r in read("tiles/index.json")},
        **{t["id"]: set(t["designs"]) for t in themes},
    }
    expect({f"stack-worlds-{k}.zip" for k in groups} == set(files), "Release files")
    count = 0
    for key, keys in groups.items():
        name = f"stack-worlds-{key}.zip"
        path = out / name
        expect(checksum(path) == files[name], name)
        with ZipFile(path) as z:
            manifest = sums(z.read("SHA256SUMS").decode("ascii"))
            expect(set(manifest) | {"SHA256SUMS"} == set(z.namelist()), name)
            expect(len(manifest) + 1 == len(z.infolist()), name)
            selected = json.loads(z.read("library.json"))
            expect(
                len(selected) == len(keys) and {r["id"] for r in selected} == keys, name
            )
            for row in selected:
                for field in ("file", "glb", "master", "preview", "animated", "rig"):
                    if field in row:
                        expect(row[field] in manifest, row[field])
            for item, digest in manifest.items():
                expect(
                    re.fullmatch(r"[A-Za-z0-9_./-]+", item)
                    and ".." not in item
                    and not item.startswith("/"),
                    item,
                )
                expect(hashlib.sha256(z.read(item)).hexdigest() == digest, item)
                if item not in ("README.md", "library.json", "rigs/index.json"):
                    local = ROOT / item
                    if not local.is_file():
                        local = BUILD / item
                    expect(checksum(local) == digest, "Stale file " + item)
                count += 1
        print(name, len(selected), "entries checked", flush=True)
    print("Verified", len(groups), "archives and", count, "member files")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--site", action="store_true", help="Verify the built web library")
    p.add_argument("--archives", action="store_true", help="Verify all release ZIPs")
    p.add_argument("--source", action="store_true", help="Verify editable inputs")
    args = p.parse_args()
    entries = read("library.json")
    rows = {r["id"]: r for r in entries}
    expect(len(entries) == len(rows), "Repeated ID")
    primary = {k: r for k, r in rows.items() if r["tier"] == "design"}
    themes = read("collections.json")["themes"]
    rigs = {r["id"]: r for r in read("rigs/index.json")}
    expect(sorted(k for t in themes for k in t["designs"]) == sorted(primary), "Themes")
    expect(set(rigs) <= set(primary), "Unknown animated model")
    if args.source or not (args.site or args.archives):
        for r in entries:
            check_source(r)
        print(len(entries), "source entries verified", flush=True)
    if args.site:
        check_gallery(primary, rigs)
    if args.archives:
        check_archives(rows, themes, rigs)


if __name__ == "__main__":
    main()
