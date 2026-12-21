import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState, useSyncExternalStore, useRef, type ReactNode } from 'react'
import { routes, loot, type Route } from './domain/data'
import { persist, profileKey, restore, type Settings } from './domain/settings'
import {
  splitModes,
  readPreferences,
  readProfile,
  saveProfile,
  strategyKey,
  updateProfile,
  type Preferences,
  type Profile,
} from './domain/profiles'
import { useMarket } from './market/useMarket'
import { modifierDefaults } from './domain/boosts'
import { language } from './ui/language'
import { Context, type MarketScope, type Popup } from './ui/context'
import { root, currentPage, href } from './ui/paths'
import { useCalculator } from './ui/useCalculator'
import { Header, Footer } from './ui/Navigation'
import { useAppearance } from './ui/Appearance'
import { Scenery } from './ui/Scenery'
import { Arena, TypeSelection, Corpses, RunSummary } from './ui/Arena'
import { Panels } from './ui/Panels'
import { MarketBoard } from './ui/MarketBoard'
import { SettingsPanel } from './ui/SettingsPanel'
import { Overlays } from './ui/Overlays'
import './styles/base.css'
import './styles/arena.css'
import './styles/panels.css'
import './styles/dialogs.css'
import './styles/modifiers.css'
import './styles/market.css'
import './styles/mobile.css'
import './styles/scenery.css'
import './styles/motion.css'

const wideScreen = matchMedia('(min-width: 1024px)')
const phoneScreen = matchMedia('(max-width: 760px)')
const viewport = () => (wideScreen.matches ? 'desktop' : phoneScreen.matches ? 'phone' : 'tablet')
function onResize(notify: () => void) {
  const queries = [wideScreen, phoneScreen]
  for (const q of queries) q.addEventListener('change', notify)
  return () => {
    for (const q of queries) q.removeEventListener('change', notify)
  }
}

function linkedFloor(fallback: string) {
  if (currentPage() !== 'catacombs') return fallback
  const floor = new URLSearchParams(location.search).get('floor')?.toUpperCase()
  return floor && Object.hasOwn(loot.floors, floor) ? floor : fallback
}
function loadLocation() {
  const { boss, floor } = restore('location', { boss: 0, floor: 'F7' })
  return {
    page: currentPage(),
    boss: loot.slayers[boss] ? boss : 0,
    floor: linkedFloor(Object.hasOwn(loot.floors, floor) ? floor : 'F7'),
  }
}
// Changing scene brightness should not rerender every row of the market.
function PageFrame({ page, children }: { page: Route; children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null)
  const appearance = useAppearance(container)
  return (
    <div
      ref={container}
      className={'app page-' + routes.indexOf(page)}
      data-animations={appearance.values.animations && !appearance.reduced}
      data-parallax={appearance.values.parallax && !appearance.reduced}
    >
      <Scenery brightness={appearance.values.brightness} />
      <Header appearance={appearance} />
      {children}
    </div>
  )
}

