"""Change the world on Moru's back. Only the Deck socket knows what it carries."""

import argparse
import json
import numpy as np
from animate import assemble
from export import ROOT, compile_helper
import vox

# Each row gives a library ID, the center of a lot and its longest edge.
# One unit on the deck is 25 cm. Change these recipes to design a skyline.
PLANS = {
    "fair": [
        ("metropolis/vista-crown", -13, 30, 99),
        ("metropolis/vista-sunwheel", 24, 30, 34),
        ("streets/l-tokyo-pagoda", -19, -10, 37),
        ("valley/settlements-clocktower", 14, -11, 28),
    ],
    "city": [
        ("streets/l-paris-eiffel", -13, 31, 67),
        ("metropolis/crown-deco5", 25, 32, 83),
        ("metropolis/crown-crescent", -16, -11, 34),
        ("metropolis/vista-sunwheel", 19, -9, 35),
    ],
    "spring": [
        ("footfall/heroes-thorn-palace", -12, 27, 61),
        ("valley/settlements-clocktower", 24, 20, 36),
        ("wildlife/zoo-sunrise-gate", -17, -11, 31),
        ("metropolis/vista-sunwheel", 22, -8, 36),
    ],
    "autumn": [
        ("metropolis/crown-deco5", -25, 32, 72),
        ("streets/l-tokyo-pagoda", 6, 33, 63),
        ("metropolis/vista-sunwheel", -18, -9, 35),
        ("wildlife/zoo-sunrise-gate", 23, -8, 26),
    ],
}
TREE_LOTS = [
    (-37, 13, 18),
    (-34, 3, 23),
    (-32, -16, 17),
    (-11, -27, 11),
    (-3, 10, 10),
    (3, -18, 13),
    (0, 48, 13),
    (31, -21, 14),
    (37, -4, 19),
    (41, 3, 14),
    (35, 48, 18),
    (-35, 34, 14),
    (21, -1, 14),
    (29, 9, 12),
]
PPM = 4
INDEX = {r["id"]: r for r in json.loads((ROOT / "library.json").read_text("utf8"))}


def miniature(asset, size):
    a = vox.load(ROOT, INDEX[asset])
    occupied = np.nonzero(a[..., 3])
    a = a[tuple(slice(i.min(), i.max() + 1) for i in occupied)]
    ratio = size / max(a.shape[:3])
    indices = [
        np.minimum(
            n - 1, ((np.arange(max(1, round(ratio * n))) + 0.5) / ratio).astype(int)
        )
        for n in a.shape[:3]
    ]
    b = a[np.ix_(*indices)]
    if ratio < 1:
        # Rescuing thin details keeps the flag on top of the castle.
        filled = np.where(a[..., 3] > 0)
        dest = [
            np.minimum(((v + 0.5) * ratio).astype(int), n - 1)
            for v, n in zip(filled, b.shape)
        ]
        empty = b[tuple(dest)][..., 3] == 0
        b[tuple(v[empty] for v in dest)] = a[tuple(v[empty] for v in filled)]
    return b


def street(plan):
    garden = np.zeros((25, 118, 112, 4), dtype=np.uint8)

    def box(x, y, z, w, d, h, color):
        i, j = 56 + x - w // 2, 59 + y - d // 2
        garden[z : z + h, j : j + d, i : i + w] = [
            color >> 16,
            (color >> 8) & 255,
            color & 255,
            255,
        ]

    box(1, 9, 0, 6, 68, 1, 0xFFC977)
    box(-1, 7, 0, 85, 6, 1, 0xFFDD88)
    lots = []
    for asset, x, y, span in plan:
        a = miniature(asset, span)
        d, w = a.shape[1:3]
        box(x, y, 0, w + 2, d + 2, 1, 0xE59757)
        box(x, y, 1, w + 1, d + 1, 1, 0xFFE891)
        lots.append((asset, a, x, y, 2))
    for j, (x, y, s) in enumerate(TREE_LOTS):
        palette = (
            [0xBA3E44, 0xE86437, 0xFFA331, 0xFFDC68]
            if j % 3 == 1
            else [0x1D7265, 0x2DA261, 0x6FD744, 0xBEE357]
        )
        box(x, y, 0, 2, 2, s // 2, 0x783B3A)
        for k, col in enumerate(palette):
            span = max(2, round(s * (0.47 - k * k * 0.031)))
            box(x, y, s // 3 + k * max(1, s // 7), span, span, s // 5, col)
    for x, y in [
        (-29, -23),
        (-22, 4),
        (-36, 6),
        (12, 13),
        (19, 5),
        (30, -16),
        (-6, -14),
        (12, -24),
    ]:
        box(x, y, 0, 2, 2, 3, 0x278750)
        box(x, y, 3, 2, 2, 1, 0xFF5F5E)
    return [("Greenway", garden, 0, 0, 0)] + lots


def town(theme):
    scene = assemble(ROOT / "rigs/footfall/heroes-moru/rig.json")
    deck = next(i for i, n in enumerate(scene.doc["nodes"]) if n["name"] == "Deck")
    for asset, volume, x, y, z in street(PLANS[theme]):
        name = INDEX[asset]["title"] if asset in INDEX else asset
        scene.node(
            name,
            deck,
            mesh=scene.mesh(name, volume, PPM),
            translation=[(x - 0.5) / PPM, z / PPM, (9.5 - y) / PPM],
        )
    return scene.bytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("themes", nargs="*", help=", ".join(PLANS))
    args = parser.parse_args()
    output = ROOT / "build/towns"
    output.mkdir(exist_ok=True, parents=True)
    compile_helper()
    for theme in args.themes or PLANS:
        if theme not in PLANS:
            parser.error(f"Unknown theme {theme}")
        file = output / f"moru-{theme}.glb"
        file.write_bytes(town(theme))
        print(file)


if __name__ == "__main__":
    main()
