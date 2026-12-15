"""Paris, late afternoon. An open lattice tower above a tree-lined promenade.

The four legs span 91 cells. Pinnacle 240 cells above the plaza.
Decks rise 41, 84 and 201 cells above the plaza. All geometry is cubic.
"""

from math import ceil, sqrt
import numpy as np

IRON = 0x553742
DARK = 0x382E40
RUST = 0x995242
BRONZE = 0xBD7045
SUN = 0xE39850
GOLD = 0xFFC369
CREAM = 0xFFEFC4
TEAL = 0x266281
GLASS = 0x69BDD0
SLATE = 0x374360
PAVER = 0xE1B781


def build():
    # Local z=0 on the plaza. Four samples below hold the stone island.
    n = 145
    grid = np.zeros((244, n, n, 4), np.uint8)

    def box(x0, y0, z0, x1, y1, z1, c):
        x0, x1 = sorted([round(x0) + n // 2, round(x1) + n // 2])
        y0, y1 = sorted([round(y0) + n // 2, round(y1) + n // 2])
        z0, z1 = sorted([round(z0) + 4, round(z1) + 4])
        assert x0 >= 0 and y0 >= 0 and z0 >= 0 and x1 < n and y1 < n and z1 < 244
        grid[z0 : z1 + 1, y0 : y1 + 1, x0 : x1 + 1] = [
            c >> 16,
            (c >> 8) & 255,
            c & 255,
            255,
        ]

    def tile(x, y, z, c, r=0):
        box(x - r, y - r, z, x + r, y + r, z, c)

    def rot(x, y, k):
        return [(x, y), (-y, x), (-x, -y), (y, -x)][k]

    def stroke(k, a, b, c, r=0):
        x, y, z = a
        u, v, w = b
        count = ceil(max(abs(u - x), abs(v - y), abs(w - z)) * 1.75)
        for f in np.linspace(0, 1, count + 1):
            tile(*rot(x + (u - x) * f, y + (v - y) * f, k), z + (w - z) * f, c, r)

    def band(z, r, c, thick=1):
        for k in range(4):
            box(*rot(-r, r - thick + 1, k), z, *rot(r, r, k), z, c)

    def plate(z, r, c):
        box(-r, -r, z, r, r, z, c)

    # A few rhythmic accents around a deliberately quiet base.
    plate(-4, 69, SLATE)
    plate(-3, 71, 0xA77759)
    plate(-2, 72, 0xEAB880)
    plate(-1, 72, 0xFCE4AC)
    plate(-1, 70, 0xC99969)
    plate(-1, 69, 0xF2CE93)
    band(-1, 52, PAVER, 2)
    band(-1, 48, 0xFFEDB9)
    for k in range(4):
        for sign in [-1, 1]:
            box(*rot(11 * sign, 56, k), 0, *rot(68 * sign, 68, k), 0, 0xF3DDA8)
            box(*rot(12 * sign, 57, k), 0, *rot(67 * sign, 67, k), 0, 0x70A255)
            box(*rot(13 * sign, 58, k), 0, *rot(66 * sign, 66, k), 0, 0x96C154)
            for x in [16, 28, 40, 52, 64]:
                cx, cy = rot(x * sign, 62, k)
                if abs(cx) == 64:
                    continue
                tile(cx, cy, 1, 0x256E55, 2)
                box(cx, cy, 1, cx, cy, 6, 0x744B40)
                tall = (x // 12 + k) % 2
                for i, r in enumerate([2, 3, 4, 4, 4, 4, 3, 3, 2]):
                    color = [
                        0x27604D,
                        0x317654,
                        0x449356,
                        0x58A84F,
                        0x76B94C,
                        0x94C753,
                        0xA8D85D,
                        0xBEDE72,
                        0xDDE875,
                    ][i]
                    if tall:
                        color = [
                            0x215847,
                            0x26715A,
                            0x2B8962,
                            0x3F9766,
                            0x52AA5C,
                            0x73B758,
                            0x8BCD63,
                            0xA8DE69,
                            0xC4E678,
                        ][i]
                    tile(cx, cy, 5 + i + tall, color, r)
            for x in [8, 50]:
                xx, yy = rot(x * sign, 53, k)
                tile(xx, yy, 0, SLATE, 1)
                box(xx, yy, 1, xx, yy, 5, SLATE)
                tile(xx, yy, 5, GOLD, 1)
                tile(xx, yy, 6, CREAM, 1)
                tile(xx, yy, 7, IRON)
            stroke(k, (sign * 8, 4, -1), (sign * 8, 70, -1), PAVER)
            stroke(k, (sign * 18, 12, -1), (sign * 52, 46, -1), CREAM)
        # Four chamfered stone feet.
        for z, r, c in [
            (0, 9, 0x976752),
            (1, 9, 0xC18967),
            (2, 9, 0xFAD191),
            (3, 8, CREAM),
            (4, 8, IRON),
        ]:
            xx, yy = rot(36, 36, k)
            tile(xx, yy, z, c, r)
        for y in [48, 49, 50]:
            stroke(k, (27, y, 0), (45, y, 0), 0xD3A37B)
        for j in range(6):
            xx, yy = rot(55, 27 + j * 4, k)
            tile(xx, yy, 1, 0x367456)
    # Piecewise sloping legs. Each leg is an open iron box.
    levels = [
        (4, 44, 27),
        (12, 40, 24),
        (20, 36, 21),
        (28, 32, 19),
        (35, 29, 17),
        (40, 27, 16),
        (47, 24, 14),
        (54, 21, 12),
        (62, 19, 10),
        (69, 17, 9),
        (76, 15, 8),
        (83, 14, 7),
        (89, 13, 6),
        (96, 12, 5),
        (105, 11, 5),
        (115, 10, 4),
        (125, 9, 4),
        (137, 8, 3),
        (149, 7, 3),
        (162, 6, 2),
        (175, 5, 2),
        (187, 5, 2),
        (201, 4, 1),
    ]
    for k in range(4):
        for j, ((z, a, b), (t, c, d)) in enumerate(zip(levels, levels[1:])):
            if z < 86:
                # Horizontal girders and interlaced cross-braces visible through the arches.
                for i in [0, 1]:
                    r = [a, b][i]
                    s = [c, d][i]
                    stroke(k, (b, r, z), (a, r, z), RUST)
                    stroke(k, (b, r, z), (d, s, t), IRON)
                    stroke(k, (a, r, z), (c, s, t), IRON)
                    stroke(k, (a, r, z), (d, s, t), BRONZE if i == 0 else IRON)
                    stroke(k, (b, r, z), (c, s, t), RUST)
                    stroke(k, (r, b, z), (r, a, z), IRON)
                    stroke(k, (r, b, z), (s, d, t), RUST)
                    stroke(k, (r, a, z), (s, d, t), IRON)
                    stroke(k, (r, b, z), (s, c, t), BRONZE if i == 0 else IRON)
                stroke(k, (a - 1, a, z), (c - 1, c, t), SUN)
                stroke(k, (a, a - 1, z), (c, c - 1, t), BRONZE)
                stroke(k, (b + 1, a, z), (d + 1, c, t), BRONZE)
                stroke(k, (a, b, z), (c, d, t), BRONZE)
                stroke(k, (b, a + 1, z), (a, a + 1, z), SUN)
                # Highlight the small viewing elevators.
                if j in (1, 8):
                    xx, yy = rot((a + b) // 2, a, k)
                    for h, col in [
                        (1, DARK),
                        (2, 0xBF402E),
                        (3, 0xF05E32),
                        (4, TEAL),
                        (5, GOLD),
                    ]:
                        tile(xx, yy, z + h, col, 2)
            else:
                stroke(k, (-a, a, z), (a, a, z), BRONZE)
                stroke(k, (-a, a, z), (c, c, t), RUST if j % 2 else BRONZE)
                stroke(k, (a, a, z), (-c, c, t), IRON)
                stroke(k, (a, a, z), (c, c, t), BRONZE)
                stroke(k, (a - 1, a, z), (c - 1, c, t), SUN)
                if a >= 8:
                    stroke(k, (0, a, z), (0, c, t), IRON)
                    stroke(k, (-a, a, z + 1), (a, a, z + 1), IRON)
                if j % 2 == 0:
                    stroke(k, (-a, a + 1, z), (a, a + 1, z), SUN)
        # Bowed arch with steel ribs between the chord and the lower platform.
        for x in range(-29, 30):
            z = round(10 + 24 * sqrt(max(0, 1 - (x / 30) ** 2)))
            y = round(np.interp(z, [4, 12, 20, 28, 35, 40], [44, 40, 36, 32, 29, 27]))
            for offset, col in [(-1, DARK), (0, RUST), (1, SUN), (2, IRON)]:
                tile(*rot(x, y, k), z + offset, col)
            if x % 3 == 0:
                stroke(k, (x, y, z + 1), (x, 27, 39), BRONZE)
            if abs(x) % 6 == 0:
                tile(*rot(x, y + 1, k), z + 1, GOLD)
        for z in (48, 54, 61, 69, 76):
            d = round(np.interp(z, [41, 54, 69, 83], [15, 12, 9, 7]))
            r = round(np.interp(z, [41, 54, 69, 83], [27, 21, 17, 14]))
            stroke(k, (-d, r, z), (d, r, z), RUST)
            stroke(k, (d, r, z), (-d + 1, r - 1, z + 6), BRONZE)
            stroke(k, (-d, r, z), (d - 1, r - 1, z + 6), IRON)
    # Blue-glass restaurants, iron galleries, and a narrow beacon.
    for z, r, depth in [(41, 29, 5), (84, 16, 4), (201, 7, 6)]:
        band(z - 3, r - 2, IRON, 3)
        band(z - 2, r - 1, RUST, 3)
        band(z - 1, r, BRONZE, 2)
        plate(z, r, GOLD)
        plate(z, r - 1, SLATE)
        band(z + 1, r, DARK)
        for j in range(2, depth):
            band(z + j, r - 2, GLASS if j == depth - 1 else TEAL)
        for k in range(4):
            for x in range(-r + 2, r - 1, 3):
                stroke(k, (x, r - 2, z + 1), (x, r - 2, z + depth), IRON)
                tile(*rot(x, r, k), z + 1, CREAM)
        band(z + depth, r - 1, BRONZE, 4)
        band(z + depth + 1, r - 1, SUN, 4)
    for z in range(207, 240):
        r = 4 if z < 212 else 3 if z < 216 else 2 if z < 220 else 1 if z < 227 else 0
        tile(0, 0, z, CREAM if z > 218 else BRONZE, r)
    for z in (208, 211, 215, 218, 222, 228, 234):
        tile(
            0,
            0,
            z,
            GOLD if z < 218 else 0xEA5B3B,
            4 if z < 212 else 2 if z < 219 else 1,
        )
    tile(0, 0, 239, 0xEE5935)
    return grid
