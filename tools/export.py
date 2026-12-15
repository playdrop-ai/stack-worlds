"""Convert a library volume or individual .vox to a textured GLB in meters."""

import argparse
import io
import json
import struct
import subprocess
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
import vox

ROOT = Path(__file__).resolve().parent.parent
HELPER = ROOT / "build" / ("quads.exe" if os.name == "nt" else "quads")


def compile_helper():
    source = ROOT / "tools/quads.cpp"
    if HELPER.exists() and source.stat().st_mtime <= HELPER.stat().st_mtime:
        return
    HELPER.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            os.environ.get("CXX", "c++"),
            "-std=c++17",
            "-O3",
            str(source),
            "-o",
            str(HELPER),
        ],
        check=True,
    )


def rectangles(a):
    cells = vox.as_cells(a)
    data = struct.pack("<3I", *cells.shape[::-1]) + cells.tobytes()
    buf = subprocess.run(
        [str(HELPER)], input=data, stdout=subprocess.PIPE, check=True
    ).stdout
    n, w, h, faces = struct.unpack_from("<4I", buf)
    geom = np.frombuffer(buf, dtype="<i4", count=n * 9, offset=16).reshape(n, 9)
    tex = np.frombuffer(buf, dtype=np.uint8, offset=16 + n * 36).reshape(h, w, 3)
    return geom, tex, faces


def arrays(q, tw, th, size, ppm, origin=None):
    n = len(q)
    axis, positive, plane, u, v, w, h, tx, ty = q.T
    # Each rectangle has tangent axes U,V with U cross V = +axis.
    i = np.arange(n)
    U = (axis + 1) % 3
    V = (axis + 2) % 3
    pts = np.empty((n, 4, 3), dtype="<f4")
    pts[i, :, axis] = plane[:, None]
    S = np.array([0, 1, 1, 0], dtype="<i4")
    T = np.array([0, 0, 1, 1], dtype="<i4")
    pts[i, :, U] = u[:, None] + w[:, None] * S
    pts[i, :, V] = v[:, None] + h[:, None] * T
    xyz = pts.reshape(-1, 3)
    base = [size[0] / 2, size[1] / 2, 0] if origin is None else origin
    xyz -= base
    xyz /= ppm
    normal = np.zeros((n, 3), dtype="<f4")
    normal[i, axis] = positive * 2 - 1
    uv = np.empty((n, 4, 2), dtype="<f4")
    uv[:, :, 0] = (tx[:, None] + w[:, None] * S) / tw
    uv[:, :, 1] = (ty[:, None] + h[:, None] * T) / th
    faces = (
        i[:, None] * 4 + np.array([[0, 2, 1, 0, 3, 2], [0, 1, 2, 0, 2, 3]])[positive]
    )
    # Right-handed, +Z up to +Y up. Preserve handedness and winding.
    xyz = xyz[:, [0, 2, 1]].copy()
    xyz[:, 2] *= -1
    normal = normal[:, [0, 2, 1]].copy()
    normal[:, 2] *= -1
    index_dtype = "<u2" if 4 * n < 65535 else "<u4"
    return (
        xyz,
        normal.repeat(4, axis=0),
        uv.reshape(-1, 2),
        faces.astype(index_dtype).ravel(),
    )


