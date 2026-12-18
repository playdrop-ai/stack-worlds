"""Build the local, static gallery data from the editable models and their exports.

The only network calls in the resulting viewer are to the same static server.
No token, web service or game code is required.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import json
from pathlib import Path
import re
from PIL import Image
import vox
from export import compile_helper, write

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "build" / "site"


def read(name):
    return json.loads((ROOT / name).read_text("utf-8"))


def dest(name):
    p = OUT / name
    if OUT.resolve() not in p.resolve().parents:
        raise ValueError("Unexpected output location")
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def data(source, target):
    path = dest(target)
    if source.is_symlink() or ROOT not in source.resolve().parents:
        raise ValueError(source)
    if path.exists() and path.stat().st_mtime >= source.stat().st_mtime:
        return
    raw = source.read_bytes()
    if not raw or source.suffix == ".glb" and raw[:4] != b"glTF":
        raise ValueError(source)
    # Our web server can be a plain file server. The client inflates each file
    # on demand. This keeps multi-megabyte landmarks off the catalog page.
    packed = gzip.compress(raw, compresslevel=6, mtime=0)
    temporary = path.with_suffix(".partial")
    temporary.write_bytes(packed)
    temporary.replace(path)


def thumbnail(src, key, pixel=False):
    target = dest(f"thumbs/{key}.webp")
    if target.exists() and target.stat().st_mtime >= src.stat().st_mtime:
        return
    with Image.open(src) as source:
        img = source.convert("RGBA")
    if img.getbbox() is None:
        raise ValueError(src)
    img.thumbnail(
        (224, 224), Image.Resampling.NEAREST if pixel else Image.Resampling.LANCZOS
    )
    tmp = target.with_suffix(".part")
    img.save(tmp, format="WEBP", quality=91, method=4, lossless=pixel)
    tmp.replace(target)


def item(r, rigs, quick):
    key = r["id"]
    if not re.fullmatch(r"[a-z0-9-]+/[a-z0-9-]+", key):
        raise ValueError(key)
    row = {
        k: r[k]
        for k in (
            "id",
            "title",
            "size",
            "kind",
            "cells",
            "colors",
            "games",
            "voxelsPerMeter",
            "scaleEstimated",
            "yaw",
            "pitch",
            "paletteCopy",
            "scene",
        )
        if k in r
    }
    if key in rigs:
        row.update({k: rigs[key][k] for k in ("clips", "parts")})
    if "closeUp" in r:
        row["closeUp"] = {k: r["closeUp"][k] for k in ("size", "voxelsPerMeter")}
    if quick:
        return row
    if r["kind"] == "icon":
        source = ROOT / r["file"]
        dest(f"icon/{key}.png").write_bytes(source.read_bytes())
    else:
        source = ROOT / f"build/previews/{key}.png"
        data(ROOT / r["file"], f"vox/{key}.bin")
        data(ROOT / f"build/glb/{key}.glb", f"glb/{key}.bin")
        if key in rigs:
            data(ROOT / f"build/animated/{key}.glb", f"motion/{key}.bin")
        if "master" in r:
            dest(f"master/{key}.png").write_bytes((ROOT / r["master"]).read_bytes())
        if "closeUp" in r:
            close = r["closeUp"]
            a = vox.read_layers(ROOT / close["master"], close["size"])
            path = ROOT / f"build/detail/{key}.glb"
            write(a, r["title"], close["voxelsPerMeter"], path)
            data(path, f"detail/{key}.bin")
            dest(f"detail/{key}.png").write_bytes((ROOT / close["master"]).read_bytes())
    thumbnail(source, key, r["kind"] == "icon")
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("-j", "--jobs", type=int, default=4)
    parser.add_argument("--index-only", action="store_true")
    args = parser.parse_args()
    coll = read("collections.json")
    rigs = {r["id"]: r for r in read("rigs/index.json")}
    entries = {r["id"]: r for r in read("library.json") if r["tier"] == "design"}
    assigned = [i for t in coll["themes"] for i in t["designs"]]
    if sorted(assigned) != sorted(entries):
        raise ValueError("Each design must belong to exactly one theme")
    if not args.index_only:
        compile_helper()
        for skin in ["fair", "city", "spring", "autumn"]:
            data(ROOT / f"build/towns/moru-{skin}.glb", f"town/{skin}.bin")
    # First three titles of each theme are curated picks.
    order = list(
        dict.fromkeys(
            [
                "drake/drake-suncrown",
                "wardens/wardens-ilyra",
                "circuit/circuit-sora",
                "venture/venture-founder-amal",
                "corsair/corsair-salamander",
                "zoo/zoo-shelduck",
                "household/household-luma-counter",
                "stack-city/stack-city-sunbreak-removals",
                "corsair/corsair-brig",
                "divinity/divinity-hand",
                "diner/diner-nell",
                "household/household-range",
                "frontline/frontline-bastion",
                "dominion/dominion-wyvern",
                "gamedev/gamedev-lumi",
                "homestead/homestead-suncrest",
                "reelguard/reelguard-guard",
                "mower/mower-redwing",
                "warlords/warlords-maera",
                "invasion/invasion-gorer",
                "tamer/tamer-vaeli",
                "frost/frost-boiler-3",
                "relic/relic-iria",
                "scrap/scrap-riff",
                "warlords/warlords-dragon",
                "brawl/brawl-zia",
                "menagerie/menagerie-spinosaurus",
                "legion/legion-bull",
                "banners/banners-rook-keep",
                "menagerie/menagerie-tide-otter",
                "legion/legion-orra",
                "banners/banners-sea-drake",
                "legion/legion-plum-wyrm",
                "banners/banners-snowline-motor",
                "menagerie/menagerie-firekite",
                "legion/legion-shrine-hart",
                "footfall/heroes-moru",
                "streets/l-paris-eiffel",
                "wildlife/zoo-peafowl",
                "streets/l-tokyo-pagoda",
                "streets/v-sportscar2",
                "wildlife/zoo-elephant",
                "wildlife/zoo-red-panda",
                "metropolis/vista-sunwheel",
            ]
            + [t["designs"][i] for i in range(3) for t in coll["themes"]]
            + assigned
        )
    )
    info = {i: r for r, t in enumerate(coll["themes"]) for i in t["designs"]}

    def convert(key):
        return dict(theme=info[key], **item(entries[key], rigs, args.index_only))

    docs = []
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for i, row in enumerate(pool.map(convert, order), 1):
            docs.append(row)
            if i % 500 == 0:
                print(i, flush=True)
    meta = {
        **coll,
        "themes": [
            {k: v for k, v in t.items() if k != "designs"} for t in coll["themes"]
        ],
        "designs": docs,
    }
    encoded = json.dumps(meta, separators=(",", ":"), ensure_ascii=False).encode()
    dest("library.json").write_bytes(encoded)
    dest("library.bin").write_bytes(gzip.compress(encoded, compresslevel=9, mtime=0))
    print("Gallery", len(docs), "designs", len(rigs), "moving", len(encoded), "bytes")


if __name__ == "__main__":
    main()
