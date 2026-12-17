# Stack Worlds – Animated Pirate Ships

Open `project.godot` in Godot 4.6 or later, wait for import, then press **F5**. Drag to turn the ship and use the mouse wheel to zoom. The red sails belong to Rook’s brig from [Saltgale](https://www.playdrop.ai/@olivier/saltgale-pirate-ship-adventure).

| Key | Action |
| --- | --- |
| Left or right | Switch between the brig, cutter, barque, frigate and galleon |
| Space | Fire a broadside |
| R | Reef the sails |
| F | Watch the ship founder and return |
| S | Signal the fleet aboard Crownless |
| Home | Reset the camera |
| H | Hide or show the controls |

## Use one ship

Drag a GLB from `ships` into a 3D scene. Its AnimationPlayer contains **Under way**, **Broadside**, **Reef sails** and **Foundering**. Crownless also has **Signal the fleet**. Each GLB carries its own textures. The brief delay between guns and the smoke are effects in the demo script. The original GLBs are animated for rough ocean swells. The demo reduces vertical motion to match the sheltered water.

Get the [editable VOX models, rig drawings and animation data](https://github.com/playdrop-ai/stack-worlds/tree/main/rigs/corsair). For any issue, [report the ship, action and Godot version](https://github.com/playdrop-ai/stack-worlds/issues). See the [PlayDrop collection](https://www.playdrop.ai/asset-packs/olivier/stack-worlds).

## Credit

Art from Stack Worlds by PlayDrop Inc. and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Original source](https://github.com/playdrop-ai/stack-worlds). Include this credit and note any changes when sharing your work. See ART-LICENSE.md. Demo code and shader under MIT, see LICENSE.

We used Codex and GPT-6.3 Astra to help create the ship geometry and animations in code. The demo script, water shader and documentation were also written with AI assistance. The project runs locally without network services.
