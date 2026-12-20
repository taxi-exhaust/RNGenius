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
export const currentPage = () => (routes.includes(tail()) ? tail() : routes[0])
export const href = (r: Route) => root + r + '/'
export const art = (name: string) => root + 'art/' + name + '.webp'
