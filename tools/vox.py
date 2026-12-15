"""Portable, deterministic MagicaVoxel 150 and layered PNG interchange.

Array order is Z, Y, X with a trailing RGBA channel. No external services.
Zero alpha is empty. All solid samples must have full opacity for VOX output.
"""

import math
from pathlib import Path
import struct
import numpy as np
from PIL import Image


def as_cells(a):
    if a.ndim != 4 or a.shape[-1] != 4 or a.dtype != np.uint8 or min(a.shape) < 1:
        raise ValueError("Expected a uint8 [z,y,x,4] array")
    return np.ascontiguousarray(a).view("<u4").reshape(a.shape[:3])


def layers(a, filename):
    """Pack Z-first slices left to right into a near-square image."""
    h, d, w = as_cells(a).shape
    cols = max(1, min(h, math.ceil(math.sqrt(d * h / w))))
    rows = (h + cols - 1) // cols
    pad = np.zeros((cols * rows, d, w, 4), np.uint8)
    pad[:h] = a
    image = pad.reshape(rows, cols, d, w, 4).transpose(0, 2, 1, 3, 4)
    Image.fromarray(image.reshape(rows * d, cols * w, 4)).save(
        filename, compress_level=8
    )
    return cols


def read_layers(path, size):
    w, d, h = size
    with Image.open(path) as im:
        if im.width % w or im.height % d or im.width * im.height < w * d * h:
            raise ValueError("Invalid layer dimensions")
        a = np.asarray(im.convert("RGBA"))
        return (
            a.reshape(im.height // d, d, im.width // w, w, 4)
            .transpose(0, 2, 1, 3, 4)
            .reshape(-1, d, w, 4)[:h]
            .copy()
        )


def _i(*nums):
    return struct.pack("<" + "i" * len(nums), *nums)


def _chunk(name, data=b"", children=b""):
    return name + _i(len(data), len(children)) + data + children


def _dict(items):
    def text(s):
        raw = str(s).encode()
        return _i(len(raw)) + raw

    return _i(len(items)) + b"".join(text(k) + text(v) for k, v in items.items())


def _models(a, ids):
    """Tile oversized grids on even boundaries into a single MagicaVoxel scene."""
    h, d, w = a.shape
    bodies, pieces = [], []
    for z in range(0, h, 256):
        for y in range(0, d, 256):
            for x in range(0, w, 256):
                grid = ids[z : z + 256, y : y + 256, x : x + 256]
                lz, ly, lx = grid.shape
                nz = np.flatnonzero(grid)
                if len(nz) == 0:
                    continue
                xyzi = np.empty((len(nz), 4), dtype=np.uint8)
                xyzi[:, 0] = nz % lx
                xyzi[:, 1] = nz // lx % ly
                xyzi[:, 2] = nz // (lx * ly)
                xyzi[:, 3] = grid.ravel()[nz]
                bodies.extend(
                    (
                        _chunk(b"SIZE", _i(lx, ly, lz)),
                        _chunk(b"XYZI", _i(len(nz)) + xyzi.tobytes()),
                    )
                )
                pieces.append((x + lx // 2 - w // 2, y + ly // 2 - d // 2, z + lz // 2))
    if not pieces:
        raise ValueError("Empty model")
    if max(a.shape) > 256:
        bodies.append(_chunk(b"nTRN", _i(0) + _dict({}) + _i(1, -1, -1, 1) + _dict({})))
        children = [2 + 2 * i for i in range(len(pieces))]
        bodies.append(_chunk(b"nGRP", _i(1) + _dict({}) + _i(len(pieces), *children)))
        for i, (idx, xyz) in enumerate(zip(children, pieces)):
            t = _dict({"_t": "%d %d %d" % xyz})
            bodies.append(
                _chunk(
                    b"nTRN",
                    _i(idx)
                    + _dict({"_name": "Section " + str(i + 1)})
                    + _i(idx + 1, -1, 0, 1)
                    + t,
                )
            )
            bodies.append(
                _chunk(b"nSHP", _i(idx + 1) + _dict({}) + _i(1, i) + _dict({}))
            )
    return b"".join(bodies)


def encode(a, reduce_palette=False):
    cells = as_cells(a)
    alpha = cells >> 24
    if np.any((alpha > 0) & (alpha < 255)):
        raise ValueError("Partial opacity is unsupported")
    sel = np.flatnonzero(alpha)
    if not sel.size:
        raise ValueError("Empty model")
    colors, inv, freq = np.unique(
        cells.ravel()[sel], return_inverse=True, return_counts=True
    )
    inv = inv.ravel()
    original = len(colors)
    if original > 255:
        if not reduce_palette:
            raise ValueError(
                f"{original} colors. Set reduce_palette=True to make a palette-limited copy."
            )
        # Weighted median cut over the used colors. Duplicate rows according to
        # sqrt(frequency) so that a single trim pixel can still keep its hue.
        rgb = colors.view(np.uint8).reshape(-1, 4)[:, :3].copy()
        weights = np.maximum(1, np.sqrt(freq).astype(int))
        training = np.repeat(rgb, weights, axis=0)
        sample = Image.fromarray(training[None, :, :]).quantize(
            colors=255, method=Image.Quantize.MEDIANCUT
        )
        lookup = np.asarray(sample)[0][np.cumsum(weights) - 1]
        palette = np.array(sample.getpalette(), np.uint8).reshape(-1, 3)
        rgba = np.full((len(palette), 4), 255, np.uint8)
        rgba[:, :3] = palette
        colors = rgba.view("<u4").ravel()
        inv = lookup[inv].astype(int)
    ids = np.zeros(cells.shape, dtype=np.uint8)
    ids.ravel()[sel] = inv + 1
    body = _models(cells, ids) + _chunk(
        b"RGBA", colors.astype("<u4").tobytes().ljust(1024, b"\0")
    )
    return b"VOX " + _i(150) + _chunk(b"MAIN", children=body), original


def read_vox(path):
    """Read a single VOX 150 volume using a custom RGBA palette.

    Deliberately reject scene files, to avoid silently misplacing their parts.
    Use load() for the lossless layered masters of large scenes.
    """
    data = Path(path).read_bytes()
    if data[:12] != b"VOX " + _i(150) + b"MAIN" or len(data) < 20:
        raise ValueError("Expected a VOX 150 MAIN chunk")
    size = palette = points = None
    i = 20
    while i < len(data):
        tag, n, k = struct.unpack_from("<4sII", data, i)
        i += 12
        if n + k > len(data) - i:
            raise ValueError("Invalid chunk size")
        if tag == b"SIZE":
            if size is not None:
                raise ValueError("Multiple volumes require the scene importer")
            size = struct.unpack_from("<3I", data, i)
            if n != 12 or min(size) < 1 or max(size) > 256:
                raise ValueError("Bad size")
        elif tag == b"XYZI":
            count = struct.unpack_from("<I", data, i)[0]
            if n != 4 + count * 4 or count > 256**3:
                raise ValueError("Bad cell count")
            points = np.frombuffer(
                data, np.uint8, offset=i + 4, count=count * 4
            ).reshape(-1, 4)
        elif tag == b"RGBA":
            if n != 1024:
                raise ValueError("Bad palette")
            palette = np.frombuffer(data, np.uint8, offset=i, count=1024).reshape(-1, 4)
        i += n + k
    if (
        size is None
        or palette is None
        or points is None
        or len(points) == 0
        or (points[:, 3] == 0).any()
    ):
        raise ValueError("Missing volume or palette")
    if np.any(points[:, :3].max(axis=0) >= np.array(size)):
        raise ValueError("Bad cell coordinate")
    out = np.zeros((*size[::-1], 4), np.uint8)
    x, y, z, c = points.T
    out[z, y, x] = palette[c - 1]
    return out


def load(root, record):
    """Load the highest-fidelity source of an entry."""
    if "master" in record:
        return read_layers(Path(root) / record["master"], record["size"])
    return read_vox(Path(root) / record["file"])
