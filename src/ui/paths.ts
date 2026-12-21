import atlas from '../data/icons.json'
import { routes, type Route } from '../domain/data'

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
// Atlas positions and cached image bytes must always be from one build.
const hashes: Record<string, string> = atlas.hashes
export const art = (name: string) => root + 'art/' + name + '.webp?v=' + hashes[name]
