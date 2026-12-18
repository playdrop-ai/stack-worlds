import assert from 'node:assert/strict'
import test from 'node:test'
import { AnimationClip, NumberKeyframeTrack, Object3D } from 'three'
import { Playback } from '../src/playback.js'

function create() {
  const root = new Object3D()
  const clips = ['Fall', 'Stride'].map(
    (name) => new AnimationClip(name, 1, [new NumberKeyframeTrack('.position[y]', [0, 1], [1, 0])]),
  )
  const motion = new Playback(root, clips, [{ extras: { loop: false } }, {}])
  motion.select('Fall')
  return { root, motion }
}

test('hold a final pose across repeated redraw, refit, replay and clip changes', () => {
  const { root, motion } = create()
  motion.update(0.25)
  const poses = []
  motion.sample(() => poses.push(root.position.y))
  assert.equal(poses[0], 1)
  assert.equal(poses.at(-1), 0)
  assert.equal(root.position.y, 0.75)
  assert.equal(motion.ended, false)
  motion.update(0.8)
  assert.equal(motion.ended, true)
  motion.update(0.3)
  motion.sample(() => {})
  assert.equal(root.position.y, 0)
  assert.equal(motion.ended, true)
  motion.seek(0)
  assert.equal(root.position.y, 1)
  assert.equal(motion.ended, false)
  motion.update(1)
  motion.select('Stride')
  motion.update(2.25)
  assert.equal(root.position.y, 0.75)
  motion.sample(() => {})
  motion.update(0.5)
  assert.equal(root.position.y, 0.25)
  assert.equal(motion.ended, false)
  motion.select('Fall')
  assert.equal(root.position.y, 1)
  motion.dispose()
  assert.equal(root.position.y, 0)
})

test('restores the current pose even if a frame cannot be measured', () => {
  const { root, motion } = create()
  motion.update(0.4)
  assert.throws(() => motion.sample(() => { throw new Error('bounds') }), /bounds/)
  assert.equal(root.position.y, 0.6)
  assert.equal(motion.ended, false)
  motion.dispose()
})
