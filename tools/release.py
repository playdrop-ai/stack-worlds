"""Package a portable collection with editable originals, exports and animation sources."""

import argparse
import hashlib
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED
from concurrent.futures import ThreadPoolExecutor

from export import ROOT, compile_helper, write
import vox

BUILD = ROOT / "build"
OUT = BUILD / "release"


def read(name):
    return json.loads((ROOT / name).read_text("utf-8"))


def safe(root, name):
    p = root / name
    if p.resolve() != p or root not in p.parents or not p.is_file():
        raise ValueError(f"Expected an ordinary file at {p}")
    return p


def content(data):
    return (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode()


def checksum(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for part in iter(lambda: f.read(2**20), b""):
            h.update(part)
    return h.hexdigest()


def instructions(title, count, version):
    return f"""# Stack Worlds · {title}

Edition {version} · {count:,} catalog entries

Open `library.json` for the complete list included in this download. IDs are stable across archives. The ID `wildlife/zoo-elephant` corresponds to `models/wildlife/zoo-elephant.vox` and `glb/wildlife/zoo-elephant.glb` in a collection that includes the elephant.

## Choose a file

- Import `glb` in a 3D engine. One unit equals one meter, +Y points up. Textures are embedded. Keep nearest filtering.
- Open `models` in a voxel editor. The VOX files are Z up. `size` lists the grid width, depth and height. `voxelsPerMeter` controls the physical scale. Treat `scaleEstimated` as a starting point.
- Use `icons` for native PNGs or `previews` for transparent isometric stills.
- When present, `master` is the ground-up stack of true-color layers. `columns` gives the number of slices in a row. `scene` means a large VOX has multiple child volumes. `paletteCopy` marks reduced-color VOX copies.
- If your selection includes a moving model, `animated` holds a GLB with named clips. In `rigs` each joint has an editable volume. The parent order, offsets and keyframes live in `rig.json`. The static VOX does not carry animation.
- For Moru, try `towns` to swap the town and `detail` for the original higher-resolution still.

[Source, tools and guides](https://github.com/playdrop-ai/stack-worlds) · [3D gallery](https://playdrop-ai.github.io/stack-worlds/)

## Credit

Art from [Stack Worlds](https://github.com/playdrop-ai/stack-worlds) by PlayDrop Inc. and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Add a note if you made changes. See `ART-LICENSE.md`.

The four-view example in the source project builds on Daniel White's [sprite stacking workflow](https://github.com/danielwh2/sprite-stacking).
""".encode()


class Collection:
    def __init__(self, version, name, title):
        if not re.fullmatch("[a-z0-9-]+", name):
            raise ValueError(name)
        self.version = version
        self.title = title
        self.files = {}
        self.entries = []
        self.rigs = []
        self.dest = OUT / ("stack-worlds-" + name + ".zip")

    def include(self, path, root=ROOT):
        source = safe(root, path)
        if self.files.setdefault(path, source) != source:
            raise ValueError(f"Ambiguous source for {path}")
        return path

    def insert(self, row, rig):
        key = row["id"]
        item = dict(row)
        self.include(row["file"])
        item["preview"] = self.include(f"previews/{key}.png", BUILD)
        if row["kind"] != "icon":
            item["glb"] = self.include(f"glb/{key}.glb", BUILD)
        if "master" in row:
            self.include(row["master"])
        if "closeUp" in row:
            self.include(row["closeUp"]["master"])
            item["closeUp"] = dict(
                row["closeUp"], glb=self.include(f"detail/{key}.glb", BUILD)
            )
        if rig:
            item["animated"] = self.include(f"animated/{key}.glb", BUILD)
            item["rig"] = self.include(rig["file"])
            self.rigs.append(rig)
            for part in read(rig["file"])["parts"]:
                self.include((Path(rig["file"]).parent / part["file"]).as_posix())
        if key == "footfall/heroes-moru":
            item["towns"] = [
                self.include(f"towns/moru-{name}.glb", BUILD)
                for name in ["fair", "spring", "autumn", "city"]
            ]
        self.entries.append(item)

    @staticmethod
    def add(z, name, b):
        if b is None or not b:
            raise ValueError("Empty file " + name)
        info = ZipInfo(name, (2026, 12, 15, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        kind = ZIP_STORED if name.endswith(".png") else ZIP_DEFLATED
        z.writestr(info, b, compress_type=kind)

    def finish(self):
        self.include("LICENSE")
        self.include("ART-LICENSE.md")
        self.include("tools/vendor/LICENSE")
        self.files["library.json"] = content(self.entries)
        if self.rigs:
            self.files["rigs/index.json"] = content(self.rigs)
        self.files["README.md"] = instructions(
            self.title, len(self.entries), self.version
        )
        temp = self.dest.with_suffix(".part")
        if len({k.casefold() for k in self.files}) != len(self.files):
            raise ValueError("Conflicting file names on case-insensitive systems")
        manifest = []
        with ZipFile(temp, "w") as z:
            for name, p in sorted(self.files.items()):
                if (
                    not re.fullmatch(r"[A-Za-z0-9/_\.-]+", name)
                    or name.startswith("/")
                    or ".." in name
                ):
                    raise ValueError("Invalid archive path")
                raw = p if isinstance(p, bytes) else p.read_bytes()
                manifest.append(hashlib.sha256(raw).hexdigest() + "  " + name + "\n")
                self.add(z, name, raw)
            self.add(z, "SHA256SUMS", "".join(manifest).encode())
        with ZipFile(temp) as z:
            if z.testzip() is not None or len(z.infolist()) != len(manifest) + 1:
                raise ValueError("Archive failed its CRC checks")
        if temp.stat().st_size > 1_950_000_000:
            raise ValueError("Split this archive for distribution")
        temp.replace(self.dest)
        print(self.dest.name, len(self.entries), self.dest.stat().st_size, flush=True)
        return checksum(self.dest) + "  " + self.dest.name + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "themes",
        nargs="*",
        help="Theme IDs in collections.json, or all, motion, icons, extras or tiles",
    )
    parser.add_argument("-j", "--jobs", type=int, default=3)
    args = parser.parse_args()
    cfg = read("collections.json")
    rows = {r["id"]: r for r in read("library.json")}
    rigs = {r["id"]: r for r in read("rigs/index.json")}
    plans = {p["id"]: (p["title"], p["designs"]) for p in cfg["themes"]}
    plans.update(
        {
            "all": ("Complete collection", list(rows)),
            "motion": ("Moving models", list(rigs)),
            "icons": (
                "Pixel icons",
                [k for k, r in rows.items() if r["kind"] == "icon"],
            ),
            "extras": (
                "Variations, parts and studies",
                [k for k, r in rows.items() if r["tier"] != "design"],
            ),
            "tiles": ("Ground tiles", []),
        }
    )
    wanted = args.themes or list(plans)
    if len(wanted) != len(set(wanted)) or not set(wanted) <= set(plans):
        parser.error("Unknown or repeated collection")
    OUT.mkdir(parents=True, exist_ok=True)
    for key, row in rows.items():
        if "closeUp" in row and any(key in plans[n][1] for n in wanted):
            context = row["closeUp"]
            compile_helper()
            write(
                vox.read_layers(ROOT / context["master"], context["size"]),
                row["title"],
                context["voxelsPerMeter"],
                BUILD / f"detail/{key}.glb",
            )

    def archive(name):
        title, ids = plans[name]
        folder = Collection(cfg["version"], name, title)
        for key in ids:
            folder.insert(rows[key], rigs.get(key))
        if name == "all":
            folder.include("collections.json")
        if name in ("tiles", "all"):
            folder.include("tiles/index.json")
            for row in read("tiles/index.json"):
                folder.include(row["file"])
                if name == "tiles":
                    folder.entries.append(dict(row, kind="tile"))
        return folder.finish()

    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        lines = list(pool.map(archive, wanted))
    if not args.themes:
        (OUT / "SHA256SUMS").write_bytes("".join(sorted(lines)).encode("ascii"))


if __name__ == "__main__":
    main()
