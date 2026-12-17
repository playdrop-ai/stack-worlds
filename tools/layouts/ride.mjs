// Compose two animated Stack Worlds models at the authored meter scale.
// Load the individual animated GLBs with GLTFLoader before calling this.
import { AnimationClip, AnimationMixer, Group, Vector3 } from "three";

const seatOffset = new Vector3(0, 0.285, -0.053);

function part(model, joint, clip) {
  const root = model.scene.clone(true);
  const anchor = root.getObjectByName(joint);
  const take = AnimationClip.findByName(model.animations, clip);
  if (!anchor || !take) throw new Error("Missing " + joint + " or " + clip);
  const mixer = new AnimationMixer(root);
  mixer.clipAction(take).play();
  return { root, mixer, pivot: anchor.getWorldPosition(new Vector3()) };
}

export function makeRide(kart, driver, drive = "Drive", pose = "Grid") {
  const vehicle = part(kart, "Frame", drive);
  const person = part(driver, "Seat", pose);
  person.root.position.add(vehicle.pivot.add(seatOffset).sub(person.pivot));
  const group = new Group();
  group.add(vehicle.root, person.root);
  return {
    group,
    update(seconds) {
      vehicle.mixer.update(seconds);
      person.mixer.update(seconds);
    },
    dispose() {
      // Geometry and materials remain shared with the two input scenes.
      group.removeFromParent();
      for (const { mixer, root } of [vehicle, person]) {
        mixer.stopAllAction();
        mixer.uncacheRoot(root);
      }
    },
  };
}
