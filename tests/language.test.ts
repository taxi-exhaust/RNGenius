import test from 'node:test'
import assert from 'node:assert/strict'
import { routes, corpses, chests, stakes, loot } from '../src/domain/data'
import { defaultLanguage, languages, languageFromDirectory, locales } from '../src/i18n'
import { language } from '../src/ui/language'
import { pageInfo, pagePath, site } from '../src/ui/pages'

test('Every registered language has a distinct directory and reciprocal links on every page', () => {
  assert.equal(pagePath('home', 'en'), '')
  assert.equal(pagePath('catacombs', 'zh'), 'zh-CN/catacombs/')
  assert.equal(languageFromDirectory('RNGenius'), undefined)
  for (const lang of languages) {
    const { tag, ogLocale, messages } = locales[lang]
    if (lang !== defaultLanguage) assert.equal(languageFromDirectory(tag), lang)
    for (const page of ['home', ...routes] as const) {
      const info = pageInfo(page, lang)
      assert.equal(info.schema.inLanguage, tag)
      assert.equal(info.meta['og:locale'], ogLocale)
      assert.equal(info.description, messages.pages[page])
      assert.equal(info.url, site + pagePath(page, lang))
      assert.equal(info.alternates['x-default'], site + pagePath(page, defaultLanguage))
      for (const other of languages) {
        assert.equal(info.alternates[locales[other].tag], site + pagePath(page, other))
      }
    }
  }
})

test('Game names match in English and Chinese while interface copy still changes', () => {
  const en = language('en'),
    zh = language('zh')
  assert.equal(en.t.boosts.allOn, 'All on')
  assert.equal(zh.t.boosts.allOn, '全部开启')
  assert.equal(en.t.common.openCorpse('Lapis'), 'Open Lapis')
  assert.equal(zh.t.common.openCorpse('Lapis'), '开启 Lapis')
  for (const r of routes) assert.equal(zh.route(r), en.route(r))
  corpses.forEach((value, i) => assert.equal(zh.corpse(i), value))
  stakes.forEach((value, i) => assert.equal(zh.stake(i), value))
  chests.forEach((value, i) => assert.equal(zh.chest(i), value + ' Chest'))
  loot.slayers.forEach((boss, i) => assert.equal(zh.bossName(i), boss.name))
  for (const key of ['bits', 'powder', 'mithril', 'gemstone', 'motes']) assert.equal(zh.item(key), en.item(key))
})
