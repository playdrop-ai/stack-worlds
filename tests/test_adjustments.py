"""Regression checks for edits that can be hard to catch in still images."""
# ruff: noqa: E402

import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import customize
import vox


class VariantTest(unittest.TestCase):
    def test_swap_colors(self):
        a = np.array([[[[3, 1, 2, 255], [1, 2, 3, 255], [1, 2, 3, 0]]]], np.uint8)
        found = set()
        mapping = customize.colors(["030102=010203", "010203=030102"])
        b = customize.recolor(a, mapping, found)
        self.assertEqual(found, set(mapping))
        np.testing.assert_array_equal(a[0, 0, [1, 0, 2]], b[0, 0])
        self.assertEqual(list(a[0, 0, 0]), [3, 1, 2, 255])

    def test_icons(self):
        src = np.array([[[171, 205, 239, 255], [0, 0, 0, 0]]], np.uint8)
        icon = {"kind": "icon", "id": "example/test"}
        with tempfile.TemporaryDirectory() as where:
            root = Path(where)
            customize.write_copy(
                root, icon, src, 3, 1, customize.colors(["ABCDEF=339955"])
            )
            with Image.open(root / "icon.png") as image:
                self.assertEqual(image.size, (6, 3))
                self.assertEqual(image.getpixel((2, 1)), (51, 153, 85, 255))
                self.assertEqual(image.getpixel((3, 1)), (0, 0, 0, 0))
            with self.assertRaises(ValueError):
                customize.write_copy(root, icon, src, 1.5, 1, {})

    def test_bad_paint(self):
        for mapping in [["aabbcc=aabbcc", "AABBCC=123456"], ["fff=123456"], ["@"]]:
            with self.assertRaises(ValueError):
                customize.colors(mapping)

    def test_resize_moves_only_positions(self):
        source = ROOT / "rigs/footfall/heroes-moru/rig.json"
        old = json.loads(source.read_text(encoding="utf-8"))
        new = json.loads(source.read_text(encoding="utf-8"))
        factor = 0.5
        customize.resize_rig(new, factor)
        self.assertAlmostEqual(old["voxelsPerMeter"] / factor, new["voxelsPerMeter"])
        for a, b in zip(old["parts"], new["parts"]):
            self.assertEqual(a["pivotXYZ"], b["pivotXYZ"])
            np.testing.assert_allclose(
                np.array(a["translation"]) * factor, b["translation"]
            )
        for a, b in zip(old["clips"], new["clips"]):
            for t, u in zip(a["tracks"], b["tracks"]):
                expected = np.array(t["keys"], float)
                if t["path"] == "translation":
                    expected[:, 1:] *= factor
                np.testing.assert_allclose(expected, u["keys"])

    def test_icon_tables_and_rig_files(self):
        catalog = json.loads((ROOT / "library.json").read_text(encoding="utf-8"))
        entries = {r["id"]: r for r in catalog}
        self.assertEqual(len(catalog), len(entries))
        index = json.loads((ROOT / "rigs/index.json").read_text(encoding="utf-8"))
        self.assertEqual(len(index), len({r["id"] for r in index}))
        for r in index:
            entry = entries[r["id"]]
            source = ROOT / r["file"]
            rig = json.loads(source.read_text(encoding="utf-8"))
            self.assertAlmostEqual(rig["voxelsPerMeter"], entry["voxelsPerMeter"])
            self.assertEqual(r["clips"], [c["name"] for c in rig["clips"]])
            self.assertEqual(r["parts"], len(rig["parts"]))
            for part in rig["parts"]:
                file = source.parent / part["file"]
                self.assertTrue(file.is_file())
                self.assertEqual(file.resolve().parent, source.parent)
        for row in catalog:
            if row["kind"] == "icon":
                with Image.open(ROOT / row["file"]) as im:
                    self.assertEqual(list(im.size), row["size"][:2])
            if row.get("scene") or row.get("paletteCopy"):
                a = vox.load(ROOT, row)
                self.assertEqual(list(a.shape[:3][::-1]), row["size"])


if __name__ == "__main__":
    unittest.main()
