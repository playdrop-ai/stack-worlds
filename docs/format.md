# Format and animation guide

[Stack Worlds](../README.md) · [Draw a model](making.md) · [Find a pack](packs.md)

## Choose a representation

| Job | Start here |
| --- | --- |
| Paint or sculpt a static volume | `models/<id>.vox` or `extras/<id>.vox` |
| Keep every color, including the ones outside a VOX palette | `master` on the catalog row, when present |
| Drop a model into a game | `glb/<id>.glb` in the release ZIP |
| Animate an animal or Moru | `animated/<id>.glb`, or edit `rigs/<id>/rig.json` |
| Change the buildings on Moru | [tools/town.py](../tools/town.py) and `towns/moru-*.glb` |
| Draw an isometric sprite | `previews/<id>.png` in the ZIP or [tools/render.py](../tools/render.py) for a new angle |
| Draw interface art | `icons/<id>.png` at its original size or an integer multiple |

A ZIP contains exports for its selection. In a source checkout generated folders live under `build/`. The tools and gallery have no dependency on a particular game engine.

## Catalog

[`library.json`](../library.json) is an array. Use the full `id` as the stable key, including the set prefix such as `streets/`. Titles are for people and may change. Each `design` belongs to exactly one theme in [`collections.json`](../collections.json). Extras include variants, parts and studies. The [motion index](../rigs/index.json) points to other versions of the same designs. Tiles are separate.

| Field | Meaning |
| --- | --- |
| `id`, `title`, `set`, `kind`, `tier` | Identity, family, role and whether to include the entry in a gallery of distinct designs |
| `file` | Relative source path. Keep the path next to the catalog when copying a subset. |
| `size` | Width, depth and height in grid cells. Icons use pixel width, pixel height and 1. |
| `voxelsPerMeter` | Uniform density on all three axes. `scaleEstimated` means the conversion is an art-direction estimate. |
| `cells`, `colors` | Occupied cells and source color count for a volume |
| `master`, `columns` | Optional original RGBA layers and the number of slices per atlas row |
| `paletteCopy` | The editable VOX uses fewer colors than the source. Use the master for exact colors. |
| `scene` | The VOX is split into positioned volumes. Use the master for readers limited to a single grid. |
| `sourceTurn` | Historical rotation already applied during conversion. Don't apply it again. |
| `pitch`, `yaw` | Optional preview angles in degrees. These have no effect on geometry. |
| `games` | Optional list of game keys for this design. Look up names in [the theme index](../collections.json). A shared design appears on one shelf and can serve several games. |
| `recipe`, `closeUp` | An optional construction script and a separate high-density source |

The downloadable catalog can also include `glb`, `preview`, `animated`, `rig` and `towns` relative paths. The full collection contains both primary and extra entries. Filter on `tier == "design"` to count the 10,338 designs.

## Coordinates and scale

Voxel files are right-handed, +Z up. New art faces −Y. A source PNG uses the top-left origin. Python volumes are `uint8[z, y, x, 4]` in RGBA order. An alpha of zero is empty and 255 is solid. Render antialiasing belongs on the final image. A pixel inside a model has a definite occupancy.

GLB uses meters and +Y up. For a grid corner `(x, y, z)` on a static object of width `W`, depth `D` and density `p`, use the following mapping. Add 0.5 to each integer index first if you need the **center** of a cell.

```text
X = (x − W/2) / p
Y = z / p
Z = (D/2 − y) / p
```

This puts the default pivot on the ground at the footprint center and preserves winding. Model extents can be smaller than the grid if some border cells are empty. Use author-defined collision shapes for driving or walking. A bounding box around the Eiffel Tower would close the archways.

To choose a density, measure the object that matters to the player. A 14 m storefront at 4 cells/m needs 56 columns. A 4.4 m car at 10 cells/m needs 44 along its length. A small bird may need more cells/m to keep its beak visible. Check two models side by side in the game. For a close-up or a miniature, scale all three axes together.

## Layers and color

The atlas stores horizontal slices from the ground up, left to right then down. Given width `w`, depth `d` and `columns`, sample the PNG at `(x + w × (z % columns), y + d × floor(z / columns))`. Ignore trailing slices. The layer count is `size[2]`. RGBA masters preserve the original full palette.

The VOX writer emits version 150, `SIZE`, `XYZI` and a custom `RGBA` palette. There are at most 255 nonempty color indices. Large models can span multiple 256-cell grids, with a scene tree carrying the translations. The included `read_vox` reads a single grid with an explicit palette. It rejects multi-volume scenes. Use `load` on a catalog entry so a layered master takes precedence.

