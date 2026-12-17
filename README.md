# Stack Worlds

[![Stack Worlds. A red-sailed brig passes the lighthouse under a golden bird.](docs/img/atlas.png)](https://playdrop-ai.github.io/stack-worlds/)

**[Explore the models in 3D](https://playdrop-ai.github.io/stack-worlds/)** · [Get the complete collection](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-all.zip) · [Pick a smaller pack](docs/packs.md) · [View on PlayDrop](https://www.playdrop.ai/asset-packs/olivier/stack-worlds)

Reef a ship’s sails, open a diner or give a wyvern a place to land. Explore **10,094 free game assets** in stacked pixels, including 9,118 original designs from [46 games](#games). Paint a model in your team colors and bring it into your own game.

The art is free for personal and commercial use with [credit](#license). Get editable VOX files, animated GLBs and transparent PNGs. The tools are open source under the MIT license.

| What you need | What you get |
| --- | --- |
| A skyline | 2,620 buildings and structures, from a market stall to the Eiffel Tower |
| Life in the streets | 1,975 animals, characters and vehicles |
| The little details | 2,993 props, plants and pieces of scenery |
| A game interface | [1,530 transparent pixel icons](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-icons.zip) |
| Movement | [1,108 animated models, 3,867 named clips and four towns for Moru](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-motion.zip) |

The moving models are alternate versions. The [1,016 variants, parts and earlier studies](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-extras.zip) and [190 ground tiles](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-tiles.zip) are separate from the 9,118 designs.

[Watch the Atlas trailer](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-atlas-landscape.mp4) · [Vertical cut](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-atlas-portrait.mp4) · [Watch the one-minute making of](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/making-stack-worlds-landscape.mp4) · [Read the illustrated guide](docs/making.md)

## New in 2.3

The [Atlas collection](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-atlas-sets.zip) brings 1,509 designs from ten more games. The archive contains 63 glTF displays and 8 grids of transparent icons. The 292 moving models have 1,491 named clips.

- Watch [a broadside](https://playdrop-ai.github.io/stack-worlds/#model=corsair%2Fcorsair-brig&clip=Broadside) and [the same crew reefing the sails](https://playdrop-ai.github.io/stack-worlds/#model=corsair%2Fcorsair-brig&clip=Reef%20sails). The masts, yards and sails form a chain of pivots in [the rig](rigs/corsair/corsair-brig/rig.json).
- Compare [a wing folding](https://playdrop-ai.github.io/stack-worlds/#model=dominion%2Fdominion-wyvern&clip=Flare) with [a hand closing](https://playdrop-ai.github.io/stack-worlds/#model=divinity%2Fdivinity-hand&clip=grip). Both need more than one hinge.
- Turn [the combine](https://playdrop-ai.github.io/stack-worlds/#model=homestead%2Fhomestead-suncrest&clip=Harvest) to inspect the spinning reel. Choose **Unload** to swing out the auger.

Open a GLB display and select **In motion** to animate the cast together. [Take one model out](tools/layouts/) to use it at the original scale.

## Explore by collection

[Find any of these 280 assets](docs/samples.md) by its place in a picture. Every model and icon links to its own gallery entry.

| Buildings & landmarks | Vehicles |
| --- | --- |
| [![A skyline of old stone, boardwalk rides and modern high-rises around the Eiffel Tower](docs/img/samples/buildings-small.jpg)](docs/samples.md#buildings) | [![Racing karts, working boats, city trucks, tractors and aircraft](docs/img/samples/vehicles-small.jpg)](docs/samples.md#vehicles) |
| **Interior design** | **Props & scenery** |
| [![A jukebox and an orange refrigerator surrounded by beds, furniture, lamps and kitchen appliances](docs/img/samples/interiors-small.jpg)](docs/samples.md#interiors) | [![Flowering trees, a diner lunch, a gate, a fountain, scooters and scattered treasures](docs/img/samples/props-small.jpg)](docs/samples.md#props) |
| **Characters** | **Wildlife** |
| [![Captain Mara Rook with cooks, racing drivers, adventurers and soldiers](docs/img/samples/characters-small.jpg)](docs/samples.md#characters) | [![A panda, an elephant and a young horned dinosaur among animals of land and sea](docs/img/samples/wildlife-small.jpg)](docs/samples.md#wildlife) |
| **Monsters** | **Pixel icons** |
| [![The many-toothed Mouth of the Drowned Belfry among monsters from several fantasy games](docs/img/samples/monsters-small.jpg)](docs/samples.md#monsters) | [![Pixel icons for hearts, treasure, controls, equipment, travel and abilities](docs/img/samples/icons-small.jpg)](docs/samples.md#icons) |

## Inventory

The 10,094 distinct assets include 9,118 main designs, 762 additional models and parts, 30 variants and 184 ground tiles. Some early studies and tiles appear in several folders. We excluded 230 repeats along with alternate file formats, previews, animation clips and the separate pieces of each rig. Run [`python tools/count_art.py`](tools/count_art.py) to reproduce the total from the source artwork. It compares the colors and positions of the visible pixels or voxels, ignoring empty margins.

## More ways to build

[Frontier sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.2.0/stack-worlds-frontier-sets.zip) · [Frontier trailer](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.2.0/stack-worlds-frontier-landscape.mp4)

[![Drivers in six different chassis with matching team paint](docs/img/grid.png)](docs/format.md#seat-a-driver-in-a-kart)

[Build a racing team](docs/format.md#seat-a-driver-in-a-kart) with eight drivers, six karts and a four-color paint job. The sample keeps the driver seated as the kart steers and the driver leans. Pick another driver or swap in your own colors without changing the files.

[Arcade sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-arcade-sets.zip) · [Arcade trailer](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-arcade-landscape.mp4) · [Original trailer](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/stack-worlds-landscape.mp4)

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

## Share your work

Have a new model, a better animation or a game that uses Stack Worlds? [Send a pull request](CONTRIBUTING.md#send-a-pull-request). For a game, add its title, a playable link and one thing to look for in the table below. We review submissions over time and add accepted work to the collection.

## Games

These games use art from Stack Worlds or the original collections it grew from. Some games draw layered sprites, some build meshes from the volumes, and others animate pieces with their own game logic.

| Play | Look for |
| --- | --- |
| [Saltgale – Pirate Ship Adventure](https://www.playdrop.ai/@olivier/saltgale-pirate-ship-adventure) | Rook’s brig, cannon batteries, sails and a lighthouse |
| [Oathwheel – Slot Army Roguelite](https://www.playdrop.ai/@olivier/oathwheel-slot-army-roguelite) | The Lion Gate sentinel, the Sapphire drake and battle emblems |
| [Brasswater – Modern Combat RTS](https://www.playdrop.ai/@olivier/brasswater-modern-combat-rts) | A rescue specialist, an armored carrier and a pumping station |
| [Raincrown – Island God Simulator](https://www.playdrop.ai/@olivier/raincrown-island-god-simulator) | An articulated hand, a mill, a caravan and people at work |
| [Cairnmarch – Fantasy RTS](https://www.playdrop.ai/@olivier/cairnmarch-fantasy-rts) | Tavia, a wyvern, a sun bird and a mountain citadel |
| [Goldcart – Game Studio Tycoon](https://www.playdrop.ai/@olivier/goldcart-game-studio-tycoon) | Lumi and the team, a CRT monitor, a console and game prototypes |
| [Mercer Street – Life Simulator](https://www.playdrop.ai/@olivier/mercer-street-life-simulator) | The people of Mercer Street and furniture for a lived-in home |
| [Nell’s Diner Rush](https://www.playdrop.ai/@olivier/nells-diner-rush) | Nell, a jukebox, vinyl booths and a stack of pancakes |
| [Sunstripe Lawn Mowing](https://www.playdrop.ai/@olivier/sunstripe-lawn-mowing) | A riding mower, garden plants and a dozen small details underfoot |
| [Goldrow Farm Simulator](https://www.playdrop.ai/@olivier/goldrow-farm-simulator) | A combine, tractors, a tipper and a railway siding |
| [Talus Red – Alien Invasion RTS](https://www.playdrop.ai/@olivier/talus-red-alien-invasion-rts) | A human landing force, a tracked ore hauler and a charging Gorer |
| [Lords of Whitecrag](https://www.playdrop.ai/@olivier/lords-of-whitecrag) | Maera on horseback, a dragon in flight and the stronghold of Whitecrag |
| [Fangtrail – Monster Tamer](https://www.playdrop.ai/@olivier/fangtrail-monster-tamer) | Sena, the creatures of Sunbank and the team icons |
| [Iria and the Black Star](https://www.playdrop.ai/@olivier/iria-and-the-black-star) | Iria, her shield and the enemies of Glass Valley |
| [Nitro Coast Kart Racing](https://www.playdrop.ai/@olivier/nitro-coast-kart-racing) | Eight drivers, six karts and moving trackside scenery |
| [Gardens of Briar Hall](https://www.playdrop.ai/@olivier/gardens-of-briar-hall) | Nell, a fountain, a skiff and the grounds of Briar Hall |
| [Wreckvolt – Car Arena](https://www.playdrop.ai/@olivier/wreckvolt-car-arena) | Riff, Swerve and the Hauler racing for the crown |
| [Rimehaul – Frozen City Survival](https://www.playdrop.ai/@olivier/rimehaul-frozen-city-survival) | Vera and the three stages of the town boiler |
| [Bridge of Kings – Tower Duel](https://www.playdrop.ai/@olivier/bridge-of-kings-tower-duel) | A flying drake, a captain and the troops guarding the bridge |
| [Rumble District – 3v3 Arena](https://www.playdrop.ai/@olivier/rumble-district-3v3-arena) | Zia, Bax and Miri in the rooftop arena |
| [Malvein – Dungeon Dominion](https://www.playdrop.ai/@olivier/malvein-dungeon-dominion) | An iron heart, gold seams, a moth augur and the basalt warden |
| [Basalt Nine](https://www.playdrop.ai/@olivier/basalt-nine) | Nine dinosaurs, a hatchery and a storm-battered research park |
| [Orra’s Sunvault](https://www.playdrop.ai/@olivier/orras-sunvault) | A human treasure hunter, vanishing steps and a gate that rises with the sun |
| [Hopwharf](https://www.playdrop.ai/@olivier/hopwharf) | An otter threading a festival of boats, trams and trucks |
| [Knellwake – Horde Survival](https://www.playdrop.ai/@olivier/knellwake-horde-survival) | A glass hart bursting from a ruined choir |
| [Herdvault](https://www.playdrop.ai/@olivier/herdvault) | A rider, a woven saddle and a kite over a mountain pass |
| [Plumspire Tower Defense](https://www.playdrop.ai/@olivier/plumspire-tower-defense) | Three orchard heroes, a hive palace and the cloudstep wyrm |
| [Siege of Rookfen](https://www.playdrop.ai/@olivier/siege-of-rookfen) | A working grain mill and gatehouses that give way under siege |
| [Iron Signal 87](https://www.playdrop.ai/@olivier/iron-signal-87) | A polar convoy, power stations and a freight train |
| [Crownshore](https://www.playdrop.ai/@olivier/crownshore) | Coastal capitals, rival courts and a drake patrolling the islands |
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