function App() {
  const [{ page, boss, floor }, setWhere] = useState(loadLocation)
  const [{ initial, preferences }] = useState(readPreferences)
  const [shared, setShared] = useState(preferences)
  const [profileData, setProfile] = useState(() => readProfile(page, boss, floor, initial))
  const { modes, settings: s } = useMemo(() => splitModes(profileData), [profileData])
  const g = useMemo(() => ({ ...shared, ...modes }), [shared, modes])
  // Keep the personal preset accessible when the mobile sheet is closed or
  // a profile is revisited, without persisting an extra settings store.
  const [backups, setBackups] = useState<Record<string, Partial<Settings> | undefined>>({})
  const profile = strategyKey(page, profileKey(page, boss, floor), s)
  const [popups, setPopups] = useState<Popup[]>([])
  const [jump, setJump] = useState<{ scope: MarketScope }>()
  const layout = useSyncExternalStore(onResize, viewport)
  const wide = layout === 'desktop'
  function viewMarket(scope: MarketScope = 'all') {
    setPopups([])
    setJump({ scope })
  }
  useEffect(() => {
    if (wide) setPopups((list) => list.filter((p) => p !== 'modifiers' && p !== 'strategy'))
  }, [wide])
  const strings = useMemo(() => language(g.lang), [g.lang])
  const feeds = useMarket(g.autoAuction)
  const config = useMemo(() => ({ page, boss, floor, g, s }), [page, boss, floor, g, s])
  const result = useCalculator(config, feeds.market, true, popups.includes('shaft'))
  const focus = page === 'frozen-corpses' ? s.focus : 0
  useEffect(() => {
    document.documentElement.lang = g.lang === 'zh' ? 'zh-CN' : 'en'
    document.title = strings.route(page) + ' · RNGenius'
  }, [page, strings, g.lang])
  useEffect(() => {
    persist('strategyDefaults', initial)
    persist('global', shared)
  }, [shared, initial])
  useEffect(() => {
    saveProfile(page, boss, floor, profileData)
  }, [profileData, page, boss, floor])

  function navigate(next: Route, who = boss, where = floor, push = true) {
    if (push && page !== next) history.pushState(null, '', href(next))
    if (push && page === next && next === 'catacombs' && where !== floor) {
      // Share a floor without embedding a player's XP, prices or chosen target.
      const url = new URL(location.href)
      url.searchParams.set('floor', where)
      history.replaceState(null, '', url)
    }
    if (profileKey(page, boss, floor) !== profileKey(next, who, where))
      setProfile(readProfile(next, who, where, initial))
    setWhere({ page: next, boss: who, floor: where })
    persist('location', { boss: who, floor: where })
    setPopups([])
    if (next !== page) {
      setJump(undefined)
      window.scrollTo(0, 0)
    }
  }
  useEffect(() => {
    const back = () => navigate(currentPage(), boss, linkedFloor(floor), false)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  })
  const change = (v: Partial<Profile>) => {
    setProfile((prev) => updateProfile(page, boss, floor, initial, prev, v))
  }
  const global = (v: Partial<Preferences>) => {
    setShared((prev) => ({ ...prev, ...v }))
  }
  const reset = () => change(modifierDefaults(page, boss, floor, s.tier))
  const close = () => setPopups((a) => a.slice(0, -1))
  const show = (p: Popup) => setPopups((a) => [...a, p])

  return (
    <Context.Provider
      value={{
        ...config,
        ...strings,
        ...result,
        change,
        global,
        reset,
        presetBackup: backups[profile],
        rememberPreset: (value) => setBackups((before) => ({ ...before, [profile]: value })),
        feeds,
        focus,
        show,
        viewMarket,
        close,
        navigate,
        choose: (who, where) => navigate(page, who, where),
      }}
    >
      <a className="skip-link" href="#meter">
        {strings.t('Skip to RNG Meter', '跳到 RNG Meter')}
      </a>
      <PageFrame page={page}>
        <main>
          <div className="calculator">
            <section className="dashboard">
              <div className="encounter">
                <TypeSelection />
                <Arena showSummary={layout !== 'phone'} />
              </div>
              <Panels />
              {layout === 'phone' && result.data && (
                <section className="mobile-summary" aria-label={strings.t('Profit estimates', '收益估算')}>
                  <RunSummary />
                </section>
              )}
              {page === 'frozen-corpses' && result.data && <Corpses />}
            </section>
            <MarketBoard key={page} jump={jump} />
          </div>
          {wide && (
            <aside className="settings-rail" key={profile}>
              <SettingsPanel />
            </aside>
          )}
        </main>
        <Footer />
        {popups.map((p, i) => (
          <Overlays key={i} popup={p} />
        ))}
      </PageFrame>
    </Context.Provider>
  )
}
// A relative favicon would be resolved again after history.pushState on a subpage.
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
if (icon) icon.href = root + 'art/die.svg'
createRoot(document.getElementById('root')!).render(<App />)
