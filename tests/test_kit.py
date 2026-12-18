"""Fast regression checks. Run from the repository root with unittest."""
# ruff: noqa: E402

import json
import shutil
from pathlib import Path
import struct
import sys
import tempfile
import unittest
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "art")]
import animate
import carve
import export
import lod
import moru
import paris
import town
import vox


def parse_glb(binary):
    magic, version, length, json_len, tag = struct.unpack_from("<4sIII4s", binary)
    if (magic, version, length, tag) != (b"glTF", 2, len(binary), b"JSON"):
        raise AssertionError("Bad GLB header")
    return json.loads(binary[20 : 20 + json_len])


class VolumeTest(unittest.TestCase):
    def test_round_trip(self):
        with tempfile.TemporaryDirectory() as work:
            p = Path(work)
            a = np.zeros((3, 2, 4, 4), np.uint8)
            a[2, 0, 3] = [213, 5, 121, 255]
            a[1, 1, 0] = [0, 0, 0, 255]
            a[0, 0, 1] = [220, 255, 100, 255]
            raw, colors = vox.encode(a)
            self.assertEqual(colors, 3)
            (p / "model.vox").write_bytes(raw)
            np.testing.assert_array_equal(a, vox.read_vox(p / "model.vox"))
            vox.layers(a, p / "views.png")
            np.testing.assert_array_equal(
                a, vox.read_layers(p / "views.png", [4, 2, 3])
            )
            a[2, 0, 3, 3] = 60
            with self.assertRaises(ValueError):
                vox.encode(a)
            with self.assertRaises(ValueError):
                vox.encode(np.zeros_like(a))

    def test_wide_volume(self):
        a = np.zeros((2, 2, 258, 4), np.uint8)
        a[0, 0, 255:257] = [109, 11, 38, 255]
        binary, count = vox.encode(a)
        self.assertEqual(count, 1)
        self.assertEqual(binary.count(b"nSHP"), 2)
        self.assertEqual(binary.count(b"nTRN"), 3)
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "wide.vox"
            f.write_bytes(binary)
            with self.assertRaises(ValueError):
                vox.read_vox(f)

    def test_palette_copy(self):
        a = np.zeros((1, 19, 19, 4), np.uint8)
        yy, xx = np.indices((19, 19))
        a[0, :, :, 0] = xx * 11
        a[0, :, :, 2] = yy * 11
        a[..., 3] = 255
        with self.assertRaises(ValueError):
            vox.encode(a)
        data, c = vox.encode(a, reduce_palette=True)
        self.assertEqual(c, 361)
        with tempfile.TemporaryDirectory() as work:
            f = Path(work) / "reduced.vox"
            f.write_bytes(data)
            colors = vox.read_vox(f)
            self.assertTrue(np.all(colors[..., 3] == 255))
            self.assertLessEqual(len(np.unique(vox.as_cells(colors))), 255)

    def test_roadster(self):
        a = carve.from_views(ROOT / "examples/roadster")
        self.assertEqual(a.shape, (12, 34, 16, 4))
        self.assertEqual(np.count_nonzero(a[..., 3]), 3818)
        self.assertEqual(vox.encode(a)[1], 18)

    def test_bad_input(self):
        with tempfile.TemporaryDirectory() as work:
            f = Path(work) / "top.png"
            img = Image.new("RGBA", (4, 4))
            img.putpixel((2, 3), (1, 2, 3, 127))
            img.save(f)
            with self.assertRaisesRegex(ValueError, "semitransparent"):
                carve.image(f)
            img.putpixel((2, 3), (1, 2, 3, 255))
            img.save(f)
            for key in ("side", "front", "back"):
                (Path(work) / (key + ".png")).write_bytes(
                    (ROOT / "examples/roadster" / (key + ".png")).read_bytes()
                )
            with self.assertRaisesRegex(ValueError, "Expected side"):
                carve.from_views(Path(work))

    def test_tower_recipe(self):
        tower = paris.build()
        self.assertEqual(tower.shape, (244, 145, 145, 4))
        self.assertEqual(np.count_nonzero(tower[..., 3]), 143224)
        self.assertFalse(tower[4:28, 72, 72, 3].any())
        np.testing.assert_array_equal(
            tower, vox.read_vox(ROOT / "models/streets/l-paris-eiffel.vox")
        )

    def test_game_scale(self):
        hi = vox.read_layers(ROOT / "masters/footfall/heroes-moru.png", [133, 187, 99])
        low = moru.build(hi)
        self.assertEqual(low.shape, (33, 63, 45, 4))
        np.testing.assert_array_equal(
            low, vox.read_vox(ROOT / "models/footfall/heroes-moru.vox")
        )
        self.assertEqual(np.count_nonzero(low[..., 3]), 21613)
        self.assertLess(
            np.count_nonzero(low[..., 3]) * 20, np.count_nonzero(hi[..., 3])
        )
        self.assertLess(abs(hi.shape[1] / 4 - low.shape[1] / (4 / 3)), 1)

    def test_sparse_proxy(self):
        a = np.zeros((5, 5, 5, 4), np.uint8)
        a[0, 1, 1] = [17, 123, 254, 255]
        b = lod.reduce_grid(a, 2)
        self.assertEqual(b.shape, (3, 3, 3, 4))
        self.assertEqual(np.count_nonzero(b[..., 3]), 1)


class ExportTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        export.compile_helper()

    def test_greedy_faces_and_axes(self):
        a = np.zeros((3, 4, 2, 4), np.uint8)
        a[..., 3] = 255
        a[::2, ::2, ::2, :3] = 42
        q, image, exposed = export.rectangles(a)
        self.assertEqual(len(q), 6)
        self.assertEqual(exposed, 52)
        v, n, uv, idx = export.arrays(q, image.shape[1], image.shape[0], [2, 4, 3], 2)
        np.testing.assert_array_equal(v.min(axis=0), [-0.5, 0, -1])
        np.testing.assert_array_equal(v.max(axis=0), [0.5, 1.5, 1])
        self.assertTrue((uv >= 0).all() and (uv <= 1).all())
        for p, r, s in idx.reshape(-1, 3):
            self.assertGreater(np.dot(np.cross(v[r] - v[p], v[s] - v[p]), n[p]), 0)

    def test_play_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = ROOT / "rigs/footfall/heroes-moru"
            folder = Path(tmp) / "rig"
            shutil.copytree(source, folder)
            path = folder / "rig.json"
            original = animate.build(path)
            rig = json.loads(path.read_text("utf-8"))
            first = rig["clips"][0]
            first["loop"] = True
            path.write_text(json.dumps(rig))
            self.assertEqual(animate.build(path), original)
            first["loop"] = False
            path.write_text(json.dumps(rig))
            actions = parse_glb(animate.build(path))["animations"]
            self.assertEqual(actions[0]["extras"], {"loop": False})
            self.assertTrue(all("extras" not in action for action in actions[1:]))
            first["loop"] = "false"
            path.write_text(json.dumps(rig))
            with self.assertRaisesRegex(ValueError, "boolean"):
                animate.build(path)

    def test_rigs(self):
        for key in [
            "footfall/heroes-moru",
            "wildlife/zoo-peafowl",
            "wildlife/zoo-elephant",
        ]:
            path = ROOT / f"rigs/{key}/rig.json"
            rig = json.loads(path.read_text("utf-8"))
            gltf = parse_glb(animate.build(path))
            self.assertEqual(
                [c["name"] for c in rig["clips"]],
                [c["name"] for c in gltf["animations"]],
            )
            self.assertEqual(len(gltf["nodes"]), len(rig["parts"]))
            self.assertTrue(all("uri" not in i for i in gltf["images"]))

    def test_field_trip(self):
        model = parse_glb(town.town("city"))
        deck = next(n for n in model["nodes"] if n["name"] == "Deck")
        self.assertGreaterEqual(len(deck["children"]), 4)
        self.assertIn("Walk", [a["name"] for a in model["animations"]])


class LibraryTest(unittest.TestCase):
    def test_collections(self):
        rows = json.loads((ROOT / "library.json").read_text("utf-8"))
        primary = [r["id"] for r in rows if r["tier"] == "design"]
        themes = json.loads((ROOT / "collections.json").read_text("utf-8"))
        self.assertEqual(len(primary), len(set(primary)))
        self.assertCountEqual(
            primary, [key for t in themes["themes"] for key in t["designs"]]
        )
        for t in themes["themes"]:
            self.assertTrue(set(t["games"]).issubset(themes["games"]))
        for r in rows:
            self.assertTrue((ROOT / r["file"]).is_file(), r["id"])


if __name__ == "__main__":
    unittest.main()
