import { hex, surface, rank, paintMap, png, buildSkin } from './palette.js'

const el = (id) => document.getElementById(id)
const pageSize = 16
function download(blob, file) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
function raster() {
  const original = el('poster')
  return {
    image: original,
    index: 0,
    apply: (next) => {
      if (next === original) {
        el('skin-preview')?.remove()
        original.hidden = false
      } else {
        original.hidden = true
        next.id = 'skin-preview'
        if (!next.isConnected) el('view').append(next)
      }
    },
  }
}
export function createPainter({
  row,
  variant,
  icon,
  stage,
  buffer,
  close,
  copy,
  showToast,
  source,
  recipe,
  route,
}) {
  const counts = new Map()
  const inputs = icon ? [raster()] : stage.maps
  const layers = inputs.map((input) => surface(input, counts))
  const colors = rank(counts)
  if (!colors.length) throw Error('No colors')
  const filename = row.id.split('/').pop() + (variant ? '-' + variant : '')
  let key = colors[0],
    page = 0,
    edits = [],
    map = new Map(),
    changed = [],
    disposed = false
  let frame = 0
  const target = el('hue')
  const similar = el('join')
  const scale = el('scale')
  const submit = el('save-skin')
  const listeners = new AbortController()
  const on = (name, type, action) =>
    el(name).addEventListener(type, action, { signal: listeners.signal })
  const palette = el('palette')
  const pages = Math.ceil(colors.length / pageSize)
  el('object-name').textContent = row.id === 'footfall/heroes-moru' ? 'Moru' : row.title
  el('next-colors').parentElement.hidden = pages === 1
  el('save-skin').querySelector('span').textContent = icon ? 'Download PNG' : 'Download GLB'
  scale.value = '1'
  for (const opt of scale.options) opt.hidden = icon && !Number.isInteger(+opt.value)
  similar.checked = true
  function swatches() {
    palette.replaceChildren()
    for (const color of colors.slice(page * pageSize, (page + 1) * pageSize)) {
      const swatch = document.createElement('button')
      swatch.type = 'button'
      swatch.dataset.rgb = hex(color)
      swatch.onclick = () => choose(color)
      palette.append(swatch)
    }
    el('next-colors').textContent = page + 1 + ' / ' + pages + ' →'
  }
  function updateFields() {
    const current = map.get(key) ?? key
    target.value = hex(current)
    el('target').textContent = hex(current).toUpperCase()
    for (const b of palette.children) {
      const color = parseInt(b.dataset.rgb.slice(1), 16)
      const value = map.get(color) ?? color
      b.title = hex(value)
      b.style.backgroundColor = hex(value)
      b.setAttribute('aria-label', hex(color) + (value === color ? '' : ' painted ' + hex(value)))
      b.setAttribute('aria-pressed', String(key === color))
    }
    el('undo-paint').disabled = !edits.length
    el('reset-paint').disabled = !edits.length && +scale.value === 1
  }
  function choose(color) {
    key = color
    updateFields()
  }
  function render() {
    cancelAnimationFrame(frame)
    frame = 0
    map = paintMap(colors, edits)
    changed = layers.filter((layer) => layer.update(map))
    if (!icon) stage.paint()
    updateFields()
  }
  function brush(color) {
    const value = { key, target: color, group: similar.checked }
    if (edits.at(-1)?.key === key) edits.pop()
    if ((paintMap(colors, edits).get(key) ?? key) !== color) edits.push(value)
    if (!frame) frame = requestAnimationFrame(render)
    el('target').textContent = hex(color).toUpperCase()
  }
  const credit =
    row.title +
    ' — Stack Worlds by PlayDrop Inc. and contributors, ' +
    source +
    ', CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Adapted in the gallery.'
  on('exit-paint', 'click', close)
  on('hue', 'input', () => brush(parseInt(target.value.slice(1), 16)))
  on('join', 'change', () => {
    if (edits.at(-1)?.key === key) brush(edits.at(-1).target)
  })
  on('scale', 'change', updateFields)
  on('undo-paint', 'click', () => {
    const last = edits.pop()
    if (!last) return
    key = last.key
    page = Math.floor(colors.indexOf(key) / pageSize)
    swatches()
    render()
  })
  on('reset-paint', 'click', () => {
    edits = []
    scale.value = '1'
    render()
  })
  on('prev-colors', 'click', () => {
    page = (page + pages - 1) % pages
    swatches()
    choose(colors[page * pageSize])
  })
  on('next-colors', 'click', () => {
    page = (page + 1) % pages
    swatches()
    choose(colors[page * pageSize])
  })
  on('skin-link', 'click', () => {
    if (edits.length > 64) return showToast('Save the colors file for a palette this large.')
    const paint = edits
      .map(({ key, target, group }) =>
        [hex(key).slice(1), hex(target).slice(1), Number(group)].join(''),
      )
      .join('.')
    const skin = scale.value + '~' + paint
    copy(location.href.split('#')[0] + route() + '&skin=' + skin, 'Skin link copied')
  })
  on('skin-credit', 'click', () => copy(credit, 'Credit copied'))
  on('recipe', 'click', () => {
    if (frame) render()
    const colors = Object.fromEntries(
      [...map].filter(([a, b]) => a !== b).map(([a, b]) => [hex(a).slice(1), hex(b).slice(1)]),
    )
    const recipe = { source: row.id, variant, scale: +scale.value, colors, credit }
    download(
      new Blob([JSON.stringify(recipe, null, 2) + '\n'], { type: 'application/json' }),
      filename + '-colors.json',
    )
  })
  on('save-skin', 'click', async () => {
    if (frame) render()
    const factor = +scale.value
    submit.disabled = true
    try {
      let out
      if (icon) {
        const canvas = document.createElement('canvas')
        const im = layers[0].canvas
        canvas.width = im.width * factor
        canvas.height = im.height * factor
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(im, 0, 0, canvas.width, canvas.height)
        out = await png(canvas)
      } else out = await buildSkin(buffer, changed, factor)
      if (!disposed) download(out, filename + '-skin.' + (icon ? 'png' : 'glb'))
    } catch {
      if (!disposed) showToast('Export failed. Try a smaller size.')
    } finally {
      if (!disposed) submit.disabled = false
    }
  })
  submit.disabled = false
  if (recipe) {
    // Shared links may only select a listed scale and a bounded set of RGB edits.
    const [size, ops, extra] = recipe.split('~')
    const choices = Array.from(scale.options).filter((o) => !o.hidden)
    const changes = ops ? ops.split('.') : []
    if (
      extra === undefined &&
      ops !== undefined &&
      choices.some((o) => o.value === size) &&
      changes.length <= 64 &&
      changes.every((s) => /^[0-9a-f]{12}[01]$/.test(s) && counts.has(parseInt(s.slice(0, 6), 16)))
    ) {
      scale.value = size
      edits = changes.map((s) => ({
        key: parseInt(s.slice(0, 6), 16),
        target: parseInt(s.slice(6, 12), 16),
        group: s.endsWith('1'),
      }))
      if (edits.length) {
        key = edits.at(-1).key
        page = Math.floor(colors.indexOf(key) / pageSize)
        similar.checked = edits.at(-1).group
      }
    } else showToast('This skin is incompatible. Try painting your own.')
  }
  swatches()
  updateFields()
  if (icon || edits.length) render()
  return {
    dispose() {
      disposed = true
      listeners.abort()
      cancelAnimationFrame(frame)
      palette.replaceChildren()
      for (const layer of layers) layer.restore()
      if (!icon) stage.paint()
    },
  }
}
