// A small skin editor for this kit's GLBs. All processing stays on the device.
// Work directly on the embedded PNGs so keyed animation and UVs survive export.
const clamp = (x) => Math.min(1, Math.max(0, x))
const u8 = (x) => Math.min(255, Math.max(0, Math.round(x)))
const rgb = (r, g, b) => u8(r) * 65536 + u8(g) * 256 + u8(b)
const parts = (n) => [n >> 16, (n >> 8) & 255, n & 255]
export const hex = (n) => '#' + n.toString(16).padStart(6, '0')
function hue(color) {
  const [r, g, b] = parts(color),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b)
  const range = max - min
  const a = !range
    ? 0
    : max === r
      ? (g - b) / range
      : max === g
        ? 2 + (b - r) / range
        : 4 + (r - g) / range
  return { h: (a * 60 + 360) % 360, chroma: range, l: (max + min) / 510 }
}
function family(a, b) {
  if (a.chroma < 25) return b.chroma < 25 && Math.abs(a.l - b.l) < 0.23
  if (b.chroma < 19) return false
  const distance = Math.abs(a.h - b.h)
  return Math.min(distance, 360 - distance) < 23
}
function tone(value, source, target) {
  // Keep highlights and shadows on opposite sides of the chosen paint.
  const offset = value - source
  const amount =
    offset < 0
      ? clamp(-offset / Math.max(0.001, source))
      : clamp(offset / Math.max(0.001, 1 - source))
  const end = offset < 0 ? 0 : 255
  return rgb(...parts(target).map((c) => c + (end - c) * amount))
}
export function paintMap(palette, operations) {
  const shades = new Map()
  for (const { key, target, group } of operations) {
    const origin = hue(key)
    for (const color of palette) {
      if (color === key) shades.set(color, target)
      else if (group) {
        const value = hue(color)
        if (family(origin, value)) shades.set(color, tone(value.l, origin.l, target))
      }
    }
  }
  return shades
}
export function surface(record, counts) {
  const { image } = record
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth || image.width
  canvas.height = image.naturalHeight || image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  const source = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const base = source.data
  const output = ctx.createImageData(source.width, source.height)
  for (let i = 0; i < base.length; i += 4) {
    if (base[i + 3] < 250) continue
    const key = rgb(base[i], base[i + 1], base[i + 2])
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  function update(map) {
    const curr = output.data
    curr.set(base)
    let dirty = false
    for (let i = 0; i < base.length; i += 4) {
      if (base[i + 3] < 250) continue
      const key = rgb(base[i], base[i + 1], base[i + 2])
      if (!map.has(key)) continue
      const n = map.get(key)
      curr[i] = n >> 16
      curr[i + 1] = (n >> 8) & 255
      curr[i + 2] = n & 255
      dirty = dirty || n !== key
    }
    ctx.putImageData(output, 0, 0)
    record.apply(canvas)
    return dirty
  }
  return { canvas, update, restore: () => record.apply(image), index: record.index }
}
export function rank(counts) {
  const score = (n) => {
    const c = hue(n)
    // Leave the atlas padding until last. Keep bright accents on the first page.
    if (n === 0) return 0
    return Math.log1p(counts.get(n)) * (0.45 + Math.min(c.chroma / 170, 1))
  }
  const sorted = Array.from(counts.keys()).sort((a, b) => score(b) - score(a))
  const first = [],
    rest = []
  for (const n of sorted) {
    if (first.length < 12 && !first.some((c) => family(hue(c), hue(n)))) first.push(n)
    else rest.push(n)
  }
  return first.concat(rest)
}
export function png(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image export unavailable'))),
      'image/png',
    )
  })
}
const pad = (n) => Math.ceil(n / 4) * 4
const header = (...words) => {
  const buffer = new ArrayBuffer(words.length * 4)
  const v = new DataView(buffer)
  words.forEach((word, i) => v.setUint32(i * 4, word, true))
  return buffer
}
export async function buildSkin(buffer, changed, factor) {
  const view = new DataView(buffer)
  const u32 = (i) => view.getUint32(i, true)
  if (u32(0) !== 0x46546c67 || u32(4) !== 2 || u32(16) !== 0x4e4f534a) throw Error('Expected a GLB')
  const source = new TextDecoder().decode(new Uint8Array(buffer, 20, u32(12)))
  const doc = JSON.parse(source)
  const start = 28 + u32(12)
  if (
    doc.buffers.length !== 1 ||
    u32(start - 4) !== 0x004e4942 ||
    !Number.isFinite(factor) ||
    factor <= 0
  )
    throw Error('Unsupported model')
  const edits = new Map()
  await Promise.all(
    changed.map(async ({ index, canvas }) => {
      const image = doc.images[index]
      if (image.mimeType !== 'image/png') throw Error('Unsupported texture')
      edits.set(image.bufferView, await png(canvas))
    }),
  )
  const chunks = []
  let size = 0
  for (const [i, v] of doc.bufferViews.entries()) {
    const next = edits.get(i) || new Uint8Array(buffer, start + (v.byteOffset || 0), v.byteLength)
    v.byteOffset = size
    v.byteLength = next.size ?? next.byteLength
    chunks.push(next, new Uint8Array(pad(v.byteLength) - v.byteLength))
    size += pad(v.byteLength)
  }
  doc.buffers[0].byteLength = size
  if (factor !== 1) {
    // A uniform parent also scales animation translations, attachments and pivots.
    const scene = doc.scenes[doc.scene || 0]
    const node = { name: 'Model scale', scale: [factor, factor, factor], children: scene.nodes }
    scene.nodes = [doc.nodes.push(node) - 1]
  }
  doc.asset.copyright =
    'Art from Stack Worlds by PlayDrop Inc. and contributors. CC BY 4.0. Modified in the Stack Worlds gallery. https://github.com/playdrop-ai/stack-worlds'
  const json = new TextEncoder().encode(JSON.stringify(doc))
  const jsize = pad(json.length)
  return new Blob(
    [
      header(0x46546c67, 2, 28 + jsize + size, jsize, 0x4e4f534a),
      json,
      new Uint8Array(jsize - json.length).fill(32),
      header(size, 0x004e4942),
      ...chunks,
    ],
    { type: 'model/gltf-binary' },
  )
}