class Scene:
    def __init__(self, title):
        self.body = bytearray()
        self.doc = {
            "asset": {
                "version": "2.0",
                "generator": "Stack Worlds",
                "extras": {"units": "meters"},
            },
            "scene": 0,
            "scenes": [{"name": title, "nodes": []}],
            "nodes": [],
            "meshes": [],
            "materials": [],
            "textures": [],
            "images": [],
            "samplers": [
                {"magFilter": 9728, "minFilter": 9728, "wrapS": 33071, "wrapT": 33071}
            ],
            "bufferViews": [],
            "accessors": [],
        }
        self.triangles = 0
        self.faces = 0

    def view(self, b, target=None):
        views = self.doc["bufferViews"]
        desc = {"buffer": 0, "byteOffset": len(self.body), "byteLength": len(b)}
        if target:
            desc["target"] = target
        views.append(desc)
        self.body.extend(b)
        self.body.extend(bytes((-len(self.body)) % 4))
        return len(views) - 1

    def array(self, values, target=None, bounds=False):
        dtype = {"<f4": 5126, "<u2": 5123, "<u4": 5125}[values.dtype.str]
        dim = "SCALAR" if values.ndim == 1 else "VEC" + str(values.shape[1])
        desc = {
            "bufferView": self.view(values.tobytes(), target),
            "componentType": dtype,
            "count": len(values),
            "type": dim,
        }
        if bounds:
            desc["min"] = values.reshape(len(values), -1).min(axis=0).tolist()
            desc["max"] = values.reshape(len(values), -1).max(axis=0).tolist()
        self.doc["accessors"].append(desc)
        return len(self.doc["accessors"]) - 1

    def mesh(self, name, a, ppm, origin=None):
        if not (0 < ppm < 1e6):
            raise ValueError("Invalid voxels per meter")
        q, tex, faces = rectangles(a)
        size = list(a.shape[:3][::-1])
        xyz, norm, uv, indices = arrays(
            q, tex.shape[1], tex.shape[0], size, ppm, origin
        )
        self.faces += faces
        self.triangles += len(indices) // 3
        d = self.doc
        image = io.BytesIO()
        Image.fromarray(tex).save(image, format="PNG", compress_level=6)
        mat = len(d["images"])
        d["images"].append(
            {"bufferView": self.view(image.getvalue()), "mimeType": "image/png"}
        )
        d["textures"].append({"source": mat, "sampler": 0})
        d["materials"].append(
            {
                "name": name,
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": mat},
                    "roughnessFactor": 0.86,
                    "metallicFactor": 0,
                },
            }
        )
        attrs = {
            "POSITION": self.array(xyz, 34962, True),
            "NORMAL": self.array(norm, 34962),
            "TEXCOORD_0": self.array(uv, 34962),
        }
        prim = {
            "attributes": attrs,
            "indices": self.array(indices, 34963),
            "material": mat,
        }
        d["meshes"].append(
            {
                "name": name,
                "primitives": [prim],
                "extras": {"voxelsPerMeter": ppm, "gridXYZ": size},
            }
        )
        return len(d["meshes"]) - 1

    def node(self, name, parent=None, **kwargs):
        nodes = self.doc["nodes"]
        i = len(nodes)
        nodes.append(dict(name=name, **kwargs))
        if parent is None:
            self.doc["scenes"][0]["nodes"].append(i)
        else:
            nodes[parent].setdefault("children", []).append(i)
        return i

    def bytes(self):
        self.doc["buffers"] = [{"byteLength": len(self.body)}]
        text = json.dumps(
            self.doc, separators=(",", ":"), ensure_ascii=False, allow_nan=False
        ).encode()
        text += b" " * (-len(text) % 4)
        return (
            b"glTF"
            + struct.pack("<III", 2, 28 + len(text) + len(self.body), len(text))
            + b"JSON"
            + text
            + struct.pack("<I", len(self.body))
            + b"BIN\0"
            + self.body
        )


def write(a, title, ppm, path):
    scene = Scene(title)
    scene.node(title, mesh=scene.mesh(title, a, ppm))
    b = scene.bytes()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b)
    return {"faces": scene.faces, "triangles": scene.triangles, "bytes": len(b)}


def export_model(r):
    a = vox.load(ROOT, r)
    path = ROOT / "build" / "glb" / (r["id"] + ".glb")
    return dict(id=r["id"], **write(a, r["title"], r["voxelsPerMeter"], path))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "entries",
        nargs="*",
        help="Entry or collection IDs. Default exports all designs.",
    )
    parser.add_argument(
        "--extras",
        action="store_true",
        help="Include variations and development pieces",
    )
    parser.add_argument("-j", "--jobs", type=int, default=3)
    parser.add_argument("--input", type=Path, help="Single VOX grid with RGBA palette")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--ppm", type=float, default=4)
    args = parser.parse_args()
    compile_helper()
    if args.input:
        print(
            write(
                vox.read_vox(args.input),
                args.input.stem,
                args.ppm,
                args.output or args.input.with_suffix(".glb"),
            )
        )
        return
    rows = json.loads((ROOT / "library.json").read_text("utf8"))
    chosen = [
        r
        for r in rows
        if r["kind"] != "icon"
        and (args.extras or r["tier"] == "design" or r["id"] in args.entries)
        and (not args.entries or r["set"] in args.entries or r["id"] in args.entries)
    ]
    if not chosen:
        parser.error("No matching 3D models")
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for stats in pool.map(export_model, chosen):
            print(json.dumps(stats), flush=True)


if __name__ == "__main__":
    main()
