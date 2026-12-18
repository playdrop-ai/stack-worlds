// Preserve the published identifiers of the original wildlife and town variants.
export function publicAsset(id, moving, look) {
  const leaf = id.split('/').pop()
  if (moving && id === 'footfall/heroes-moru')
    return look === 'plain' ? 'moving-moru' : 'moru-' + look
  if (moving && id.startsWith('wildlife/')) return 'moving-' + leaf.replace(/^zoo-/, '')
  return leaf
}

// Older collections group multiple games without per-model credits.
// Only link a shared landmark to the games in which it was verified.
const landmarks = new Map([
  ['antiquity/antiquity-sun-pyramid', ['nilewake']],
  ['antiquity/antiquity-amphitheatre', ['via-luma']],
  ['metropolis/district-solana-shop-3', ['brightport-city-builder']],
  ['metropolis/vista-sunwheel', ['coaster-cove-tycoon', 'brightport-city-builder']],
])

export function gameLinks(row, theme) {
  if (row.games) return row.games
  if (theme.games.length === 1) return theme.games
  return (landmarks.get(row.id) || []).filter((slug) => theme.games.includes(slug))
}

export function motionFor(row, clip) {
  if (row.clips.includes(clip)) return clip
  const preview = {
    'drake/drake-suncrown': 'Flight',
    'wardens/wardens-ilyra': 'March',
    'circuit/circuit-sora': 'Hairpin',
    'venture/venture-founder-amal': 'Pitch',
    'corsair/corsair-salamander': 'Under way',
    'zoo/zoo-shelduck': 'Dart',
    'household/household-luma-counter': 'openShop',
    'stack-city/stack-city-sunbreak-removals': 'Drive',
    'corsair/corsair-brig': 'Broadside',
    'divinity/divinity-hand': 'grip',
    'diner/diner-nell': 'run',
    'frontline/frontline-bastion': 'Traverse',
    'dominion/dominion-wyvern': 'Soar',
    'gamedev/gamedev-lumi': 'Test',
    'homestead/homestead-suncrest': 'Harvest',
    'reelguard/reelguard-guard': 'Strike',
    'mower/mower-redwing': 'Mow',
    'warlords/warlords-maera': 'March',
    'warlords/warlords-dragon': 'Strike',
    'invasion/invasion-gorer': 'Trample',
    'scrap/scrap-riff': 'Drift',
    'tamer/tamer-vaeli': 'Cheer',
    'relic/relic-iria': 'Run',
    'frost/frost-vera': 'Shiver',
    'brawl/brawl-zia': 'Run',
    'footfall/heroes-moru': 'Walk',
    'wildlife/zoo-peafowl': 'Unfurl',
    'menagerie/menagerie-spinosaurus': 'Walk',
    'menagerie/menagerie-tide-otter': 'Wave',
    'banners/banners-sea-drake': 'Charge',
    'legion/legion-bull': 'strike',
    'legion/legion-orra': 'hop',
  }[row.id]
  return row.clips.includes(preview) ? preview : row.clips[0]
}
