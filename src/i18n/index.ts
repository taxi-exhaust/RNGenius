import { en } from './en'
import { zh } from './zh-CN'

// Keys are saved preference IDs. The default language lives at the site root,
// other languages use their BCP 47 tag as the directory name.
type Locale = {
  tag: string
  name: string
  short: string
  timeLocale: string
  ogLocale: string
  docsSuffix: string
  preview: string
  messages: typeof en
}

export const locales = {
  en: {
    tag: 'en',
    name: 'English',
    short: 'EN',
    timeLocale: 'en-GB',
    ogLocale: 'en_US',
    docsSuffix: '',
    preview: 'start.webp',
    messages: en,
  },
  zh: {
    tag: 'zh-CN',
    name: '简体中文',
    short: '中文',
    timeLocale: 'zh-CN',
    ogLocale: 'zh_CN',
    docsSuffix: '.zh-CN',
    preview: 'start.zh-CN.webp',
    messages: zh,
  },
} satisfies Record<string, Locale>

export type Language = keyof typeof locales
export const defaultLanguage: Language = 'en'
export const languages = Object.keys(locales) as Language[]

export const languageDirectory = (lang: Language) => (lang === defaultLanguage ? '' : locales[lang].tag)
export const languageFromDirectory = (directory: string | undefined) =>
  languages.find((lang) => lang !== defaultLanguage && locales[lang].tag === directory)
