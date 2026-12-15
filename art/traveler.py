"""Split Moru into editable pieces. Add a walking cycle and a level building pad."""

import json
import math
import sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import vox  # noqa: E402

MODEL = "footfall/heroes-moru"
SCALE = 4 / 3
ORIGIN = [22.5, 31.5, 0]
TAU = math.tau


def gltf(shift):
    x, y, z = shift
    return np.asarray([x, z, -y]) / SCALE


def quaternion(pitch=0, yaw=0, roll=0):
    # R_y(yaw) R_x(pitch) R_z(roll) in glTF's right-handed frame.
    x, y, z = pitch / 2, yaw / 2, roll / 2
    a, b, c = math.cos(x), math.cos(y), math.cos(z)
    d, e, f = math.sin(x), math.sin(y), math.sin(z)
    return [
        b * d * c + e * a * f,
        e * a * c - b * d * f,
        b * a * f - e * d * c,
        b * a * c + e * d * f,
    ]


def pack(arr):
    return (np.round(np.asarray(arr), 6) + 0.0).tolist()


def rig(out):
    a = vox.read_vox(ROOT / "models" / (MODEL + ".vox"))
    z, y, x = np.indices(a.shape[:3])
    filled = a[..., 3] > 0
    head = (
        (y < 18) & (z >= 5) | (z >= 20) | ((z == 19) & (y < 20) & ((x < 9) | (x > 35)))
    )
    tail = (y >= 52) & (z <= 13)
    deck = (z >= 17) & (~head)
    masks = {}
    for name, cy in [("Front", 22.5), ("Hind", 44.5)]:
        for side, cx in [("L", 14.0), ("R", 31.0)]:
            limb = (abs(x + 0.5 - cx) < 5.65) & (abs(y + 0.5 - cy) < 6.65) & (z <= 8)
            limb &= ~head & ~tail
            masks[name + side] = (limb, cx, cy)
    body = ~(head | tail | deck)
    for mask, _, _ in masks.values():
        body &= ~mask
    out.mkdir(parents=True, exist_ok=True)
    pieces, pivots, ids = [], [], {}
    merged = np.zeros_like(a)

    def piece(name, parent, pivot, mask):
        sel = mask & filled
        merged[sel] = a[sel]
        cells = np.argwhere(sel)
        lo = cells.min(axis=0)
        hi = cells.max(axis=0) + 1
        obj = np.zeros_like(a)
        obj[sel] = a[sel]
        cropped = obj[tuple(slice(start, stop) for start, stop in zip(lo, hi))]
        index = len(pieces)
        file = f"{index:02d}-{name}.vox"
        (out / file).write_bytes(vox.encode(cropped)[0])
        origin = ORIGIN if parent is None else pivots[ids[parent]]
        ids[name] = index
        pivots.append(pivot)
        pieces.append(
            dict(
                name=name,
                parent=-1 if parent is None else ids[parent],
                file=file,
                pivotXYZ=pack(np.array(pivot) - lo[::-1]),
                translation=pack(gltf(np.array(pivot) - origin)),
            )
        )

    # Share a narrow strip of voxels underneath each seam, like a ball joint.
    piece(
        "Body",
        None,
        [22.5, 34, 13],
        body | ((z >= 8) & (z < 17) & (y >= 17) & (y < 53)),
    )
    piece("Deck", "Body", [22.5, 34.5, 20], deck)
    piece("Head", "Body", [22.5, 17, 12], head | ((y == 18) & (z >= 8) & (z <= 16)))
    piece("Tail", "Body", [22.5, 52, 10], tail | ((y == 51) & (z < 14)))
    for name, (limb, cx, cy) in masks.items():
        piece(name, "Body", [cx, cy, 8], limb & (z >= 3))
        piece(name + "Paw", name, [cx, cy, 3.5], limb & (z <= 3))
    if not np.array_equal(a, merged):
        raise ValueError("Missing cells")

    def clip(name, duration, count):
        channels = {}
        for i in range(count):
            u = i / count
            f = u * TAU
            walking = name == "Walk"
            call = name == "Call"

            def key(node, prop, value):
                channels.setdefault((ids[node], prop), []).append(
                    [duration * u, *value]
                )

            def move(node, x, y, z):
                key(
                    node,
                    "translation",
                    np.array(pieces[ids[node]]["translation"])
                    + np.array([x, y, z]) / SCALE,
                )

            bob = (
                (0.11 - 0.11 * math.cos(f * 4)) if walking else 0.053 * math.sin(f) ** 2
            )
            swing = 0.225 * math.sin(f) if walking else 0
            move("Body", swing, bob, 0)
            tilt = 0.024 * math.sin(2 * f) if walking else 0.004 * math.sin(f)
            key("Body", "rotation", quaternion(tilt))
            key("Deck", "rotation", quaternion(-tilt * 0.91))
            lift = math.sin(f / 2) ** 4 if call else 0
            nod = 0.036 * math.sin(f * 2) - lift * 0.26
            key(
                "Head",
                "rotation",
                quaternion(
                    nod,
                    0.048 * math.cos(f) + lift * 0.107 * math.sin(f * 2),
                    -0.034 * math.sin(f),
                ),
            )
            key(
                "Tail",
                "rotation",
                quaternion(
                    0.095 * math.cos(2 * f), 0.34 * math.sin((3 if call else 2) * f)
                ),
            )
            for j, (limb, (_, cx, cy)) in enumerate(masks.items()):
                phase = (u + [0, 0.5, 0.73, 0.23][j]) % 1
                stance = 0.67
                if not walking:
                    step = height = 0
                elif phase < stance:
                    step = 1.8 * (1 - 2 * phase / stance)
                    height = 0
                else:
                    t = (phase - stance) / (1 - stance)
                    step = -1.8 * math.cos(math.pi * t)
                    height = 1.01 * math.sin(t * math.pi) ** 2
                angle = -math.asin(step / 4.5)
                key(limb, "rotation", quaternion(angle - tilt))
                key(limb + "Paw", "rotation", quaternion(-angle))
                # Counter the vertical motion at the hip during stance.
                dy = -5 * (math.cos(tilt) - 1) + (cy - 34) * math.sin(tilt)
                move(
                    limb,
                    -0.7 * swing,
                    (height - bob - dy - 4.5 * (1 - math.cos(angle))) / math.cos(tilt),
                    0,
                )
        tracks = []
        for (index, prop), keys in channels.items():
            if all(
                np.max(np.abs(np.asarray(k[1:]) - keys[0][1:])) < 1e-7 for k in keys[1:]
            ):
                continue
            tracks.append(
                dict(
                    node=index, path=prop, keys=pack(keys + [[duration, *keys[0][1:]]])
                )
            )
        return dict(name=name, tracks=tracks)

    data = dict(
        version=1,
        model=MODEL,
        title="Moru the citadel bearer",
        voxelsPerMeter=SCALE,
        parts=pieces,
        clips=[clip("Idle", 4, 48), clip("Walk", 3.4, 80), clip("Call", 3.8, 76)],
    )
    (out / "rig.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    rig(ROOT / "rigs" / MODEL)
