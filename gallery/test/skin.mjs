import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSkin, hex, paintMap, rank } from '../src/palette.js'

test('a paint group retains highlights and shadows without changing unrelated hues', () => {
  const red = 0xc91f31,
    palette = [0x851322, red, 0xff7d87, 0x338899]
  const colors = paintMap(palette, [{ key: red, target: 0x009993, group: true }])
  assert.equal(hex(colors.get(red)), '#009993')
  assert.equal(colors.has(0x338899), false)
  const green = (key) => (colors.get(key) >> 8) & 255
  assert(green(0x851322) < green(red))
  assert(green(0xff7d87) > green(red))
  const solo = paintMap(palette, [{ key: red, target: 0, group: false }])
  assert.deepEqual([...solo], [[red, 0]])
})

test('the palette includes rare highlights and deprioritizes black padding', () => {
  const colors = new Map([
    [0, 1800],
    [0xff3300, 46],
    [0x619939, 14],
    [0x74a0b1, 5],
  ])
  const order = rank(colors)
  assert.equal(order.length, colors.size)
  assert.equal(new Set(order).size, colors.size)
  assert.equal(order.at(-1), 0)
})

test('a texture can change length without disturbing the next buffer view', async () => {
  // A synthetic pair of buffer views isolates the GLB repacking step.
  const model = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Body' }],
    animations: [{ name: 'Walk' }],
    buffers: [{ byteLength: 12 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 4 },
      { buffer: 0, byteOffset: 4, byteLength: 8 },
    ],
    images: [{ bufferView: 0, mimeType: 'image/png' }],
  }
  const bin = Buffer.from('abcdabcdefgh')
  let json = JSON.stringify(model)
  json = json.padEnd(Math.ceil(json.length / 4) * 4)
  const data = Buffer.alloc(28 + json.length + bin.length)
  data.write('glTF')
  data.writeUInt32LE(2, 4)
  data.writeUInt32LE(data.length, 8)
  data.writeUInt32LE(json.length, 12)
  data.write('JSON', 16)
  data.write(json, 20)
  data.writeUInt32LE(bin.length, 20 + json.length)
  data.write('BIN', 24 + json.length)
  bin.copy(data, data.length - bin.length)
  const canvas = {
    toBlob(callback) {
      callback(new Blob(['new-paint']))
    },
  }
  const result = await buildSkin(data.buffer, [{ index: 0, canvas }], 0.5)
  const bytes = Buffer.from(await result.arrayBuffer())
  const textSize = bytes.readUInt32LE(12)
  assert.equal(bytes.length, bytes.readUInt32LE(8))
  const out = JSON.parse(bytes.toString('utf8', 20, 20 + textSize))
  assert.deepEqual(out.scenes[0].nodes, [1])
  assert.deepEqual(out.nodes[1].children, [0])
  assert.deepEqual(out.nodes[1].scale, [0.5, 0.5, 0.5])
  assert.equal(out.bufferViews[1].byteOffset % 4, 0)
  assert.equal(out.bufferViews[0].byteLength, 9)
  assert.equal(out.buffers[0].byteLength, bytes.length - 28 - textSize)
  assert.deepEqual(out.animations, model.animations)
  assert.equal(bytes.subarray(out.bufferViews[1].byteOffset + 28 + textSize).toString(), 'abcdefgh')
  await assert.rejects(() => buildSkin(data.buffer, [], 0))
})
