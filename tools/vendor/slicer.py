"""Core visual hull routines from Daniel White's sprite-stacking.

Source: https://github.com/danielwh2/sprite-stacking
Original file: skills/sprite-stacking/scripts/views_to_slices.py
Copyright (c) 2026 Daniel White. MIT, see LICENSE in this directory.
Only the dependencies of carve() and the function itself are included.
"""
from __future__ import annotations

import numpy as np


def _edge_row(view: np.ndarray, row: int, length: int) -> np.ndarray | None:
    xs = np.nonzero(view[row, :, 3])[0]
    if len(xs) == 0:
        return None
    idx = np.clip(np.arange(length), int(xs[0]), int(xs[-1]))
    return view[row, idx, :3]


def bevel_occ(occ: np.ndarray, passes: int = 1) -> np.ndarray:
    """Chamfer harsh 3-axis outer box corners while preserving flat faces and thin 1-2px features."""
    out = occ.copy()
    for _ in range(max(0, int(passes))):
        p = np.pad(out, 1, mode="constant", constant_values=False)
        xm, xp = p[1:-1, 1:-1, :-2], p[1:-1, 1:-1, 2:]
        ym, yp = p[1:-1, :-2, 1:-1], p[1:-1, 2:, 1:-1]
        zm, zp = p[:-2, 1:-1, 1:-1], p[2:, 1:-1, 1:-1]
        miss_x = ~xm | ~xp
        miss_y = ~ym | ~yp
        miss_z = ~zm | ~zp
        n6 = xm.astype(np.uint8) + xp + ym + yp + zm + zp
        # Solid 3-axis box corner has 3 occupied 6-neighbors; thin posts (1) and fins (2) stay intact.
        out &= ~(out & miss_x & miss_y & miss_z & (n6 >= 3))
    return out


def carve(
    top: np.ndarray,
    side: np.ndarray,
    front: np.ndarray,
    back: np.ndarray,
    shade: float = 0.0,
    round_: bool = False,
    bevel: int = 0,
) -> np.ndarray:
    """Visual-hull carve into slices [z, y, x, rgba], z=0 on the ground."""
    L, W = top.shape[:2]
    H = side.shape[0]
    top_mask = top[..., 3] > 0
    occ = np.zeros((H, L, W), dtype=bool)
    yy_grid = xx_grid = None
    for z in range(H):
        r = H - 1 - z
        along = side[r, :, 3] > 0
        across = (front[r, :, 3] > 0) | (back[r, :, 3] > 0)
        occ[z] = top_mask & along[:, None] & across[None, :]
        if round_ and along.any() and across.any():
            # Lathe: clip the row to the ellipse its side and front spans describe. The hull alone
            # gives (widest top disk) & (square), so a tower narrower than its base carves square.
            ys, xs = np.nonzero(along)[0], np.nonzero(across)[0]
            if not (along[ys[0] : ys[-1] + 1].all() and across[xs[0] : xs[-1] + 1].all()):
                continue  # a gap in the row means separate posts, ropes or legs: keep them square
            if yy_grid is None:
                yy_grid, xx_grid = np.mgrid[0:L, 0:W]
            ry, rx = (ys[-1] - ys[0]) / 2 + 0.5, (xs[-1] - xs[0]) / 2 + 0.5
            occ[z] &= ((yy_grid - (ys[0] + ys[-1]) / 2) / ry) ** 2 + ((xx_grid - (xs[0] + xs[-1]) / 2) / rx) ** 2 < 1

    if bevel > 0:
        occ = bevel_occ(occ, passes=bevel)

    vol = np.zeros((H, L, W, 4), dtype=np.uint8)
    covered = np.zeros((L, W), dtype=bool)
    ix = np.arange(W)[None, :].repeat(L, 0)
    iy = np.arange(L)[:, None].repeat(W, 1)
    top_rgb = top[..., :3]

    for z in range(H - 1, -1, -1):
        r = H - 1 - z
        above = covered.copy()
        o = occ[z]
        covered |= o
        if not o.any():
            continue
        d = np.stack(
            [
                ix - np.maximum.accumulate(np.where(~o, ix, -1), axis=1),
                np.minimum.accumulate(np.where(~o, ix, W)[:, ::-1], axis=1)[:, ::-1] - ix,
                iy - np.maximum.accumulate(np.where(~o, iy, -1), axis=0),
                np.minimum.accumulate(np.where(~o, iy, L)[::-1], axis=0)[::-1] - iy,
            ]
        )
        face, depth = d.argmin(0), d.min(0)
        # Higher slices within 2px, corners included: views disagree by 1-2px at colour boundaries.
        pad_a = np.pad(above, 2)
        near_above = np.zeros_like(above)
        for dy in range(5):
            for dx in range(5):
                near_above |= pad_a[dy : dy + L, dx : dx + W]

        # Vectorized per-voxel colouring (matches scalar carve logic exactly)
        is_steep_step = (~above) & (depth <= 2) & near_above
        use_top = (~above) & (~is_steep_step)
        if z + 1 < H:
            use_above = above & (depth > 2) & (vol[z + 1, :, :, 3] > 0)
        else:
            use_above = np.zeros((L, W), dtype=bool)

        side_row = _edge_row(side, r, L)
        back_row = _edge_row(back, r, W)
        front_row = _edge_row(front, r, W)

        edge_rgb = top_rgb.copy()
        if side_row is not None:
            m = face < 2
            edge_rgb[m] = np.broadcast_to(side_row[:, None, :], (L, W, 3))[m]
        if back_row is not None:
            m = face == 2
            edge_rgb[m] = np.broadcast_to(back_row[None, :, :], (L, W, 3))[m]
        if front_row is not None:
            m = face > 2
            edge_rgb[m] = np.broadcast_to(front_row[None, :, :], (L, W, 3))[m]

        slice_rgb = np.where(use_top[..., None], top_rgb, edge_rgb)
        if z + 1 < H:
            slice_rgb = np.where(use_above[..., None], vol[z + 1, :, :, :3], slice_rgb)

        if shade:
            shade_mask = (above | is_steep_step) & (depth <= 2) & o
            if shade_mask.any():
                factor = 1.0 - shade * (1.0 - z / max(H - 1, 1)) - shade * 0.4
                shaded = np.clip(slice_rgb[shade_mask].astype(float) * factor, 0, 255).astype(np.uint8)
                slice_rgb = slice_rgb.copy()
                slice_rgb[shade_mask] = shaded

        vol[z, o, :3] = slice_rgb[o]
        vol[z, o, 3] = 255
    return vol
