"""Create the public directory from the theme index and local release sizes."""

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SITE = "https://playdrop-ai.github.io/stack-worlds/"
PACK = "https://www.playdrop.ai/asset-packs/olivier/stack-worlds"


def main():
    catalog = json.loads((ROOT / "collections.json").read_text("utf-8"))
    def read(name):
        return json.loads((ROOT / name).read_text("utf-8"))

    art = read("library.json")
    rigs = read("rigs/index.json")
    clips = sum(len(r["clips"]) for r in rigs)
    tiles = len(read("tiles/index.json"))
    main_ids = [r["id"] for r in art if r["tier"] == "design"]
    listed = [item for theme in catalog["themes"] for item in theme["designs"]]
    if len(set(listed)) != len(listed) or sorted(listed) != sorted(main_ids):
        raise ValueError("Assign each primary design to exactly one theme")
    icons = sum(r["kind"] == "icon" and r["tier"] == "design" for r in art)
    extras = len(art) - len(main_ids)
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
        f"- **{link('motion', 'Motion')}** includes {len(rigs):,} animated designs, {clips:,} animation clips, editable joints and four towns. On PlayDrop, see [Animated Wildlife]({PACK}-animated-wildlife) and the moving town examples in the [main pack]({PACK}).",
        f"- **{link('icons', 'Icons')}** includes {icons:,} transparent PNGs.",
        f"- **{link('tiles', 'Ground')}** includes {tiles:,} street, terrain and pavement tiles.",
        f"- **{link('extras', 'Extras')}** includes {extras:,} variants, components and earlier studies.",
        "",
        "## Models arranged in scenes",
        "",
        f"Open a [Forge scene]({release}/stack-worlds-forge-sets.zip) and choose **In motion** to see the moving parts together. Earlier downloads include the [Atlas scenes](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-atlas-sets.zip), [Frontier scenes](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.2.0/stack-worlds-frontier-sets.zip) or the [Arcade scenes](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-arcade-sets.zip). See [how to take out one model](../tools/layouts/README.md).",
        "",
        "## By theme",
        "",
        f"Choose a title for the interactive gallery, a ZIP for the editable sources and exports, or a PlayDrop page for individual assets. All {len(main_ids):,} designs appear once in the table. Sizes are compressed decimal units. On PlayDrop you can find the blue lotus from Temple Gardens in [Brightport Waterfront]({PACK}-brightport-river). The earlier [2D sheets]({PACK}-sprite-views) have their own download.",
    ]
    sections = {
        "mournquay": "Fantasy campaigns, dragon flights, motor racing and startups",
        "puddlewild-river": "Rescue boats, captains, neighbors and waterfronts",
        "saltgale": "Ships, armies and island kingdoms",
        "goldcart": "Studios, homes, diners and farmland",
        "orbital-front": "Alien worlds, lost kingdoms and racing circuits",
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
