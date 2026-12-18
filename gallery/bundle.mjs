import { build } from 'esbuild'
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const outdir = resolve(root, '../build/site')
await mkdir(outdir, { recursive: true })
const read = (path) => readFile(join(root, path), 'utf8')
const copy = (src, key) => copyFile(join(root, src), join(outdir, key))

// No external scripts, fonts, analytics or API credentials are required.
await build({
  entryPoints: [join(root, 'src/main.js')],
  outdir,
  format: 'esm',
  target: 'es2022',
  bundle: true,
  splitting: true,
  minify: true,
  chunkNames: 'parts/[name]-[hash]',
  legalComments: 'eof',
})
for (const file of ['style.css', 'mark.svg', 'sky0.webp', 'sky1.webp', 'sky2.webp'])
  await copy('src/' + file, file)
const catalog = JSON.parse(await read('../collections.json'))
const count = catalog.themes.reduce((n, t) => n + t.designs.length, 0)
const template = await read('src/index.html')
const html = template
  .replaceAll('{{designs}}', count.toLocaleString('en-US'))
  .replaceAll('{{games}}', String(Object.keys(catalog.games).length))
await writeFile(join(outdir, 'index.html'), html)
const licenses = [await read('../LICENSE'), await read('node_modules/three/LICENSE')]
for (const face of ['outfit', 'dm-sans']) {
  const source = 'node_modules/@fontsource-variable/' + face
  licenses.push(await read(source + '/LICENSE'))
  await copy(source + '/files/' + face + '-latin-wght-normal.woff2', face + '.woff2')
}
await copy('../ART-LICENSE.md', 'art.txt')
await copy('../docs/img/worlds.jpg', 'worlds.jpg')
await copy('../docs/img/arcade.png', 'arcade.png')
await copy('../docs/img/frontier.png', 'frontier.png')
await copy('../docs/img/atlas.png', 'atlas.png')
await copy('../docs/img/forge.png', 'forge.png')
await writeFile(join(outdir, 'licenses.txt'), licenses.join('\n\n'))
await writeFile(join(outdir, '.nojekyll'), '')
console.log('Gallery UI ready in build/site')
