import atlas from '../data/icons.json'
import { github, routes, type Route } from '../domain/data'
import type { Language } from '../domain/settings'
import { pagePath, type Page } from './pages'

const parts = () => location.pathname.replace(/\/(?:index\.html)?$/, '').split('/')
export const currentPage = () => {
  const page = parts().at(-1) as Route
  return routes.includes(page) ? page : undefined
}

// The optional language directory belongs to the page URL, never to the asset root.
const prefix = parts()
if (currentPage()) prefix.pop()
export const chineseEntry = prefix.at(-1) === 'zh-CN'
if (chineseEntry) prefix.pop()
export const root = prefix.join('/') + '/'
export const href = (page: Page, lang: Language) => root + pagePath(page, lang)

const docs = github + '/blob/main/docs/'
export const docHref = (name: 'guide' | 'activities' | 'credits', lang: Language) =>
  docs + name + (lang === 'zh' ? '.zh-CN.md' : '.md')
export const activityGuideHref = (page: Route, lang: Language) =>
  docHref('activities', lang) + '#' + (page === 'experimentation' ? 'experiments' : page)
export const modelHref = docs + 'ai/model.md'

// Atlas positions and cached image bytes must always be from one build.
const hashes: Record<string, string> = atlas.hashes
export const art = (name: string) => root + 'art/' + name + '.webp?v=' + hashes[name]
