# Add something to Stack Worlds

[Return to the collection](README.md) · [How the art was made](docs/making.md) · [Scale and motion](docs/format.md)

## Send a pull request

[Open a pull request](https://github.com/playdrop-ai/stack-worlds/compare) from your fork. We review submissions over time and add accepted contributions to the collection.

| What you made | What to include |
| --- | --- |
| A game | Edit the [Games table](README.md#games). Link the title to a playable build. In the second column, name a model and describe where to find it. A link-only contribution needs no build or art download. |
| A new design | Include the editable art, its scale, its origin and a preview. Follow [Add one design](#add-one-design) below. |
| A fix or variation | Point to the original ID and show the change side by side. Preserve existing IDs, pivots and dimensions for compatible fixes. Propose a separate ID if the change would break a game. |

For example, a game entry might read “Find the crane in the harbor and turn the cab to unload the cargo.” A direct game link helps visitors try the work. You keep ownership of your game. Leave its code and promotional artwork in your own project.

## Set up a checkout

Use Python 3.9 or newer. The mesh and still helpers compile on first use. Install a C++17 compiler that accepts `-std=c++17`, such as Clang or GCC. Set `CXX` to the compiler path if `c++` isn't on your path. The web gallery also needs Node 22 or newer and npm. The converters work offline after the dependencies are installed.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests
```

## Add one design

Start with an original drawing or an editable volume you have permission to share. The following example installs a local copy of the [roadster](examples/roadster) in a checkout. Replace the path, ID, title and measurements when using your own design. Leave off `--write` to preview the proposed catalog row.

```sh
python tools/add.py examples/roadster garage/roadster --title 'Coastal roadster' --theme traffic --kind actor --ppm 8 --write
python tools/export.py garage/roadster
python tools/render.py garage/roadster --size 512
```

Check `build/previews/garage/roadster.png` from the side and from above. Try `--pitch 12 --yaw 110 --out build/reverse` for another angle. `tools/add.py` accepts three inputs.

| Input | What to supply |
| --- | --- |
| A folder of four views | Registered, transparent `top.png`, `side.png`, `front.png` and `back.png`. Use the [drawing guide](docs/making.md). |
| A VOX file | One grid up to 256 per axis, version 150 with an explicit RGBA palette. Keep custom scene nodes and materials in a separate original. The converter reads occupied color cells. |
| A transparent PNG | Use `--kind icon` and omit `--ppm`. |

- Use a permanent lowercase `family/name` ID. The script refuses existing IDs and files. Choose `building` for structures, `actor` for characters and vehicles, `prop` for smaller scenery or `icon` for interface art.
- Pick the theme ID from [collections.json](collections.json). `--write` places the editable file and updates both catalogs. It does not upload anything. Keep valuable original drawings or recipes beside the matching example or art script.
- Give the object enough room to read from the intended camera distance. Face new models toward −Y, ground them at Z = 0, check thin silhouettes at a small size and test the asset alongside two existing models. Preserve the proportions on every axis.
- For a color or size variation use [customize.py](docs/format.md#variants-and-level-of-detail). Keep a skin or a distance proxy with its parent design. Count a new design only when it adds a distinct shape, role or function.
- For animation begin with the [rig guide](docs/format.md#motion). Put the joint files beside `rig.json`, then add an entry to [rigs/index.json](rigs/index.json). Match the static model's ID and density. Check contact and occlusion from several angles. Watch the transition across a loop or mark the clip with `"loop": false` and check its final pose.

## Check the change

```sh
python -m unittest discover -s tests
python tools/audit.py --source
git diff --check
```

The audit covers the entire catalog. It checks cell counts and dimensions, color and occupancy, primary theme coverage, file locations, and links to moving models. The tests cover drawing registration, palette limits, scenes, pivots, motion, protective checks on imports and more.

For a contribution, include an image or a short motion sample, the intended size, attribution, source material and how you made it. For assisted work, mention the tool or model you know you used and what you changed. Use original names and silhouettes. Exclude third-party game assets, branding, private prompts, credentials, host paths and generated build folders. Submit art under [CC BY 4.0](ART-LICENSE.md) and software under [MIT](LICENSE). Preserve third-party notices.

## Rebuild all exports

Use an empty `build/` directory for a clean release. Leave a few gigabytes free. Many steps accept `-j 2` to limit CPU and memory. Skip `--extras` for a gallery-only build.

```sh
python tools/export.py --extras
python tools/render.py --extras
python tools/animate.py
python tools/town.py
```

### Gallery

```sh
python tools/gallery.py
cd gallery
npm ci --ignore-scripts --no-fund --no-audit
npm run check
npm test
npm run build
cd ..
python tools/audit.py --site
python -m http.server --bind 127.0.0.1 --directory build/site 8080
```

Visit [localhost on port 8080](http://127.0.0.1:8080/). Open a single model, an icon, the peacock fan and a town on Moru. Try a phone viewport and keyboard navigation. The gallery fetches local compressed data over HTTP. Opening the HTML as a local file prevents those requests. For a deployment, serve only `build/site`, preserve `.nojekyll` and `licenses.txt` and treat `.bin` as ordinary bytes. The browser decompresses the embedded data.

The model index, [gallery code](gallery/src) and artwork are separate. Rebuild with `python tools/gallery.py --index-only` after a metadata-only change or `npm run build` in `gallery` after a user interface change. Clean stale chunks from a distribution by starting from an empty site build.

### Release ZIPs

```sh
python tools/release.py
python tools/audit.py --archives
python tools/directory.py
```

Use `python tools/release.py traffic` to build just one group while developing. A full run produces all archives and the outer `SHA256SUMS` in `build/release`. Each ZIP has its own checksums. The verification step compares unpacked data with the source files and exports and checks that each theme includes its intended IDs. Update the edition in the catalogs, links and release notes together when cutting a new release.

No build or test publishes a site, uploads art or contacts a model service.
