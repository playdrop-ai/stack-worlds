# Arcade model sets

Want to see every monster walk together? Open `underworld-actor.glb` from the [Arcade sets](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-arcade-sets.zip) in a glTF viewer and choose **In motion**. Choose a named clip to move one character. The three dinosaur casts work the same way.

These are alternate layouts for the 689 designs in the first eleven collections of Stack Worlds 2.1. The 38 GLBs hold 486 models. Four transparent PNG grids hold 203 icons. The pack includes previews, licenses and `index.json`. Each index entry identifies the source theme, ordered design IDs, original clip count and file checksum.

## Take one character into a game

1. In the scene tree, expand a node named `Display_…`. That node spaces the models for the preview and adjusts their visible size.
2. Copy its first child with the complete hierarchy. Keep the child's **local** transform when placing it in your scene. It uses the original meter scale. Pick the creature's own named clips for gameplay. The synchronized preview changes timing only for the group presentation.
3. Match `extras.id` to the design in [the gallery](https://playdrop-ai.github.io/stack-worlds/). Its original file, editable voxels and any rig are also in the [complete collection](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-all.zip).

The 586 original clips retain their timing and tracks. The 34 ensemble previews are extra clips. Mesh coordinates, normals, triangle indices, palette textures and animation keys keep their original binary data.

## Read the icons

The four PNGs use equal cells within each file. Find the cell width and height in `tile`, and the number of cells per row in `columns`. Entries start at the top left and proceed in reading order. Read the original artwork at integer scale with nearest filtering.

For exact cutouts, use the PNG text entry named `StackWorlds`. Its JSON `cells` array contains rows of `[design ID, x, y, width, height]` in pixels. The original icons also ship separately in the [Arcade Icons collection](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.1.0/stack-worlds-arcade-icons.zip).

## Rebuild and test

Use Node 24. Run these commands inside `tools/layouts` in the repository. Replace `/path/to/all` with the unpacked complete collection. A checkout with the GLB and animation exports in `build` also works. Choose an empty output directory outside that source folder.

```sh
npm ci
npm run check
node build.mjs /path/to/all /tmp/arcade-sets
node audit.mjs /path/to/all /tmp/arcade-sets
```

The audit validates the GLBs, compares the original rig hierarchies, looks up mesh and animation data by accessor and checks each icon by reading its pixels back. To render the models locally and play every clip, use an installed Chrome browser or install WebKit for Playwright.

```sh
node preview.mjs /tmp/arcade-sets /tmp/arcade-chrome chrome
npx playwright install webkit
node preview.mjs /tmp/arcade-sets /tmp/arcade-webkit webkit
python3 archive.py /tmp/arcade-sets /tmp/arcade-chrome /tmp/arcade-sets.zip
```

These layouts use the [same art license and attribution](https://github.com/playdrop-ai/stack-worlds/blob/v2.1.0/ART-LICENSE.md) as the individual files. [Source and tools](https://github.com/playdrop-ai/stack-worlds/tree/v2.1.0/tools/layouts) are available under MIT.
