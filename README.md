# Stack Worlds

Build tiny places with colorful voxels. Start with an elephant and a patch of shade, a tram and a corner café, or an entire city moving on the back of an antlered giant.

**2,001 buildings and structures · 1,677 props · 1,389 characters, creatures and vehicles · 548 interface icons**

The 5,615 designs are organized by setting in [library.json](library.json). The [extras](extras) directory keeps 1,016 variants, parts and earlier studies outside those counts. There are also [190 ground and terrain tiles](tiles/index.json).

## Try a model

Open a `.vox` file in a voxel editor. The [elephant](models/wildlife/zoo-elephant.vox), [Moru](models/footfall/heroes-moru.vox) and the [Eiffel Tower](models/streets/l-paris-eiffel.vox) show three scales of detail. In a game engine use the textured GLB export. All three axes use equal-size voxels. Each model has its own real-world scale. A few large landmarks use multiple grids.

## Make a model in under a minute

The example is an early roadster study. The four transparent views share the same pixel grid. Python 3.9 or later, Pillow and NumPy are enough to make a VOX. A C++17 compiler adds mesh export and still rendering.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python tools/carve.py examples/roadster build/my-car --mesh
```

Open `build/my-car/model.glb` to inspect the result, or `model.vox` to change its shape. Replace the four PNGs with your own designs in a new folder. The tools run locally without an API key. On Windows, activate the environment with `.venv\Scripts\Activate.ps1` in PowerShell.

```sh
python tools/export.py wildlife/zoo-elephant
python tools/render.py footfall/heroes-moru --size 768
```

You can also give a whole set name such as `wildlife`. Output goes into `build/glb` and `build/previews`, mirroring the IDs in the catalog.

## Origins

An early vehicle pipeline used Daniel White's [sprite-stacking workflow](https://github.com/danielwh2/sprite-stacking). His [MIT-licensed slicer](tools/vendor/LICENSE) is included as a small, attributed module. Later scenes combine painted layers, code-built volumes and direct voxel editing. The collection began with [Stackout](https://www.playdrop.ai/@olivier/stackout) and expanded into city building, theme parks and strategy games. You can also explore [Stack Worlds on PlayDrop](https://www.playdrop.ai/asset-packs/olivier/stack-worlds).

## License

[CC BY 4.0 for the art](ART-LICENSE.md) · [MIT for the tools](LICENSE) · [Daniel White's MIT notice](tools/vendor/LICENSE)
