"""Installing a drawing should produce a small, reversible change to a catalog."""
# ruff: noqa: E402

from argparse import Namespace
import json
from pathlib import Path
import sys
import tempfile
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import add
import vox


class ImportTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.library = self.root / "library.json"
        self.library.write_bytes(b"[]\n")
        self.collections = self.root / "collections.json"
        self.collections.write_bytes(b'{"themes":[{"id":"traffic","designs":[]}]}\n')
        self.args = Namespace(
            source=ROOT / "examples/roadster",
            id="garage/roadster",
            title="Coastal roadster",
            theme="traffic",
            kind="actor",
            ppm=8,
            write=False,
        )

    def test_install(self):
        preview = add.register(self.args, self.root)
        self.assertFalse((self.root / "models").exists())
        self.assertEqual(self.library.read_bytes(), b"[]\n")
        self.args.write = True
        self.assertEqual(add.register(self.args, self.root), preview)
        self.assertEqual(json.loads(self.library.read_bytes()), [preview])
        t = json.loads(self.collections.read_bytes())["themes"][0]
        self.assertEqual(t["designs"], [self.args.id])
        a = vox.load(self.root, preview)
        self.assertEqual(list(a.shape), [12, 34, 16, 4])
        with self.assertRaisesRegex(ValueError, "already"):
            add.register(self.args, self.root)
        self.args.source = self.root / preview["file"]
        self.args.id = "garage/new-car"
        self.assertEqual(add.register(self.args, self.root)["cells"], 3818)

    def test_invalid_data(self):
        self.args.write = True
        for key in ("../../x", "not/as/expected", "/car", "a\\b/x", "Cars/Hi"):
            self.args.id = key
            with self.assertRaises(ValueError):
                add.register(self.args, self.root)
        self.args.id = "new/icon"
        self.args.kind = "icon"
        self.args.source = self.root / "icon.png"
        self.args.ppm = None
        image = Image.new("RGBA", (7, 10))
        image.save(self.args.source)
        with self.assertRaises(ValueError):
            add.register(self.args, self.root)
        image.putpixel((1, 3), (255, 255, 0, 255))
        image.save(self.args.source)
        self.assertEqual(add.register(self.args, self.root)["size"], [7, 10, 1])

    def test_no_overwrite(self):
        self.args.write = True
        p = self.root / "models/garage/roadster.vox"
        p.parent.mkdir(parents=True)
        p.write_bytes(b"keep")
        with self.assertRaises(ValueError):
            add.register(self.args, self.root)
        self.assertEqual(p.read_bytes(), b"keep")
        self.assertEqual(self.library.read_bytes(), b"[]\n")


if __name__ == "__main__":
    unittest.main()
