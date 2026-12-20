// Use physical entry points so that GitHub Pages works without a rewrite rule.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
const index = await readFile('dist/index.html', 'utf8')
for (const [slug, name] of Object.entries({
  'frozen-corpses': 'Frozen Corpses',
  'crystal-nucleus': 'Crystal Nucleus',
  catacombs: 'Catacombs',
  slayer: 'Slayer',
  experimentation: 'Experimentation Table',
})) {
  const page = index
    .replaceAll('="./', '="../')
    .replace(/<title>.*?<\/title>/, '<title>' + name + ' · RNGenius</title>')
  await mkdir('dist/' + slug, { recursive: true })
  await writeFile('dist/' + slug + '/index.html', page)
}
await writeFile('dist/.nojekyll', '')
