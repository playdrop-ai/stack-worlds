# Four views, one little world

[Stack Worlds](../README.md) · [Watch the one-minute making of](https://github.com/playdrop-ai/stack-worlds/releases/download/v2.0.0/making-stack-worlds-landscape.mp4) · [Try the 3D gallery](https://playdrop-ai.github.io/stack-worlds/)

![A roadster drawn from four sides, carved into horizontal layers and reassembled as a solid](img/technique.jpg)

Imagine drawing a car on a stack of transparent cards. The tires start near the table, the windows appear toward the top and the roof gets the last card. You can rotate and offset those cards for a 2D game. You can also treat each opaque pixel as a cube and walk around the result in 3D. Both views can use exactly the same drawing.

## 1. Start with the smallest useful grid

Our route into sprite stacking came from Daniel White's [demo](https://x.com/dwhitedesign/status/2132538402893627642) and [four-view toolkit](https://github.com/danielwh2/sprite-stacking). We used the slicer in our first driving game. This kit includes the relevant [MIT routines](../tools/vendor/slicer.py), [notice](../tools/vendor/LICENSE) and our own example.

Draw directly at the target resolution. The [roadster](../examples/roadster) fits on a 16 × 34 grid and stands 12 cells tall. At eight cells per meter that makes a car 2 m wide, 4.25 m long and 1.5 m high. Start with the outline, two wheel centers and a line for the bottom of the windows. Carry those marks across all four views before spending time on the paint.

| File | Size in pixels | Registration |
| --- | --- | --- |
| [top.png](../examples/roadster/top.png) | 16 × 34 | Nose toward the top. Left to right is X. |
| [side.png](../examples/roadster/side.png) | 34 × 12 | Nose to the left. The ground is at the bottom. |
| [front.png](../examples/roadster/front.png) | 16 × 12 | The first column corresponds to the first column of the top view. |
| [back.png](../examples/roadster/back.png) | 16 × 12 | Keep the same column order. A stripe on one side should stay there. |

Use transparent backgrounds and fully opaque painted pixels. Keep a little empty space in each picture. Disable smoothing and perspective. A side-view wheel one row too high will cut into the body.

```sh
python tools/carve.py examples/roadster build/roadster --ppm 8 --mesh
```

The example yields 3,818 occupied cells in 18 colors. Inspect `model.layers.png`, `model.vox`, `model.png` and `model.glb` together. [Setup instructions](../README.md#make-a-model)

## 2. Carve the silhouette, then edit the volume

For a cell at height `z`, read row `height - 1 - z` of the three upright images. Keep the cell when the plan covers its footprint, the side covers its depth and **either** end covers its width. This forms a visual hull. A visible roof gets its color from above. The side and end drawings supply the other surfaces.

This works beautifully for a fender. A tunnel through a building is harder. Two different interiors can cast the same four silhouettes, so the slicer has no way to recover a hidden passage. Cut the tunnel into the slices by hand or describe the empty space in code. Check the underside, the back and any place a player might walk.

Try `--bevel 1` in another output folder to clip hard corners. Try `--rounded` on a barrel. Keep the default square edges for a brick facade. The [format guide](format.md) shows how to access individual cells.

## 3. Judge the result at play size

| The landmark | The moving city |
| --- | --- |
| [![Earlier and revised tower from the front and above](img/proportion.png)](https://playdrop-ai.github.io/stack-worlds/#model=streets/l-paris-eiffel) | [![Detailed and gameplay versions of Moru from both sides](img/density.png)](https://playdrop-ai.github.io/stack-worlds/#model=footfall/heroes-moru&clip=Walk) |
| **Height.** The first tower looked squashed. The rebuilt version on the right has four separate feet, open arches, cross bracing, observation decks and a fine spire. The tower itself rises about 240 cells over a 91-cell span. The square around it is wider. [Tower recipe](../art/paris.py) | **Density.** Moru's grass and fur turned into noise from above. We kept the close-up source on the left and made the gameplay version on the right with a coarser grid, then repainted the eyes, harness, antlers and tassels. [Moru recipe](../art/moru.py) |

For a level of detail, preserve the physical scale. Moru goes from 133 × 187 × 99 at four cells per meter to 45 × 63 × 33 at four thirds of a cell per meter. The height stays 24.75 m. The volume goes from 513,330 to 21,613 filled cells. The eyes still need a highlight at both sizes.

Look at the silhouette without color. Check it in a cluster of other objects, in motion and at phone size. A tower's spire, an animal's ears or a bench's slats might be the part that tells you what it is. Protect those few cells before adding texture.

## 4. Split only the pieces that move

[![Four miniature towns on Moru’s deck](img/towns.jpg)](https://playdrop-ai.github.io/stack-worlds/#model=footfall/heroes-moru&look=city&clip=Walk)

The body carries the deck, the deck carries the town. A step can nod the head and swing a tassel without separating the houses from the ground. Moru uses twelve rigid parts. Each part has a local pivot, a parent and a small set of motion curves. The [town example](../tools/town.py) changes the skyline by attaching a different arrangement of ordinary library models to the same `Deck` joint.

Try the [peacock](https://playdrop-ai.github.io/stack-worlds/#model=wildlife/zoo-peafowl&clip=Unfurl). Pause halfway through the fan opening and turn it around. Look for separated roots, intersections and a tail that clips the floor. Run the same check where a looping clip returns to the first frame. [Joint and animation format](format.md#motion)

## 5. How the collection grew

The games used several approaches. The provenance we could trace is below. A tool used on a project doesn't establish how every individual pixel was made.

- **Stackout** used registered drawings, an adaptation of White's slicer and custom paint routines for its vehicles and city art.
- **Brightport and Coaster Cove** grew out of an early set of 249 models. It brought together 159 from the driving kit, 30 earlier city models and 60 from a concept and voxel cross-section pass using **Gemini 4 Neon High**. Later districts, transport and rides also use code to assemble parts, repeat architectural features and vary the skyline.
- **The next thirteen games** were built across ten game families with the **Codex CLI**, **GPT-6.3 Astra** and persistent development sessions. Work included source drawings, procedural shapes, model-specific scripts, animation and visual checks. These are project-level credits. The collection has no per-pixel model or seed history.
- **The ten Arcade games** use original volume drawings and named rigid parts. The artists worked in code with Codex and GPT-6.3 Astra. Each model has a common ground plane and each joint has its own pivot. The release tools assembled the resting parts and checked every occupied cell against the single-piece model. They also sampled the motion tracks into portable GLB clips. Games can vary the speed or combine gestures in response to play.
- **The Highland rider** has 15 parts with separate thighs, shins, boots and arms. Open the riding model and compare Ride, Launch and Land. The racing silk has six parts and two clips of its own. You can attach it to another figure and change its motion without reanimating the body.
- **The ten Frontier games** started with an action for each model, from a horse changing gait to a survivor warming up. Their creators used Codex CLI with GPT-6.3 Astra to draw pixel volumes in code and set pivots and timed poses. Claude Opus 5.5 reviewed unlabelled screenshots. We checked rigs against their resting silhouettes and compared the poses at the ends of loops. You can see this in [Lady Maera’s rig](../rigs/warlords/warlords-maera/rig.json). The horse carries the rider, who carries the banner. Each part keeps its own pivot.
- **The ten Atlas games** used Codex CLI with GPT-6.3 Astra to build original pixel volumes and animate their parts. Claude Opus 5.5 reviewed screenshots without seeing the design briefs. Look at [the brig](../rigs/corsair/corsair-brig/rig.json). Each yard follows its mast and each sail follows its yard. One clip can shorten the canvas while another lets the guns recoil. Each moving part has a separate VOX file. We compare every rig in its rest pose with the complete model before export.
- **The open kit** uses Python, NumPy and Pillow for the volumes, small C++ helpers to mesh and render them, and Three.js for the browser viewer. The supplied examples, exports and tests run locally from the checked-in art. No hosted model or private game project is needed.

If you use an image model for concepts, ask for consistent orthographic views of an **original** subject. Use the result as a drawing reference. Normalize the silhouettes, align the important marks and redraw the masks at native resolution before conversion. Keep a record of the source and the changes. Check the rights for every reference you plan to share.

[Make a new model](../CONTRIBUTING.md) · [Technical reference](format.md) · [Browse all themes](packs.md)
