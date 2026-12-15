"""Make a coarser, color-limited proxy of a dense model.

Keep thin features when a clump is almost empty. Select among actual occupied
colors to avoid a transparent or washed-out fringe along silhouettes.
"""

import numpy as np
from PIL import Image


def reduce_grid(a, step=2, colors=56):
    if step < 1 or step > 16 or not 2 <= colors <= 255:
        raise ValueError("Invalid step or color count")
    h, d, w = a.shape[:3]

    def pad(n):
        return ((-n % step) // 2, (-n % step + 1) // 2)

    z, y, x = pad(h), pad(d), pad(w)
    b = np.pad(a, ((0, sum(z)), y, x, (0, 0)))
    H, D, W = [n // step for n in b.shape[:3]]
    block = (
        b.reshape(H, step, D, step, W, step, 4)
        .transpose(0, 2, 4, 1, 3, 5, 6)
        .reshape(-1, step**3, 4)
    )
    mask = block[:, :, 3] != 0
    filled = mask.sum(axis=1)
    chosen = filled >= max(1, round(step**3 * 0.08))
    # A middle slice is a better estimate of the intended color than noise on
    # the edge of an adjacent material. Prefer a visible surface over infill.
    g = np.indices((step,) * 3).reshape(3, -1).T
    weights = 1.0 / (1 + np.sum((g - (step - 1) * 0.5) ** 2, axis=1) * 0.43)
    rgb = block[chosen, :, :3].astype("f4")
    active = mask[chosen]
    value = rgb.max(axis=2)
    saturation = value - rgb.min(axis=2)
    vote = (
        weights[None, :] * (1 + 0.18 * saturation / 255 + 0.2 * value / 255)
    ) * active
    mean = np.sum(vote[:, :, None] * rgb, axis=1) / np.maximum(
        vote.sum(axis=1, keepdims=True), 0.0001
    )
    cost = np.sum((rgb - mean[:, None, :]) ** 2, axis=-1)
    cost += np.where(active, (1 - weights[None, :]) * 860, 1e7)
    samples = rgb[np.arange(len(rgb)), cost.argmin(axis=1)].astype("uint8")
    pic = Image.fromarray(samples[None, :, :]).quantize(
        colors=colors, method=Image.Quantize.MEDIANCUT
    )
    out = np.zeros((len(block), 4), np.uint8)
    out[chosen, :3] = np.asarray(pic.convert("RGB"))[0]
    out[chosen, 3] = 255
    return out.reshape(H, D, W, 4)