```python
# From the checkout root.
import json
import sys
from pathlib import Path

sys.path.insert(0, "tools")
import vox

models = json.loads(Path("library.json").read_text(encoding="utf-8"))
row = next(m for m in models if m["id"] == "streets/v-sportscar2")
a = vox.load(Path("."), row)
print(a.shape, row["voxelsPerMeter"])  # (10, 44, 22, 4) and 10
# Change one color only where the cell is solid.
red = (a == [201, 31, 49, 255]).all(axis=-1)
a[red, :3] = [0, 134, 153]
Path("build").mkdir(exist_ok=True)
vox.layers(a, Path("build/car-layers.png"))
```

## Paint in the browser

Open [this teal supercar](https://playdrop-ai.github.io/stack-worlds/#model=streets/v-sportscar2&skin=.5~c91f310099931) and select the first shade. Use the color control below it. **Similar shades** carries the change into nearby highlights and shadows. Clear that option to change one color. Use the arrows for more shades. Choose an export scale for your copy. The viewer keeps the object centered and fits it to the screen.

- **Share skin** copies a link with the model ID, scale, view options and up to 64 paint operations. The colors travel in the link. The browser does all the painting locally.
- **Download GLB** embeds the new materials and preserves motion. The export uses a parent node for size changes, so attachments and translation keys scale together. Icon editing produces a nearest-neighbor PNG instead.
- **Save colors** downloads a JSON recipe with the original and replacement RGB values, scale and model ID. For an individual model, use that recipe with the source checkout to create an editable VOX as well. Keep a town on Moru or the high-density close-up as the gallery GLB. These use multiple inputs or a different grid.

```sh
python tools/customize.py streets/v-sportscar2 build/painted --recipe v-sportscar2-colors.json
```

Only the mapped colors change. A texture includes visible surfaces. A hidden cell with the same color also changes in the voxel copy. Web and engine lighting can make the resulting colors look slightly different. Closing the panel restores the original. Save the file or copy a link before switching designs.

## Variants and level of detail

```sh
python tools/customize.py streets/v-sportscar2
python tools/customize.py streets/v-sportscar2 build/green --paint c91f31=008699
python tools/customize.py wildlife/zoo-peafowl build/large --scale 1.5
python tools/customize.py streets/v-sportscar2 build/distant --step 2
```

With no destination, the tool prints the most common colors and their frequencies. A paint operation replaces exact RGB matches simultaneously. Supply several `old=new` pairs after `--paint` to change the whole ramp. It refuses unknown colors or an existing output folder.

`--scale` changes physical size by changing the density. Animations keep their timing, local pivots and angles. Offset positions and translation keys scale with the mesh. For an icon choose an integer enlargement.

`--step` groups cells for a static proxy and divides the density by the same factor. Rounding up can add less than one new cell per dimension. Check thin legs, weak diagonals and the line of the eyes before shipping. A coarser model needs new joint boundaries if you want to animate it. See [Moru's two resolutions](making.md#3-judge-the-result-at-play-size).

## Motion

![A peacock spreads its fan beside an elephant and a red panda](img/animals.jpg)

Use the [animated GLBs](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.4.0/stack-worlds-motion.zip) for ordinary runtime playback. Each clip has a name. Select one and advance with elapsed seconds. Most movements repeat. For a single action such as a fall, hold its last pose until you switch clips. For ground movement translate a parent in your game. The delivered static VOX is a single pose. The joint files let you swap parts without depending on how an editor interprets scene animation.

[`rig.json` for Moru](../rigs/footfall/heroes-moru/rig.json) is a small example. For an animal with a long chain of moving parts, see the [Spinosaurus](../rigs/menagerie/menagerie-spinosaurus/rig.json). Version 1 describes rigid nodes.

A rotating wheel can complete a full turn and land on the *negative* of its starting quaternion. The pose is identical. Use the shortest arc between adjacent rotation samples. Do not force every quaternion to have a positive last component. At rest, write each joint’s occupied cells in part order. Later solid cells win where two pieces overlap at a socket.

- `parts` uses zero-based order. Each `parent` is an earlier index or −1 for a root. A part file sits next to `rig.json`. Use a single grid VOX or an RGBA atlas with `size`.
- `pivotXYZ` is the rotation center in the local **voxel grid**, measured from the minimum corner. The exporter subtracts it before the meter conversion. A half cell is valid.
- `translation` gives the pivot's position in its parent frame, in **glTF meters**. A root uses world space. Geometry, children and any attached models turn together.
- Each item of `clips` has a `name` and `tracks`. A track addresses a `node` index and a `path` of `translation`, `rotation` or `scale`. A node and path occur at most once per clip.
- The optional boolean `loop` defaults to `true`. Use `"loop": false` for a single action. The GLB exporter stores this hint in `animations[i].extras.loop`. glTF players choose their own playback behavior. In Three.js, read the flag from `gltf.parser.json.animations[i]`, call `action.setLoop(THREE.LoopOnce, 1)` and set `action.clampWhenFinished = true`. Call `action.reset().play()` to replay it.
- `keys` contain strictly increasing seconds followed by three components for position or scale, or a quaternion in `x, y, z, w` order for rotation. Values are local transforms. A translation track replaces that node's local translation during playback. Use matching endpoints to loop. The exporter normalizes quaternions and emits glTF `LINEAR` interpolation.

```sh
python tools/animate.py wildlife/zoo-peafowl footfall/heroes-moru
python tools/town.py city
```

To add a building, edit a list in [`PLANS`](../tools/town.py). Each entry specifies a model, a horizontal lot center and the longest edge. One layout unit is 25 cm. The exporter attaches the arrangement to the `Deck` node. Change the deck tilt and play `Walk` to check the attachment.

## Seat a driver in a kart

[![Six drivers lean into a turn in their own team colors](img/grid.png)](https://playdrop-ai.github.io/stack-worlds/#collection=coastal-circuits)

The [Coastal Circuits](https://playdrop-ai.github.io/stack-worlds/#collection=coastal-circuits) set has eight drivers and six chassis. Start with the individual animated GLBs for [Rina](https://playdrop-ai.github.io/stack-worlds/#model=kart%2Fkart-rina&clip=Lean) and [Zipline](https://playdrop-ai.github.io/stack-worlds/#model=kart%2Fkart-zipline&clip=Countersteer). Keep both at unit scale. The two rigs use 24 cells per meter.

1. Before moving either scene, find the world positions of `Frame` in the kart and `Seat` in the driver.
2. Set the seat target 0.285 m above the frame pivot and 0.053 m behind it in the original glTF coordinates. Translate the driver by the difference between that target and the current seat position.
3. Parent both to one group. Move that group around the track. Play the two animations with independent mixers so the front wheels can steer while the driver leans.

The [assembly helper](../tools/layouts/ride.mjs) works with Three.js. The optional [team paint helper](../tools/layouts/team.mjs) creates new textures in the browser, leaving the source GLBs available to other racers. Save the two files next to this module. Pass in a Three.js scene and the URLs of the two downloaded GLBs.

```js
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { makeRide } from "./ride.mjs"
import { teamPaint, teams } from "./team.mjs"

export async function joinRace(scene, kartURL, driverURL) {
  const loader = new GLTFLoader()
  const [kart, driver] = await Promise.all(
    [kartURL, driverURL].map(url => loader.loadAsync(url))
  )
  const pair = makeRide(kart, driver, "Countersteer", "Lean")
  const restore = teamPaint(pair.group.children[0], teams.rina)
  scene.add(pair.group)
  return {
    root: pair.group,
    tick: seconds => pair.update(seconds),
    leave() {
      restore()
      pair.dispose()
    }
  }
}
```

Call `tick` once per frame with elapsed seconds since the last call. Use `Drive` and `Grid` for straight running. Swap `teams.rina` for four 24-bit colors in body, highlight, trim and shadow order. When the racer leaves, call `leave()` to release the painted materials and detach both clones. Dispose of the original geometries and textures once the last racer using them has left.

## Rendering and performance

[`quads.cpp`](../tools/quads.cpp) removes hidden faces and joins adjacent exposed rectangles. An embedded texture carries color detail across each rectangle. The GLB holds indexed triangles, hard normals, UVs and nearest filtering. Use sRGB for color textures. Avoid smoothing across edges or resampling the packed texture into neighboring islands.

For a busy street, load one mesh per model, instance repeated copies, cull by blocks and use static poses where motion is too small to read. Defer fetching animated GLBs until an object needs them. For a sprite game, render a few useful directions and draw those images back to front. The large all-in-one archive is a source library. Ship only the files your game uses.

## Credits

- Original artwork by PlayDrop Inc. and contributors, [CC BY 4.0](../ART-LICENSE.md). The [software](../LICENSE) is MIT.
- [Daniel White](https://github.com/danielwh2/sprite-stacking) supplied the MIT visual-hull routines in [tools/vendor](../tools/vendor/LICENSE).
- The gallery uses [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE), MIT, and [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans) and [Outfit](https://github.com/google/fonts/tree/main/ofl/outfit) from Fontsource under the SIL Open Font License. The bundled site includes the notices in `licenses.txt`.
- Python tooling uses [NumPy](https://numpy.org/) and [Pillow](https://python-pillow.org/). The gallery build uses [esbuild](https://esbuild.github.io/).
