// Preserve the published identifiers of the original wildlife and town variants.
export function publicAsset(id, moving, look) {
  const leaf = id.split('/').pop()
  if (moving && id === 'footfall/heroes-moru')
    return look === 'plain' ? 'moving-moru' : 'moru-' + look
  if (moving && id.startsWith('wildlife/')) return 'moving-' + leaf.replace(/^zoo-/, '')
  return leaf
}

export function gameLinks(row, theme) {
  return row.games || (theme.games.length === 1 ? theme.games : [])
}

export function motionFor(row, clip) {
  if (row.clips.includes(clip)) return clip
  const preview = {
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
