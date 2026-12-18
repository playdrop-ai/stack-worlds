import { gameLinks, motionFor, publicAsset } from './discover.js'

const el = (id) => document.getElementById(id)
const txt = (tag, title) => Object.assign(document.createElement(tag), { textContent: title })
const button = (title, fn) => Object.assign(txt('button', title), { type: 'button', onclick: fn })
const link = (title, url) => Object.assign(txt('a', title), { href: url })
const number = (n) => n.toLocaleString('en-US')
const pretty = (name) => name.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ')
const BASE = 'https://github.com/playdrop-ai/stack-worlds'
const PLAY = 'https://www.playdrop.ai'
const collectionZip = (id) =>
  BASE + '/releases/download/v' + catalog.version + '/stack-worlds-' + id + '.zip'
const MORU = 'footfall/heroes-moru'
const skyline = {
  fair: ['Cloud fair', 'metropolis/vista-crown'],
  city: ['Mirage City', 'streets/l-paris-eiffel'],
  spring: ['Glass Gardens', 'footfall/heroes-thorn-palace'],
  autumn: ['Autumn Square', 'metropolis/crown-deco5'],
  plain: ['Meadow', 'footfall/heroes-moru'],
}
const category = {
  actor: 'Life & transport',
  prop: 'Prop',
  building: 'Structure',
  icon: 'Pixel icon',
}
const stories = {
  'drake/drake-suncrown':
    'Watch the elbows as Suncrown flies. Choose Rest to see the wings fold against the body.',
  'wardens/wardens-ilyra':
    'Watch the captain march with a shield. Choose Strike to see the timing of the sword arm.',
  'circuit/circuit-sora':
    'Turn the car around to face you. Compare the front wheels in Hairpin and Launch.',
  'venture/venture-founder-amal':
    'From the first pitch to the first customer call, Amal has a dozen ways to get through a day. Try Pitch, Slump and Cheer.',
  'corsair/corsair-salamander':
    'Watch the sails in Under way, then order a Broadside. Try Foundering to see the ship go down.',
  'zoo/zoo-shelduck':
    'Watch the bow of the rescue boat in Dart, then compare it with At anchor.',
  'household/household-luma-counter':
    'Open the stall and watch the counter. Choose Make Change to see a sale.',
  'stack-city/stack-city-sunbreak-removals':
    'Find the sliding door on the moving van. Switch from Drive to Unload to see it open.',
  'corsair/corsair-brig':
    'Choose Broadside to see the guns recoil. Switch to Reef sails and watch the canvas shorten while the masts keep moving.',
  'divinity/divinity-hand':
    'Turn the hand to see how each finger curls. Switch from grip to cast to see the fingers open again.',
  'diner/diner-nell':
    'Switch between walk and run to see how the stride changes.',
  'frontline/frontline-bastion':
    'Try Traverse, then Recoil to see the turret and barrel move on separate pivots.',
  'dominion/dominion-wyvern':
    'Watch the wing tips and tail. Try Hover, then Flare to see how the silhouette changes.',
  'gamedev/gamedev-lumi':
    'Compare Type and Test to see how a studio artist changes tools.',
  'homestead/homestead-suncrest':
    'Choose Harvest to see the reel turn. The auger swings out in Unload.',
  'reelguard/reelguard-guard':
    'Choose March, then Strike to switch from a steady gait to a sword attack.',
  'mower/mower-redwing':
    'Turn the mower around to see its wheels and roller. Compare Mow and Lift to find the hinged deck.',
  'warlords/warlords-maera':
    'Choose March to watch the horse change its stride. Switch to Strike to see how the rider moves in the saddle.',
  'invasion/invasion-gorer':
    'Six legs and two heavy horns. Pause Trample and turn the model to see which feet touch the ground.',
  'scrap/scrap-riff':
    'Compare Drift with Launch. Watch the body and wheels move independently.',
  'tamer/tamer-vaeli':
    'Try Cheer, then pause on a favorite pose and turn the creature around.',
  'relic/relic-iria':
    'Try Run, Guard and Cast. The same moving parts give the river guardian three distinct poses.',
  'frost/frost-vera':
    'Switch from Shiver to Warm to see Vera find shelter by the boiler.',
  'brawl/brawl-zia':
    'Watch the skyway courier sprint and then try Victory.',
  'menagerie/menagerie-spinosaurus':
    'Choose Feed to see the jaw open and the tail balance the head.',
  'menagerie/menagerie-tide-otter':
    'Compare the otter’s leap with its paddle. The same paws work in air and water.',
  'legion/legion-bull':
    'Give the basalt warden a new crest in Paint or watch it guard a living dungeon.',
  'legion/legion-orra':
    'A relic hunter in the sunken temples. Try Hop to see how she lands.',
  'banners/banners-sea-drake':
    'Try Charge, then paint the two wings to match your island colors.',
  'streets/l-paris-eiffel':
    'Four open lattice legs, three observation decks and a long iron spire. Turn the model to look through the arches.',
  'wildlife/zoo-peafowl':
    'Choose Unfurl to see the train open. Each moving piece is a separate, editable model.',
  'wildlife/zoo-elephant':
    'Try Splash to see how the trunk bends. Each section has a pivot, so you can give your elephant a new gesture.',
  'streets/l-tokyo-pagoda':
    'Blue roof tiles, gold ridge ornaments and a stone base. Turn the model to see how each roof curls up at the corners.',
  'wildlife/zoo-red-panda':
    'Switch between a walk and a playful reach. Edit the pieces separately or use the animation as it is.',
}
let catalog,
  selected,
  variant,
  stage,
  sceneNumber = 0,
  clipName,
  active = '',
  candidates = [],
  shown = 0,
  serial = 0,
  loading
