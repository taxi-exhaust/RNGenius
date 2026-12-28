import { createRoot } from 'react-dom/client'
import {
  useEffect,
  useMemo,
  useState,
  useRef,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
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
import { entryLanguage, root, currentPage, href } from './ui/paths'
import { updatePage } from './ui/pages'
import { useCalculator } from './ui/useCalculator'
import { dismissDialog, switchScreen } from './ui/motion'
import { Header, Footer } from './ui/Navigation'
import { useAppearance } from './ui/Appearance'
import { Scenery } from './ui/Scenery'
import { Arena, TypeSelection, Corpses, RunSummary } from './ui/Arena'
import { Panels } from './ui/Panels'
import { MarketBoard } from './ui/MarketBoard'
import { PriceSettings } from './ui/PriceSettings'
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
import './styles/start.css'
import './styles/motion.css'

const threeColumns = matchMedia('(min-width: 1260px)')
const wideScreen = matchMedia('(min-width: 1024px)')
const phoneScreen = matchMedia('(max-width: 760px)')
const viewport = () =>
  threeColumns.matches ? 'desktop' : wideScreen.matches ? 'laptop' : phoneScreen.matches ? 'phone' : 'tablet'
function onResize(notify: () => void) {
  const queries = [threeColumns, wideScreen, phoneScreen]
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
  const { page, boss, floor } = restore('location', { page: '', boss: 0, floor: 'F7' })
  const activity = currentPage() ?? routes.find((r) => r === page)
  return {
    page: activity ?? routes[0],
    home: !activity,
    boss: loot.slayers[boss] ? boss : 0,
    floor: linkedFloor(Object.hasOwn(loot.floors, floor) ? floor : 'F7'),
  }
}
// Changing scene brightness should not rerender every row of the market.
function PageFrame({ page, home, children }: { page: Route; home: boolean; children: ReactNode }) {
  const appearance = useAppearance()
  return (
    <div
      className={home ? 'app start' : 'app page-' + routes.indexOf(page)}
      data-animations={appearance.values.animations && !appearance.reduced}
    >
      <Scenery
        brightness={appearance.values.brightness}
        parallax={appearance.values.parallax && !appearance.reduced}
      />
      <Header appearance={appearance} />
      {children}
    </div>
  )
}

// The mask follows document scroll, so only the leading edge of the
// calculator disappears. The real scene stays visible behind the toolbar.
function Workspace({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!
    const sync = () => node.style.setProperty('--page-y', Math.max(0, window.scrollY) + 'px')
    sync()
    window.addEventListener('scroll', sync, { passive: true })
    return () => window.removeEventListener('scroll', sync)
  }, [])
  return <main ref={ref}>{children}</main>
}

function App() {
  const [{ page, boss, floor, home }, setWhere] = useState(loadLocation)
  const [{ initial, preferences }] = useState(() => readPreferences(page, boss, floor))
  const [shared, setShared] = useState<Preferences>(() =>
    entryLanguage ? { ...preferences, lang: entryLanguage } : preferences,
  )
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
  const wide = layout === 'desktop' || layout === 'laptop'
  function viewMarket(scope: MarketScope = 'all') {
    setPopups([])
    setJump({ scope })
  }
  useEffect(() => {
    if (wide) setPopups((list) => list.filter((p) => p !== 'modifiers' && p !== 'strategy'))
  }, [wide])
  const strings = useMemo(() => language(g.lang), [g.lang])
  const feeds = useMarket(g.autoAuction, g.priceMode === 'recent')
  const config = useMemo(() => ({ page, boss, floor, g, s }), [page, boss, floor, g, s])
  const result = useCalculator(config, feeds.market, !home, popups.includes('shaft'))
  const focus = page === 'frozen-corpses' ? s.focus : 0
  useLayoutEffect(() => {
    const destination = home ? 'home' : page
    updatePage(destination, g.lang)
    // Keep floor links intact when switching languages or resuming a saved activity.
    const path = href(destination, g.lang)
    if (location.pathname !== path) history.replaceState(null, '', path + location.search + location.hash)
  }, [page, home, g.lang])
  useEffect(() => {
    if (!home) persist('location', { page, boss, floor })
  }, [home, page, boss, floor])
  useEffect(() => {
    persist('strategyDefaults', initial)
    persist('global', shared)
  }, [shared, initial])
  useEffect(() => {
    if (!home) saveProfile(page, boss, floor, profileData)
  }, [home, profileData, page, boss, floor])

  function navigate(destination: Route | 'home', who = boss, where = floor, push = true) {
    const start = destination === 'home'
    const next = start ? page : destination
    const switching = home !== start || page !== next
    if (push && switching) history.pushState(null, '', href(destination, g.lang))
    if (push && !switching && page === 'catacombs' && where !== floor) {
      // Share a floor without embedding a player's XP, prices or chosen target.
      const url = new URL(location.href)
      url.searchParams.set('floor', where)
      history.replaceState(null, '', url)
    }
    const newProfile = profileKey(page, boss, floor) !== profileKey(next, who, where)
    const returnFocus = start && document.activeElement?.matches(':focus-visible')
    function update() {
      if (newProfile) setProfile(readProfile(next, who, where, initial))
      setWhere({ page: next, boss: who, floor: where, home: start })
      setPopups([])
      if (switching) {
        setJump(undefined)
        window.scrollTo(0, 0)
        if (returnFocus) {
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLAnchorElement>('.start .tab[href="' + href(next, g.lang) + '"]')
              ?.focus({ preventScroll: true }),
          )
        }
      }
    }
    if (switching) switchScreen(home !== start ? 'picker' : 'activity', update)
    else if (newProfile) switchScreen('profile', update)
    else update()
  }
  useEffect(() => {
    const back = () => navigate(currentPage() ?? 'home', boss, linkedFloor(floor), false)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  })
  const change = (v: Partial<Profile>) => {
    const update = () => setProfile((prev) => updateProfile(page, boss, floor, initial, prev, v))
    if ((v.tier !== undefined && v.tier !== s.tier) || (v.stake !== undefined && v.stake !== s.stake))
      switchScreen('profile', update)
    else update()
  }
  const global = (v: Partial<Preferences>) => {
    setShared((prev) => ({ ...prev, ...v }))
  }
  const reset = () => change(modifierDefaults(page, boss, floor, s.tier))
  const close = () =>
    dismissDialog(() => {
      setPopups((a) => a.slice(0, -1))
    })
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
        home,
        navigate,
        choose: (who, where) => navigate(page, who, where),
      }}
    >
      {!home && (
        <a className="skip-link" href="#meter">
          {strings.t.navigation.skipToMeter}
        </a>
      )}
      <PageFrame page={page} home={home}>
        {!home && (
          <Workspace>
            {layout === 'desktop' && <TypeSelection />}
            <div className="calculator">
              <section className="dashboard">
                <div className="encounter">
                  {layout !== 'desktop' && <TypeSelection />}
                  <Arena showSummary={layout !== 'phone'} />
                </div>
                <Panels />
                {layout === 'phone' && (
                  <section className="mobile-summary" aria-label={strings.t.navigation.profitEstimates}>
                    {result.data && <RunSummary />}
                  </section>
                )}
                {page === 'frozen-corpses' && <Corpses />}
              </section>
              <MarketBoard key={page} jump={jump} />
              <Footer />
            </div>
            {wide && (
              <aside className="settings-rail">
                <PriceSettings />
                <SettingsPanel key={profile} />
              </aside>
            )}
          </Workspace>
        )}
        {home && <Footer />}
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
