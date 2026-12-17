import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gameLinks, motionFor, publicAsset } from '../src/discover.js'

test('a shared animation takes priority over a featured action', () => {
  const brig = { id: 'corsair/corsair-brig', clips: ['Under way', 'Broadside', 'Reef sails'] }
  assert.equal(motionFor(brig), 'Broadside')
  assert.equal(motionFor(brig, 'Reef sails'), 'Reef sails')
  assert.equal(motionFor(brig, 'old-clip'), 'Broadside')
  assert.equal(publicAsset(brig.id, true), 'corsair-brig')
  assert.equal(motionFor({ ...brig, clips: ['Harbour'] }), 'Harbour')
  assert.deepEqual(gameLinks({games:['goldrow-farm-simulator']},{games:[]}), ['goldrow-farm-simulator'])
})

test('an animated upload can replace two separate rest and motion listings', () => {
  assert.equal(publicAsset('menagerie/menagerie-spinosaurus', true), 'menagerie-spinosaurus')
  assert.equal(publicAsset('warlords/warlords-maera', true), 'warlords-maera')
  assert.equal(publicAsset('warlords/warlords-maera', false), 'warlords-maera')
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
  const rider = { id: 'warlords/warlords-maera', clips: ['Idle', 'March', 'Strike'] }
  assert.equal(motionFor(rider), 'March')
  assert.equal(motionFor(rider, 'Strike'), 'Strike')
  assert.equal(motionFor({ ...rider, clips: ['Idle'] }, 'March'), 'Idle')
  assert.equal(motionFor(r, 'Feed'), 'Feed')
  assert.equal(motionFor(r, 'missing'), 'Walk')
  assert.equal(motionFor({ id: 'x', clips: ['Call'] }), 'Call')
})

test('landmarks in shared sets link back to their playable examples', () => {
  const towns = { games: ['brightport-city-builder', 'coaster-cove-tycoon'] }
  const ancient = { games: ['nilewake', 'via-luma'] }
  const links = (id, theme) => gameLinks({ id }, theme)
  assert.deepEqual(links('antiquity/antiquity-sun-pyramid', ancient), ['nilewake'])
  assert.deepEqual(links('antiquity/antiquity-amphitheatre', ancient), ['via-luma'])
  assert.deepEqual(links('metropolis/district-solana-shop-3', towns), ['brightport-city-builder'])
  assert.deepEqual(links('metropolis/vista-sunwheel', towns), [...towns.games].reverse())
  assert.deepEqual(links('metropolis/vista-sunwheel', ancient), [])
  assert.deepEqual(links('metropolis/other', towns), [])
})