let timeout,
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
const items = new Map()
const title = el('name')
function showToast(s) {
  clearTimeout(timeout)
  el('toast').textContent = s
  el('toast').hidden = false
  timeout = setTimeout(() => {
    el('toast').hidden = true
  }, 3200)
}
async function copy(value, message) {
  try {
    await navigator.clipboard.writeText(value)
    showToast(message)
  } catch {
    window.prompt('Copy this text', value)
  }
}
const pressed = (btn, on) => btn.setAttribute('aria-pressed', String(!!on))
const swapIcon = (b, key, label) => {
  b.querySelector('use').setAttribute('href', '#' + key)
  b.title = label
  b.setAttribute('aria-label', label)
}
function turn(on) {
  stage?.setSpin(on)
  pressed(el('spin'), on)
}
function play(on) {
  playing = on
  stage?.setPlay(on)
  swapIcon(el('playback'), on ? 'pause' : 'play', on ? 'Pause animation' : 'Play animation')
}
function expand(value) {
  document.body.classList.toggle('expanded', value)
  swapIcon(
    el('enlarge'),
    value ? 'collapse' : 'expand',
    value ? 'Close expanded view' : 'Expand viewer',
  )
  for (const e of [
    document.querySelector('header'),
    el('detail'),
    el('paint'),
    el('catalog'),
    document.querySelector('footer'),
  ])
    e.inert = value
  el('enlarge').focus({ preventScroll: true })
}
function changeSky(i) {
  sceneNumber = i
  el('stage').dataset.scene = i
  ;[...el('scenes').children].forEach((b, n) => pressed(b, i === n))
}
function route() {
  const p = new URLSearchParams({ model: selected.id })
  if (selected.id === MORU) p.set('look', variant)
  if (clipName) p.set('clip', clipName)
  if (sceneNumber) p.set('sky', sceneNumber)
  return '#' + p.toString().replaceAll('%2F', '/')
}
function reflect() {
  if (!selected) return
  history.replaceState(null, '', route())
}
function currentFile() {
  if (selected.kind === 'icon') return 'icon/' + selected.id + '.png'
  if (selected.id === MORU) {
    if (variant === 'detail') return 'detail/' + MORU + '.bin'
    if (variant === 'static') return 'glb/' + MORU + '.bin'
    if (variant !== 'plain') return 'town/' + variant + '.bin'
  }
  return (selected.clips ? 'motion/' : 'glb/') + selected.id + '.bin'
}
async function request(path, signal) {
  const r = await fetch(path, { signal })
  if (!r.ok) throw new Error('Missing asset')
  if (!path.endsWith('.bin')) return r.arrayBuffer()
  const bytes = await r.arrayBuffer()
  // Be tolerant of hosts which decode gzip automatically.
  if (new Uint8Array(bytes)[0] !== 31) return bytes
  const source = new Blob([bytes]).stream()
  return new Response(source.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
let previous, atelier
function closePaint(focus = false) {
  if (atelier) {
    atelier.dispose()
    atelier = null
  }
  el('paint').hidden = true
  el('detail').hidden = false
  pressed(el('brushes'), false)
  if (focus) el('brushes').focus({ preventScroll: true })
}
async function paint(recipe) {
  if (atelier) {
    closePaint(true)
    return
  }
  const ticket = serial
  el('brushes').disabled = true
  try {
    const { createPainter } = await import('./paint.js')
    if (ticket !== serial) return
    const icon = selected.kind === 'icon'
    if (icon) await el('poster').decode()
    if (ticket !== serial) return
    atelier = createPainter({
      row: selected,
      variant,
      icon,
      stage,
      buffer: previous?.data,
      close: () => closePaint(true),
      copy,
      showToast,
      source: BASE,
      recipe,
      route,
    })
    el('paint').hidden = false
    el('detail').hidden = true
    pressed(el('brushes'), true)
    el('exit-paint').focus({ preventScroll: true })
    if (matchMedia('(max-width:745px)').matches) el('model').scrollIntoView({ block: 'start' })
  } catch (e) {
    if (ticket === serial) showToast('Couldn’t load paint tools for this model.')
  } finally {
    if (ticket === serial) el('brushes').disabled = false
  }
}
async function save(path, filename) {
  el('options').open = false
  el('download').disabled = true
  try {
    const data = previous?.path === path ? previous.data : await request(path)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }))
    a.download = filename
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  } catch {
    showToast('Download unavailable. Try the collection on GitHub.')
  } finally {
    el('download').disabled = false
  }
}
function files(r, moving) {
  const path = currentFile()
  const leaf = r.id.split('/').pop()
  const list = el('files')
  list.replaceChildren()
  const icon = r.kind === 'icon'
  const filename =
    leaf + (r.id === MORU ? '-' + variant : moving ? '-animated' : '') + (icon ? '.png' : '.glb')
  el('download').querySelector('span').textContent = icon ? 'Download PNG' : 'Download GLB'
  el('download').onclick = () => save(path, filename)
  if (!icon) {
    list.append(button('Editable volume · VOX', () => save('vox/' + r.id + '.bin', leaf + '.vox')))
    if (moving || variant === 'detail')
      list.append(button('Static model · GLB', () => save('glb/' + r.id + '.bin', leaf + '.glb')))
    if (r.clips) list.append(link('Joint files & animation keys', BASE + '/tree/main/rigs/' + r.id))
    if (r.scene || r.paletteCopy)
      list.append(
        button('Master layers · PNG', () => save('master/' + r.id + '.png', leaf + '-layers.png')),
      )
    if (r.closeUp) {
      if (variant !== 'detail')
        list.append(
          button('Preview close-up model', () => {
            el('options').open = false
            select(r, 'detail')
          }),
        )
      list.append(
        button('Close-up layers · PNG', () =>
          save('detail/' + r.id + '.png', leaf + '-detail.png'),
        ),
      )
    }
  }
  list.append(
    link(
      'Source on GitHub',
      BASE + '/blob/main/' + (icon ? 'icons/' : 'models/') + r.id + (icon ? '.png' : '.vox'),
    ),
  )
  const native = publicAsset(r.id, moving, variant)
  list.append(link('Open in PlayDrop', PLAY + '/creators/olivier/assets/sw-' + native))
  for (const game of gameLinks(r, catalog.themes[r.theme]).slice(1))
    list.append(link('Play ' + catalog.games[game], PLAY + '/@olivier/' + game))
  list.append(link('Collection ZIP', collectionZip(catalog.themes[r.theme].id)))
}
function meta(r, moving) {
  const theme = catalog.themes[r.theme]
  const moru = r.id === MORU
  const fine = variant === 'detail'
  document.title = (moru ? 'Moru' : r.title) + ' · Stack Worlds'
  title.textContent = moru ? 'Moru' : r.title
  title.className =
    title.textContent.length > 18 ? 'long' : title.textContent.length > 11 ? 'medium' : ''
  el('kind').textContent = moving ? 'Animated' : fine ? 'Close-up' : category[r.kind]
  el('theme').textContent = theme.title
  el('theme').onclick = () => filterBy(theme.id)
  const stats = el('facts')
  stats.replaceChildren()
  const fact = (k, v) => {
    const a = document.createElement('div')
    a.append(txt('dt', k), txt('dd', v))
    stats.append(a)
  }
  const s = el('story')
  s.replaceChildren()
  if (moru)
    s.textContent = fine
      ? 'The original dense sculpture, preserved for close-ups. Choose a skyline below to return to the lighter moving model.'
      : 'This gentle giant carries a town on his back. Pick a skyline and take it for a walk.'
  else if (stories[r.id]) s.textContent = stories[r.id]
  else if (moving)
    s.textContent =
      'Try the different motions, then download the model with all its clips or edit the individual joints.'
  else if (r.kind === 'icon')
    s.textContent =
      'A transparent, native-size pixel icon. Use nearest-neighbor sampling to keep the edges crisp.'
  else s.textContent = theme.about
  for (const game of gameLinks(r, theme).slice(0, 1)) {
    s.append(' ', link(catalog.games[game] + ' ↗', PLAY + '/@olivier/' + game))
  }
  el('variants').hidden = !moru
  if (moru) {
    const controls = el('styles')
    controls.replaceChildren()
    el('choice').textContent =
      'Skyline · ' + (fine ? 'Close-up' : variant === 'static' ? 'Still' : skyline[variant][0])
    for (const [key, [name, id]] of Object.entries(skyline)) {
      const b = button('', () => select(r, key, clipName))
      b.className = 'skin'
      const img = new Image()
      img.src = 'thumbs/' + id + '.webp'
      img.alt = name
      b.title = name
      pressed(b, variant === key)
      b.append(img)
      controls.append(b)
    }
  }
  if (moving) {
    if (moru && variant !== 'plain') fact('Buildings', '4')
    else fact('Volume', r.size.join('×'))
    fact(moru ? 'Body parts' : 'Parts', r.parts)
    fact('Clips', r.clips.length)
  } else if (r.kind === 'icon') {
    fact('Pixels', r.size.slice(0, 2).join('×'))
    fact('Format', 'RGBA')
  } else {
    const { size, voxelsPerMeter } = fine ? r.closeUp : r
    fact('Volume', size.join('×'))
    if (!fine) fact('Colors', number(r.colors))
    fact(r.scaleEstimated ? 'Voxels/m ≈' : 'Voxels/m', Number(voxelsPerMeter.toFixed(2)))
  }
  files(r, moving)
}
function stageMessage(value = '') {
  el('notice').textContent = value
  el('notice').hidden = !value
}
async function select(row, skin, clip) {
  const id = ++serial
  closePaint()
  el('brushes').disabled = true
  loading?.abort()
  loading = new AbortController()
  const signal = loading.signal
  selected = row
  variant =
    row.id === MORU && (Object.hasOwn(skyline, skin) || ['detail', 'static'].includes(skin))
      ? skin
      : row.id === MORU
        ? 'fair'
        : null
  const icon = row.kind === 'icon'
  const moving = !!row.clips && !['detail', 'static'].includes(variant)
  clipName = moving ? motionFor(row, clip) : null
  el('options').open = false
  delete el('model').dataset.activeModel
  turn(false)
  stage?.clear()
  el('motion').hidden = !moving
  if (moving) {
    el('clip').replaceChildren(...row.clips.map((s) => new Option(pretty(s), s)))
    el('clip').value = clipName
  }
  el('spin').hidden = icon
  el('home').hidden = icon
  const path = currentFile()
  const poster = el('poster')
  poster.dataset.art = row.kind
  poster.hidden = false
  poster.src = icon ? path : 'thumbs/' + row.id + '.webp'
  poster.alt = row.title
  poster.classList.toggle('loading', !icon)
  el('view').style.cursor = icon ? 'default' : ''
  stageMessage()
  meta(row, moving)
  markSelection()
  reflect()
  if (icon) {
    el('model').dataset.activeModel = row.id
    el('brushes').disabled = false
    return
  }
  const timer = setTimeout(() => {
    if (id === serial) stageMessage('Opening 3D view…')
  }, 850)
  try {
    const [{ Stage }, data] = await Promise.all([import('./stage.js'), request(path, signal)])
    if (id !== serial) return
    previous = { path, data }
    if (!stage) {
      stage = new Stage(el('view'))
      stage.onSpinStop = () => turn(false)
      stage.onPlaybackEnd = () => swapIcon(el('playback'), 'play', 'Replay animation')
    }
    play(playing)
    await stage.open(data, row, clipName)
    if (id !== serial) return
    stageMessage()
    poster.hidden = true
    el('model').dataset.activeModel = row.id
    el('brushes').disabled = false
  } catch (e) {
    if (id !== serial || signal.aborted) return
    poster.classList.remove('loading')
    stageMessage('Still preview · 3D view unavailable')
    el('spin').hidden = el('home').hidden = el('motion').hidden = true
  } finally {
    clearTimeout(timer)
  }
}
function markSelection() {
  for (const b of el('grid').children) {
    if (b.dataset.id === selected?.id) b.setAttribute('aria-current', 'true')
    else b.removeAttribute('aria-current')
  }
}
function focusModel(r) {
  select(r)
  window.scrollTo({ top: 0 })
  el('view').focus({ preventScroll: true })
}
function addRows() {
  const grid = el('grid')
  const frag = document.createDocumentFragment()
  const end = Math.min(candidates.length, shown + 42)
  for (const r of candidates.slice(shown, end)) {
    const card = button('', () => focusModel(r))
    card.className = 'tile'
    card.dataset.id = r.id
    card.title = r.title
    const img = new Image()
    img.decoding = 'async'
    img.loading = 'lazy'
    img.src = 'thumbs/' + r.id + '.webp'
    img.alt = ''
    card.append(img, txt('span', r.title))
    if (r.clips) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      const use = document.createElementNS(svg.namespaceURI, 'use')
      use.setAttribute('href', '#play')
      svg.append(use)
      svg.setAttribute('class', 'moving')
      svg.setAttribute('aria-label', 'Animated')
      card.append(svg)
    }
    frag.append(card)
  }
  grid.append(frag)
  shown = end
  markSelection()
  el('more').hidden = shown === candidates.length
  el('empty').hidden = !!shown
}
const normalize = (s) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
function filter() {
  if (!catalog) return
  const theme = el('filter').value
  const tokens = normalize(el('query').value)
  candidates = catalog.designs.filter((r) => {
    if (active === 'motion' ? !r.clips : active && r.kind !== active) return false
    if (theme && catalog.themes[r.theme].id !== theme) return false
    return tokens.every((s) => r.words.some((w) => w.startsWith(s)))
  })
  el('count').textContent =
    number(candidates.length) + (candidates.length === 1 ? ' design' : ' designs')
  const about = el('collection')
  about.hidden = !theme
  if (theme) {
    const t = catalog.themes.find((t) => t.id === theme)
    about.replaceChildren(
      txt('span', t.about),
      link('Get the ZIP', collectionZip(theme)),
      link('View on PlayDrop ↗', PLAY + '/asset-packs/olivier/stack-worlds-' + theme),
    )
  }
  el('random').disabled = !candidates.length
  for (const b of el('tabs').children) pressed(b, b.dataset.type === active)
  shown = 0
  el('grid').replaceChildren()
  addRows()
}
function filterBy(value = '') {
  active = ''
  el('filter').value = value
  el('query').value = ''
  filter()
  el('catalog').scrollIntoView()
}
async function navigate() {
  if (!catalog) return
  if (location.hash === '#catalog') {
    el('catalog').scrollIntoView()
    return
  }
  const p = new URLSearchParams(location.hash.slice(1))
  changeSky([0, 1, 2, 3].includes(+p.get('sky')) ? +p.get('sky') : 0)
  const theme = p.get('collection')
  if (theme && catalog.themes.some((c) => c.id === theme)) {
    el('filter').value = theme
    active = ''
    el('query').value = ''
    filter()
    select(candidates[0])
    return
  }
  const value = p.get('model')
  const row = items.get(value)
  const next = serial + 1
  await select(row || catalog.designs[0], p.get('look'), p.get('clip'))
  if (next !== serial) return
  const recipe = p.get('skin')
  if (row && recipe && !el('brushes').disabled) await paint(recipe)
  if (value && !items.has(value)) showToast("That model isn't in this edition.")
}
function events() {
  el('brushes').onclick = () => paint()
  el('enlarge').onclick = () => expand(!document.body.classList.contains('expanded'))
  el('spin').onclick = () => turn(!stage?.spin)
  el('home').onclick = () => {
    turn(false)
    stage?.fit()
  }
  el('playback').onclick = () => play(stage?.motion?.ended || !playing)
  el('clip').onchange = (e) => {
    clipName = e.target.value
    stage?.setClip(clipName)
    play(true)
    reflect()
  }
  el('attr').onclick = () => {
    const name =
      selected.id === MORU && Object.hasOwn(skyline, variant)
        ? 'Moru · ' + skyline[variant][0]
        : selected.title
    copy(
      name +
        ' — Stack Worlds by PlayDrop Inc. and contributors, ' +
        BASE +
        ', CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).',
      'Credit copied',
    )
  }
  el('share').onclick = () => copy(location.href.split('#')[0] + route(), 'Model link copied')
  ;[...el('scenes').children].forEach(
    (b, i) =>
      (b.onclick = () => {
        changeSky(i)
        reflect()
      }),
  )
  el('query').oninput = filter
  el('query').onkeydown = (e) => {
    if (e.key === 'Enter' && candidates.length) focusModel(candidates[0])
  }
  el('filter').onchange = filter
  el('more').onclick = () => {
    const start = shown
    addRows()
    el('grid').children[start]?.focus()
  }
  el('clear').onclick = () => filterBy()
  el('random').onclick = () => {
    if (!candidates.length) return
    const pool = candidates.length === 1 ? candidates : candidates.filter((r) => r !== selected)
    focusModel(pool[Math.floor(Math.random() * pool.length)])
  }
  for (const b of el('tabs').children)
    b.onclick = () => {
      active = b.dataset.type
      filter()
    }
  document.addEventListener('click', (e) => {
    if (!el('options').contains(e.target)) el('options').open = false
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (el('options').open) {
        el('options').open = false
        el('options').querySelector('summary').focus()
      }
      if (document.body.classList.contains('expanded')) expand(false)
      else if (atelier) closePaint(true)
    }
  })
  window.addEventListener('hashchange', navigate)
  for (const b of document.querySelectorAll('a[href="#catalog"]')) {
    b.addEventListener('click', (e) => {
      e.preventDefault()
      el('catalog').scrollIntoView()
      el('query').focus({ preventScroll: true })
    })
  }
}
async function init() {
  catalog =
    'DecompressionStream' in window
      ? JSON.parse(new TextDecoder().decode(await request('library.bin')))
      : await fetch('library.json').then((r) => r.json())
  for (const t of [...catalog.themes].sort((a, b) => a.title.localeCompare(b.title))) {
    el('filter').append(new Option(t.title, t.id))
  }
  for (const r of catalog.designs) {
    items.set(r.id, r)
    const t = catalog.themes[r.theme]
    r.words = normalize(
      [
        r.title,
        r.id,
        r.kind,
        t.title,
        ...(r.clips || []),
        ...gameLinks(r, t).map((slug) => catalog.games[slug]),
      ].join(' '),
    )
  }
  events()
  play(playing)
  filter()
  navigate()
  if (!selected) select(catalog.designs[0])
}
init().catch(() => stageMessage('Library unavailable. Try a refresh or get the files on GitHub.'))
