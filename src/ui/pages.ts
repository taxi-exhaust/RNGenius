import type { Route } from '../domain/data'
import { defaultLanguage, languageDirectory, languages, locales, type Language } from '../i18n'
import { routeNames } from './language'

export type Page = Route | 'home'
const calculatorName = 'SkyBlock RNG Calculator'
const siteTitle = 'RNGenius | ' + calculatorName
export const site = 'https://taxi-exhaust.github.io/RNGenius/'
export function pagePath(page: Page, lang: Language) {
  const directory = languageDirectory(lang)
  return (directory ? directory + '/' : '') + (page === 'home' ? '' : page + '/')
}

export function pageInfo(page: Page, lang: Language) {
  const { tag, ogLocale, messages } = locales[lang]
  const heading = page === 'home' ? calculatorName : routeNames[page].name
  const title = page === 'home' ? siteTitle : heading + ' · ' + siteTitle
  const description = messages.pages[page]
  const url = site + pagePath(page, lang)
  const image = site + pagePath('home', lang) + 'preview.jpg'
  const imageAlt = messages.pages.imageAlt
  const alternates = Object.fromEntries(languages.map((id) => [locales[id].tag, site + pagePath(page, id)]))
  alternates['x-default'] = alternates[locales[defaultLanguage].tag]
  const meta = {
    description,
    'og:title': title,
    'og:description': description,
    'og:url': url,
    'og:locale': ogLocale,
    'og:image': image,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': imageAlt,
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': imageAlt,
  }
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: title,
    description,
    url,
    image,
    inLanguage: tag,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
  }
  return { heading, title, description, url, alternates, meta, schema }
}

// Reuse the built page's tags when the calculator changes routes without a reload.
export function updatePage(page: Page, lang: Language) {
  const { title, url, alternates, meta, schema } = pageInfo(page, lang)
  document.documentElement.lang = schema.inLanguage
  document.title = title
  for (const [key, value] of Object.entries(meta)) {
    const attr = key.startsWith('og:') ? 'property' : 'name'
    const tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
    if (tag) tag.content = value
  }
  document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', url)
  for (const [locale, href] of Object.entries(alternates)) {
    document.head.querySelector(`link[hreflang="${locale}"]`)?.setAttribute('href', href)
  }
  const data = document.head.querySelector('script[type="application/ld+json"]')
  if (data) data.textContent = JSON.stringify(schema)
}
