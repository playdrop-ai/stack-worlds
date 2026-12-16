import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gameLinks, motionFor, publicAsset } from '../src/discover.js'

test('an animated upload can replace two separate rest and motion listings', () => {
  assert.equal(publicAsset('menagerie/menagerie-spinosaurus', true), 'menagerie-spinosaurus')
  assert.equal(publicAsset('legion/legion-bull', true), 'legion-bull')
  assert.equal(publicAsset('banners/banners-rook-keep', false), 'banners-rook-keep')
  assert.equal(publicAsset('wildlife/zoo-elephant', true), 'moving-elephant')
  assert.equal(publicAsset('wildlife/zoo-elephant', false), 'zoo-elephant')
  assert.equal(publicAsset('footfall/heroes-moru', true, 'city'), 'moru-city')
  assert.equal(publicAsset('footfall/heroes-moru', true, 'plain'), 'moving-moru')
})

test('a monster can be found by either game, even with just one home collection', () => {
  const theme = { games: ['malvein'] }
  assert.deepEqual(gameLinks({ games: ['malvein', 'knellwake'] }, theme), ['malvein', 'knellwake'])
  assert.deepEqual(gameLinks({}, theme), ['malvein'])
  assert.deepEqual(gameLinks({}, { games: ['x', 'y'] }), [])
})

test('a shared clip link takes priority over the default', () => {
  const r = { id: 'menagerie/menagerie-spinosaurus', clips: ['Idle', 'Walk', 'Feed'] }
  assert.equal(motionFor(r, 'Feed'), 'Feed')
  assert.equal(motionFor(r, 'missing'), 'Walk')
  assert.equal(motionFor({ id: 'x', clips: ['Call'] }), 'Call')
})
