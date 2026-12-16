"""The native aspect ratio of a HUD icon must survive square previews."""

import sys
from pathlib import Path
import unittest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from render import icon_preview  # noqa: E402


class GalleryPreviews(unittest.TestCase):
    def test_wide(self):
        img = Image.new("RGBA", (5, 3), "#e35341")
        self.assertEqual(icon_preview(img, 26).getbbox(), (0, 5, 25, 20))

    def test_tall(self):
        img = Image.new("RGBA", (5, 20), "#155968")
        self.assertEqual(icon_preview(img, 12).getbbox(), (4, 0, 7, 12))
