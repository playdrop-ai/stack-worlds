import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { Stage } from '../src/stage.js'

function makeScene(size) {
  const scene = new Group()
  const model = new Mesh(new BoxGeometry(...size), new MeshStandardMaterial())
  model.position.set(size[0] * 0.25, size[1] / 2, -size[2] / 2)
  scene.add(model)
  return { scene, animations: [], parser: { associations: new Map() } }
}

test('a large landmark and a small character stay centered when opened in either order', async () => {
  const stage = Object.assign(Object.create(Stage.prototype), {
    generation: 0,
    frame: new Group(),
    renderer: { domElement: {} },
    loader: { parseAsync: async (size) => makeScene(size) },
    setClip() {},
    paint() {},
  })
  for (const size of [[40, 128, 40], [1, 1.5, 1], [40, 128, 40]]) {
    await stage.open(size, {}, null)
    stage.frame.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(stage.model, true)
    assert.ok(bounds.getCenter(new Vector3()).length() < 1e-6, 'centered ' + size.join(' × '))
    const span = bounds.getSize(new Vector3())
    assert.ok(Math.abs(Math.max(span.x, span.y, span.z) - 1.45) < 1e-6)
  }
  stage.clear()
})
