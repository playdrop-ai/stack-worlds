"""Game-scale Moru. Run from tools or add tools/ to PYTHONPATH."""

import numpy as np
from lod import reduce_grid


def build(master):
    a = reduce_grid(master, 3, 54)
    assert a.shape == (33, 63, 45, 4)

    def ink(hexcolor):
        return [hexcolor >> 16, (hexcolor >> 8) & 255, hexcolor & 255, 255]

    def dot(x, y, z, c):
        a[z, y, x] = ink(c)

    def paint(x, z, c):
        y = np.flatnonzero(a[z, :, x, 3])[0]
        dot(x, y, z, c)

    # Chunky, matched pupils, flecks, brass bridle and a single jade stone.
    for d in [-1, 1]:
        for z in (12, 13, 14):
            for j in (6, 7, 8, 9):
                x = 22 + j * d
                y = 3 if j in (6, 7) else 4 if j == 8 else 5
                col = 0x1F2332
                if z == 14 and j in (6, 9):
                    col = 0x662D24
                if z == 14 and j == 7:
                    col = 0xFFFDF2
                if z == 12 and j in [7, 8]:
                    col = 0x23BCA0 if j == 7 else 0x0C7678
                if z == 12 and j in [6, 9]:
                    col = 0x74382A
                for k in range(y, 7):
                    dot(x, k, z, col)
        for j in range(6, 10):
            paint(22 + j * d, 15, 0xFFE9B8)
        paint(22 + 8 * d, 11, 0xFFB06F)
        for j in (10, 11):
            paint(22 + j * d, 12 + (j - 10), 0xFFE1A3)
        for j in range(1, 6):
            paint(22 + j * d, 16 + (j + 1) // 3, 0x166267)
        paint(22 + d, 16, 0xE89F3F)
        paint(22 + d * 2, 12, 0x211C2D)
        # Keep the tassels scarlet against pale branches.
        for z in range(19, 29):
            for y in range(13, 27):
                for j in range(15, 20):
                    x = 22 + j * d
                    r, g, b, o = map(int, a[z, y, x])
                    if o and r > g * 1.55 and b > g * 0.44 and r > 85:
                        dot(x, y, z, 0xE3443D if j % 2 else 0xBB2E39)
    paint(22, 15, 0x15645D)
    paint(22, 16, 0x29E1BE)
    paint(22, 17, 0xFFD45B)
    for z in range(18, 21):
        for y in range(20, 63):
            for x in range(45):
                r, g, b, o = map(int, a[z, y, x])
                if o and g > r and g > 2 * b:
                    # A meadow, with low-contrast clusters rather than fine noise.
                    value = (x // 3 * 61 + y // 2 * 31 + x * y // 8) % 23
                    dot(x, y, z, [0xAFC74E, 0xBAD653, 0xC6DB60, 0xB7D756][value % 4])
    return a
