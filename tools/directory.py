"""Create the public directory from the theme index and local release sizes."""

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SITE = "https://playdrop-ai.github.io/stack-worlds/"
PACK = "https://www.playdrop.ai/asset-packs/olivier/stack-worlds"


def main():
    catalog = json.loads((ROOT / "collections.json").read_text("utf-8"))
    release = (
        "https://github.com/playdrop-ai/stack-worlds/releases/download/v"
        + catalog["version"]
    )

    def link(key, label=""):
        name = "stack-worlds-" + key + ".zip"
        size = (ROOT / "build/release" / name).stat().st_size
        size_text = f"{size / 1e6:.1f} MB" if size >= 1e6 else f"{size / 1000:.0f} KB"
        return f"[{label + ' · ' if label else ''}{size_text}]({release}/{name})"

    lines = [
        "# Pick a collection",
        "",
        f"[Stack Worlds](../README.md) · [3D gallery]({SITE}) · [Main pack on PlayDrop]({PACK}) · [Checksums]({release}/SHA256SUMS)",
        "",
        "![Landmarks and a city waterfront](img/cities.jpg)",
        "",
        "## One download",
        "",
        f"- **{link('all', 'Everything')}** includes all designs, variants, tiles, previews, rigs and ready-to-use GLBs.",
        f"- **{link('motion', 'Motion')}** includes 428 animated designs, 1,095 animation clips, editable joints and four towns. On PlayDrop, see [Animated Wildlife]({PACK}-animated-wildlife) and the moving town examples in the [main pack]({PACK}).",
        f"- **{link('icons', 'Icons')}** includes 751 transparent PNGs.",
        f"- **{link('tiles', 'Ground')}** includes 190 street, terrain and pavement tiles.",
        f"- **{link('extras', 'Extras')}** includes 1,016 variants, components and earlier studies.",
        "",
        "## By theme",
        "",
        "Choose a title for the interactive gallery, a ZIP for the editable sources and exports, or a PlayDrop page for individual assets. All 6,304 designs appear once in the table. Sizes are compressed decimal units.",
    ]
    sections = {
        "crucible-dungeons": "Dungeons, dinosaurs and frontier adventures",
        "raven-court": "Sieges, convoys and island kingdoms",
        "zoo-habitats": "Wildlife, rivers and castles",
        "island-hospital": "Playful towns and great civilizations",
        "fabled-citadels": "Fantasy, frontiers and islands",
        "dungeon-rooms": "Underground and in the mountains",
        "builder-icons": "Interface art",
        "park-scenery": "Fairgrounds, architecture and streets",
    }
    for t in catalog["themes"]:
        key = t["id"]
        if key in sections:
            lines += [
                "",
                f"### {sections[key]}",
                "",
                "| Explore | Designs | ZIP | PlayDrop |",
                "| --- | ---: | ---: | --- |",
            ]
        title = t["title"]
        lines.append(
            f"| [{title}]({SITE}#collection={key}) | {len(t['designs'])} | {link(key)} | [Open {title}]({PACK}-{key}) |"
        )
    lines += [
        "",
        "## Use a download",
        "",
        "Start with `library.json` in the ZIP. Each item links to the files for that design. A checksum list inside each ZIP covers every other file. For example, run `shasum -a 256 -c SHA256SUMS` inside an extracted folder on macOS, or `sha256sum -c SHA256SUMS` on Linux.",
        "",
        "[Format and scale](format.md) · [Create a new model](making.md) · [License and credit](../ART-LICENSE.md) · [Games that use the art](../README.md#games)",
        "",
    ]
    (ROOT / "docs/packs.md").write_bytes("\n".join(lines).encode())


if __name__ == "__main__":
    main()
