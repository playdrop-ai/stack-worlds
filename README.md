# Stack Worlds

[![Stack Worlds. Moru carries a castle through the clouds.](docs/img/worlds.jpg)](https://playdrop-ai.github.io/stack-worlds/)

**[Explore the models in 3D](https://playdrop-ai.github.io/stack-worlds/)** · [Get the complete collection](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-all.zip) · [Pick a smaller pack](docs/packs.md) · [View on PlayDrop](https://www.playdrop.ai/asset-packs/olivier/stack-worlds)

Build a city on a giant's back, follow a bus through a seaside town or teach a peacock to show off. Stack Worlds is an editable library of **5,615 designs** from 16 games. Grab a single model, use a whole neighborhood or make something new on the same grid.

| What you need | What you get |
| --- | --- |
| A skyline | 2,001 buildings and structures, from a market stall to the Eiffel Tower |
| Life in the streets | 1,389 animals, characters and vehicles |
| The little details | 1,677 props, plants and pieces of scenery |
| A game interface | [548 transparent pixel icons](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-icons.zip) |
| Movement | [150 articulated models, 509 named clips and four towns for Moru](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-motion.zip) |

The moving models are alternate versions. The [1,016 variants, parts and earlier studies](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-extras.zip) and [190 ground tiles](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-tiles.zip) are separate from the 5,615 designs.

[Watch the trailer](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-landscape.mp4) · [Watch the one-minute making of](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/making-stack-worlds-landscape.mp4) · [Read the illustrated guide](docs/making.md)

## Start with one model

[![An elephant calf, a red panda and a peacock in a voxel wildlife garden](docs/img/animals.jpg)](https://playdrop-ai.github.io/stack-worlds/#model=wildlife/zoo-peafowl&clip=Unfurl)

1. Open the [peacock](https://playdrop-ai.github.io/stack-worlds/#model=wildlife/zoo-peafowl&clip=Unfurl). Drag to turn, scroll or pinch to zoom, and choose a motion.
2. Select **Paint** to design a skin. Pick a shade, change the color, then **Share skin** to send a link or download the new GLB. Close the paint panel to return to the original.
3. Use **Download GLB** for a textured model with its animations. The arrow beside it opens the static GLB, editable VOX and the original joints.
4. Import the GLB at unit scale in your engine. Keep nearest filtering for the pixel edges. One unit is a meter. The origin for a static model sits at the center of its footprint.
5. Include the [art credit](#license) in your project. You can use these models in commercial games.

The [repository](https://github.com/playdrop-ai/stack-worlds) holds the editable source. [Release archives](https://github.com/playdrop-ai/stack-worlds/releases/latest) also include ready-to-use GLBs and transparent previews. The full ZIP is about 1 GB. The [catalog](library.json) and [theme index](collections.json) are plain JSON.

## Make a model

The [roadster example](examples/roadster) starts with four small, transparent PNGs. The converter works locally with Python 3.9 or later, NumPy and Pillow. Add a C++17 compiler for mesh export and still rendering. No account, GPU or model API is needed.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python tools/carve.py examples/roadster build/my-car --mesh
```

Open `build/my-car/model.glb` or edit `model.vox`. The same folder includes the layers, dimensions, scale and a transparent preview. Skip `--mesh` if you only need the volume and layers. On Windows, activate with `.venv\Scripts\Activate.ps1` in PowerShell.

[![Four registered views become slices and a roadster.](docs/img/technique.jpg)](docs/making.md)

## Make it yours

[![A teal supercar in the in-browser skin editor](docs/img/paint.jpg)](https://playdrop-ai.github.io/stack-worlds/#model=streets/v-sportscar2&skin=.5~c91f310099931)

[Try this paint job](https://playdrop-ai.github.io/stack-worlds/#model=streets/v-sportscar2&skin=.5~c91f310099931) · [Save a skin as editable voxels](docs/format.md#paint-in-the-browser)

```sh
# Export one building and render a transparent still.
python tools/export.py streets/l-paris-eiffel
python tools/render.py streets/l-paris-eiffel --size 768

# Give the sports car a new paint job.
python tools/customize.py streets/v-sportscar2 build/lagoon --paint c91f31=008699 851322=00576e 4a0b15=113047 f23a49=17bbbd ff7d87=7aeddd ff2e42=44c4e9

# Keep the animated rig in proportion at half size.
python tools/customize.py footfall/heroes-moru build/small-moru --scale 0.5

# Build four different towns that move with Moru.
python tools/town.py
```

[![Four miniature skylines on the giant’s back](docs/img/towns.jpg)](https://playdrop-ai.github.io/stack-worlds/#model=footfall/heroes-moru&look=city&clip=Walk)

- [How the art was made](docs/making.md) covers the four-view method, the models and tools used, and where the method breaks down.
- [Format and animation guide](docs/format.md) covers axes, palettes, scale, attachments, keyframes, exports and performance.
- [Build and contribute](CONTRIBUTING.md) explains how to add a compatible design, rebuild the gallery and test the tools.

## Games

These games use art from Stack Worlds or the original collections it grew from. Some games draw layered sprites, some build meshes from the volumes, and others animate pieces with their own game logic.

| Play | Look for |
| --- | --- |
| [Puddlewild Zoo](https://www.playdrop.ai/@olivier/puddlewild-zoo) | Animal families, viewing decks and little tricks |
| [Antlerkeep](https://www.playdrop.ai/@olivier/antlerkeep) | A walking citadel with a whole town on its back |
| [Puffwick Hospital](https://www.playdrop.ai/@olivier/puffwick-hospital) | A hospital for runaway weather |
| [Crown of Reeds](https://www.playdrop.ai/@olivier/crown-of-reeds) | River trade, caravans and bronze-age towns |
| [Barleytrail Valley](https://www.playdrop.ai/@olivier/barleytrail-valley) | A mountain village built around bread and delivery routes |
| [Tidechime Isles](https://www.playdrop.ai/@olivier/tidechime-isles) | Islands that change with the tide |
| [Stagspire Castle Builder](https://www.playdrop.ai/@olivier/stagspire-castle-builder) | Medieval walls, gatehouses and the farms outside |
| [Rift Orchard](https://www.playdrop.ai/@olivier/rift-orchard) | Orbital gardens and strange colonies |
| [Nilewake](https://www.playdrop.ai/@olivier/nilewake) | River cities shaped by the flood season |
| [Bellburrow — Dungeon Supper Club](https://www.playdrop.ai/@olivier/bellburrow-dungeon-builder) | A subterranean kitchen full of unusual creatures |
| [Empires of Many Dawns](https://www.playdrop.ai/@olivier/empires-of-many-dawns) | Changing skylines across the ages |
| [Dynamo Strait](https://www.playdrop.ai/@olivier/dynamo-strait) | Ships, power lines and an island grid |
| [Via Luma](https://www.playdrop.ai/@olivier/via-luma) | A Roman hillside fed by an aqueduct |
| [Stackout](https://www.playdrop.ai/@olivier/stackout) | Cars, waterfront streets and city landmarks |
| [Brightport City Builder](https://www.playdrop.ai/@olivier/brightport-city-builder) | Modular districts and towers |
| [Coaster Cove Tycoon](https://www.playdrop.ai/@olivier/coaster-cove-tycoon) | Fairground rides and fantasy architecture |

## Origins

Daniel White's [sprite-stacking workflow](https://github.com/danielwh2/sprite-stacking) inspired the first car pipeline. See [his demonstration](https://x.com/dwhitedesign/status/2132538402893627642). The small [slicer module](tools/vendor/slicer.py) retains his [MIT notice](tools/vendor/LICENSE). Later collections use a mixture of authored layers, programmatic shapes and individually posed joints.

## License

[CC BY 4.0 for the artwork](ART-LICENSE.md) · [MIT for the tools](LICENSE) · [Third-party notices](docs/format.md#credits)

A credit you can paste into your game is below. Add a short description of any changes you made.

> Art from [Stack Worlds](https://github.com/playdrop-ai/stack-worlds) by PlayDrop Inc. and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

This covers the GitHub edition. The linked games, their names and their software have separate owners and terms. See the license shown on PlayDrop for files obtained from its catalog.
