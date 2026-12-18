# Stack Worlds model sets

## Forge

The [Forge sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.4.0/stack-worlds-forge-sets.zip) include a fantasy army, dragons in flight, racing cars and office furniture. Open a display in your 3D editor and take the models you need. Additions to the zoo, fleet, homes and waterfront sit alongside these new collections. The blue lotus has its own file, so you can add it to an existing temple garden.

Try the separate wing and body movements of a dragon. Look up the model ID and clip name in the animation's `extras`. If `extras.loop` is `false`, play the action once and keep its final pose. The synchronized previews only use repeating movements. Older set downloads keep their original selection, even when a game contributes more designs.

## Atlas

Open the [Atlas sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.3.0/stack-worlds-atlas-sets.zip). Search the included index for `corsair/corsair-brig` and open its GLB in a glTF viewer. Choose **In motion** to see the assembled display. To animate a single ship, keep its hierarchy and choose the clip that ends in **Broadside**. The [rig source](../../rigs/corsair/corsair-brig/rig.json) lists its moving parts.

Atlas groups models by the size of the finished scene. A large ship can take up more space than several small props. Use `index.json` to find the file for each model. The displays use the same quantized meshes and editable joints as the Frontier sets.

Atlas stores identical textures and keyframes once per scene. To read a model, resolve each glTF buffer view independently. The display node’s `extras.firstView` and `extras.viewCount` identify its views, which can point to shared bytes. Copy a range before editing its pixels or keyframes in place. The individual GLBs are self-contained.

## Frontier

Open the [Frontier sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.2.0/stack-worlds-frontier-sets.zip) in a glTF viewer. Find the Whitecrag cast in `index.json`, open the corresponding GLB and select **In motion**. Look for a rider on a white horse. Search for `warlords/warlords-maera` in the index to find her source. Models in these displays keep their own pivot points and named animation clips.

The display files use [KHR_mesh_quantization](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_mesh_quantization). Each mesh sits on a child of its original joint. Vertex positions count whole cells from a corner of the part. The child restores the corner offset and cell size in meters. Keep these children when copying a rig. The individual GLBs in each [theme](../../docs/packs.md) still use floating point positions and work in viewers without this extension.

## Arcade

Want to see every monster walk together? Open `underworld-actor.glb` from the [Arcade sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-arcade-sets.zip) in a glTF viewer and choose **In motion**. Choose a named clip to move one character. The three dinosaur casts work the same way.

These are alternate layouts for the 689 designs in the first eleven collections of Stack Worlds 2.1. The 38 GLBs hold 486 models. Four transparent PNG grids hold 203 icons. The pack includes previews, licenses and `index.json`. Each index entry identifies the source theme, ordered design IDs, original clip count and file checksum.

## Take one character into a game

1. In the scene tree, expand a node named `Display_…`. That node spaces the models for the preview and adjusts their visible size.
2. Copy its first child with the complete hierarchy. Keep the child's **local** transform when placing it in your scene. It uses the original meter scale. Pick the creature's own named clips for gameplay. The synchronized preview changes timing only for the group presentation.
3. Match `extras.id` to the design in [the gallery](https://playdrop-ai.github.io/stack-worlds/). Its original file, editable voxels and any rig are also in the [complete collection](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.2.0/stack-worlds-all.zip).

In the Arcade sets, the 586 original clips retain their timing and tracks. The 34 ensemble previews are extra clips. Mesh coordinates, normals, triangle indices, palette textures and animation keys keep their original binary data.

## Read the icons

The PNG grids use equal cells within each file. Find the cell width and height in `tile`, and the number of cells per row in `columns`. Entries start at the top left and proceed in reading order. Read the original artwork at integer scale with nearest filtering.

For exact cutouts, use the PNG text entry named `StackWorlds`. Its JSON `cells` array contains rows of `[design ID, x, y, width, height]` in pixels. Download [all individual icons](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.2.0/stack-worlds-icons.zip) to skip cutting them out.

## Rebuild and test

Use Node 24. Run these commands inside `tools/layouts` in the repository. Replace `/path/to/all` with the unpacked complete collection. A checkout with the GLB and animation exports in `build` also works. Choose an empty output directory outside that source folder.

```sh
npm ci
npm run check
node build.mjs /path/to/all /tmp/forge-sets forge
node audit.mjs /path/to/all /tmp/forge-sets
```

For the earlier layouts, pass `atlas`, `frontier` or `arcade` as the final argument to `build.mjs` and choose fresh output folders. The audit validates the GLBs, compares the original rig hierarchies, looks up mesh and animation data by accessor and checks each icon by reading its pixels back. To render the models locally and play every clip, use an installed Chrome browser or install WebKit for Playwright.

```sh
node preview.mjs /tmp/forge-sets /tmp/forge-chrome chrome
npx playwright install webkit
node preview.mjs /tmp/forge-sets /tmp/forge-webkit webkit
python3 archive.py /tmp/forge-sets /tmp/forge-chrome /tmp/forge-sets.zip
```

These layouts use the [same art license and attribution](https://github.com/playdrop-ai/stack-worlds/blob/v2.2.0/ART-LICENSE.md) as the individual files. [Source and tools](https://github.com/playdrop-ai/stack-worlds/tree/v2.2.0/tools/layouts) are available under MIT.

### Mesh data in grouped displays

Individual downloads keep their original GLBs. In the grouped scenes, repeated
read-only ranges can share one copy of their bytes. On padded, nearest-filtered
atlases up to 1024 pixels per side we use normalized 16-bit UVs for integer
texel edges. The audit checks the reconstructed pixel edge on both axes, with
at most 0.008 texel of rounding. Different UV layouts stay in floating point.
Joint transforms, key times, animation values and palette images are unchanged.
