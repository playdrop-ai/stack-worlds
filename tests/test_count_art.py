"""Count content once, even if it also appears in an older set or tile sheet."""

import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from count_art import census, signature  # noqa: E402


class SourceArtTest(unittest.TestCase):
    def test_bounds_and_opacity(self):
        a = np.zeros((2, 2, 2, 4), dtype=np.uint8)
        with self.assertRaises(ValueError):
            signature(a)
        a[1, 0, 0] = [0, 9, 90, 255]
        a[0, 0, 1] = [22, 3, 5, 240]
        b = np.pad(a, ((2, 1), (1, 0), (0, 3), (0, 0)))
        b[0, 0, 1, 1] = 111
        self.assertEqual(signature(a), signature(b))
        self.assertNotEqual(signature(a), signature(a[::-1]))
        b[2, 1, 1, 3] = 255
        self.assertNotEqual(signature(a), signature(b))

    def test_priority(self):
        with tempfile.TemporaryDirectory() as path:
            root = Path(path)
            (root / "tiles").mkdir()
            cover = Image.new("RGBA", (6, 6), (8, 90, 91, 255))
            cover.save(root / "cover.png")
            cover.save(root / "copy.png", compress_level=0)
            rows = [
                dict(tier="extra", file="copy.png"),
                dict(tier="design", file="cover.png"),
            ]
            (root / "library.json").write_text(json.dumps(rows))
            (root / "tiles/index.json").write_text('[{"file":"cover.png"}]')
            tally = census(root)
            self.assertEqual(tally["assets"], 1)
            self.assertEqual(tally["distinct"]["design"], 1)
            self.assertEqual(tally["repeated"], 2)
