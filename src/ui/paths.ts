import atlas from '../data/icons.json'
import { github, routes, type Route } from '../domain/data'
import type { Language } from '../domain/settings'

const tail = () =>
  location.pathname
    .replace(/(?:\/index\.html|\/)$/, '')
    .split('/')
    .pop() as Route
const prefix = routes.includes(tail())
  ? location.pathname
      .split('/' + tail())
      .slice(0, -1)
      .join('/' + tail()) + '/'
  : location.pathname.replace(/index\.html$/, '')
export const root = prefix.endsWith('/') ? prefix : prefix + '/'
export const currentPage = () => (routes.includes(tail()) ? tail() : undefined)
export const href = (r: Route) => root + r + '/'

const docs = github + '/blob/main/docs/'
export const docHref = (name: 'guide' | 'activities' | 'credits', lang: Language) =>
  docs + name + (lang === 'zh' ? '.zh-CN.md' : '.md')
export const activityGuideHref = (page: Route, lang: Language) =>
  docHref('activities', lang) + '#' + (page === 'experimentation' ? 'experiments' : page)
export const modelHref = docs + 'ai/model.md'

// Atlas positions and cached image bytes must always be from one build.
const hashes: Record<string, string> = atlas.hashes
export const art = (name: string) => root + 'art/' + name + '.webp?v=' + hashes[name]
