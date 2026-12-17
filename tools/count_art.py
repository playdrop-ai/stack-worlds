"""Count distinct pieces of source art. See the Inventory section in the README."""

from collections import Counter
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
import vox

ROOT = Path(__file__).resolve().parents[1]
CLASSES = ("design", "variant", "extra", "tile")


def signature(a):
    """Ignore empty margins, invisible RGB, image encoding and VOX palette order."""
    if a.ndim != 4 or a.shape[-1] != 4 or a.dtype != np.uint8:
        raise ValueError("Expected uint8 layers of RGBA pixels")
    mask = a[..., 3] != 0
    bounds = []
    for axis in range(3):
        other = tuple(i for i in range(3) if i != axis)
        used = np.flatnonzero(mask.any(axis=other))
        if not len(used):
            raise ValueError("Empty artwork")
        bounds.append(slice(used[0], used[-1] + 1))
    block = a[tuple(bounds)].copy()
    block[block[..., 3] == 0] = 0
    h = hashlib.sha256(np.array(block.shape, dtype="<u4").tobytes())
    h.update(block.tobytes())
    return h.digest()


def design(root, row):
    if row["file"].endswith(".png"):
        with Image.open(root / row["file"]) as im:
            return np.asarray(im.convert("RGBA"))[None]
    return vox.load(root, row)


def census(root=ROOT):
    """When sources overlap, count the main model first. No generated files needed."""
    rows = json.loads((root / "library.json").read_text(encoding="utf-8"))
    tiles = json.loads((root / "tiles/index.json").read_text(encoding="utf-8"))
    rows.extend(dict(t, tier="tile") for t in tiles)
    seen = set()
    unique = Counter()
    for row in sorted(rows, key=lambda it: CLASSES.index(it["tier"])):
        key = signature(design(root, row))
        if key not in seen:
            seen.add(key)
            unique[row["tier"]] += 1
    return dict(
        assets=len(seen),
        distinct={k: unique[k] for k in CLASSES},
        repeated=len(rows) - len(seen),
    )


if __name__ == "__main__":
    print(json.dumps(census(), indent=2))
