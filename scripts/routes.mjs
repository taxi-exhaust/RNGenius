// Physical entry points let GitHub Pages serve every language and activity without rewrites.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { routes } from '../src/domain/data.ts'
import { languages, locales } from '../src/i18n/index.ts'
import { routeNames } from '../src/ui/language.ts'
import { pageInfo, pagePath, site } from '../src/ui/pages.ts'

const index = await readFile('dist/index.html', 'utf8')
const urls = []
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')

for (const lang of languages) {
  const { messages: t, preview } = locales[lang]
  for (const page of ['home', ...routes]) {
    const path = pagePath(page, lang)
    const base = '../'.repeat(path.split('/').length - 1) || './'
    const { heading, title, description, url, alternates, meta, schema } = pageInfo(page, lang)
    urls.push(url)
    const head = [
      `<title>${escape(title)}</title>`,
      `<link rel="canonical" href="${url}" />`,
      `<link rel="sitemap" type="application/xml" href="${site}sitemap.xml" />`,
      ...Object.entries(alternates).map(
        ([locale, href]) => `<link rel="alternate" hreflang="${locale}" href="${href}" />`,
      ),
      ...Object.entries(meta).map(([key, value]) => {
        const attr = key.startsWith('og:') ? 'property' : 'name'
        return `<meta ${attr}="${key}" content="${escape(value)}" />`
      }),
      `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`,
    ]
    const links = routes.map(
      (route) => `<a href="${base + pagePath(route, lang)}">${routeNames[route].name}</a>`,
    )
    const switches = languages
      .filter((id) => id !== lang)
      .map((id) => {
        const { tag, name } = locales[id]
        return `<a href="${base + pagePath(page, id)}" lang="${tag}">${escape(name)}</a>`
      })
    const intro = `<div id="root">
      <div class="page-intro">
        <a href="${base + pagePath('home', lang)}">RNGenius</a>
        <h1>${escape(heading)}</h1>
        <p>${escape(description)}</p>
        <nav aria-label="${escape(t.navigation.activities)}">${links.join(' · ')}</nav>
        ${switches.join(' · ')}
        <noscript>${escape(t.navigation.noScript)}</noscript>
      </div>
    </div>`
    const html = index
      .replaceAll('="./', '="' + base)
      .replace('<html lang="en">', `<html lang="${schema.inLanguage}">`)
      .replace(/<title>.*?<\/title>/, () => head.join('\n    '))
      .replace('<div id="root"></div>', () => intro)
    await mkdir('dist/' + path, { recursive: true })
    await writeFile('dist/' + path + 'index.html', html)
  }
  await sharp('docs/qa/' + preview)
    .resize(1200, 630)
    .jpeg({ quality: 90 })
    .toFile('dist/' + pagePath('home', lang) + 'preview.jpg')
}

await writeFile(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}
</urlset>
`,
)
await writeFile('dist/.nojekyll', '')
