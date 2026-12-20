import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState } from 'react'
import '@fontsource/jersey-10/latin-400.css'
import '@fontsource-variable/nunito-sans/wght.css'
import { routes, loot, type Route } from './domain/data'
import {
  defaults,
  globalDefaults,
  persist,
  profileKey,
  restore,
  type Settings,
  type Global,
} from './domain/settings'
import { useMarket } from './market/useMarket'
import { validShaft } from './domain/mineshaft'
import { language } from './ui/language'
import { Context, type Popup } from './ui/context'
import { art, currentPage, href } from './ui/paths'
import { useCalculator } from './ui/useCalculator'
import { Header, Footer } from './ui/Navigation'
import { Arena } from './ui/Arena'
import { Panels } from './ui/Panels'
import { Overlays } from './ui/Overlays'
import './styles/base.css'
import './styles/arena.css'
import './styles/panels.css'
import './styles/dialogs.css'
import './styles/mobile.css'

function loadLocation() {
  const { boss, floor } = restore('location', { boss: 0, floor: 'F7' })
  return {
    page: currentPage(),
    boss: loot.slayers[boss] ? boss : 0,
    floor: Object.hasOwn(loot.floors, floor) ? floor : 'F7',
  }
}
function readSettings(page: Route, boss: number, floor: string) {
  const init = defaults(page, boss, floor)
  const values = restore(profileKey(page, boss, floor), init)
  const lastTier = loot.slayers[boss].tiers.length
  if (
    !validShaft(values.shaft) ||
    ![0, 1, 2, 3].includes(values.focus) ||
    ![0, 1, 2, 3, 4, 5].includes(values.stake) ||
    ![0, 1, 2, 3].includes(values.reset) ||
    (page === 'slayer' && (!Number.isInteger(values.tier) || values.tier < 3 || values.tier > lastTier)) ||
    ![8, 32, 64, 128].includes(values.planLength) ||
    !values.bottleMultiplier ||
    values.bossLuck > 10 ||
    values.treasure > 3 ||
    values.catBox > 10 ||
    values.echo > 10 ||
    values.echoEcho > 10
  )
    return init
  return values
}

function App() {
  const [{ page, boss, floor }, setWhere] = useState(loadLocation)
  const [g, setG] = useState(() => restore('global', globalDefaults))
  const [s, setS] = useState(() => readSettings(page, boss, floor))
  const [popups, setPopups] = useState<Popup[]>([])
  const strings = useMemo(() => language(g.lang), [g.lang])
  const feeds = useMarket(g.autoAuction)
  const config = useMemo(() => ({ page, boss, floor, g, s }), [page, boss, floor, g, s])
  const result = useCalculator(config, feeds.market, popups.includes('guide'), popups.includes('shaft'))
  const focus = page === 'frozen-corpses' ? s.focus : 0
  useEffect(() => {
    document.documentElement.lang = g.lang === 'zh' ? 'zh-CN' : 'en'
    document.title = strings.route(page) + ' · RNGenius'
  }, [page, strings, g.lang])
  useEffect(() => {
    persist('global', g)
  }, [g])
  useEffect(() => {
    persist(profileKey(page, boss, floor), s)
  }, [s, page, boss, floor])

  function navigate(next: Route, who = boss, where = floor, push = true) {
    if (push && page !== next) history.pushState(null, '', href(next))
    if (profileKey(page, boss, floor) !== profileKey(next, who, where)) setS(readSettings(next, who, where))
    setWhere({ page: next, boss: who, floor: where })
    persist('location', { boss: who, floor: where })
    setPopups([])
    if (next !== page) window.scrollTo(0, 0)
  }
  useEffect(() => {
    const back = () => navigate(currentPage(), boss, floor, false)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  })
  const change = (v: Partial<Settings>) => setS((prev) => ({ ...prev, ...v }))
  const global = (v: Partial<Global>) => setG((prev) => ({ ...prev, ...v }))
  const reset = () => setS({ ...defaults(page, boss, floor), xp: s.xp, focus: s.focus })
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
        feeds,
        focus,
        show,
        close,
        navigate,
        choose: (who, where) => navigate(page, who, where),
      }}
    >
      <a className="skip-link" href="#meter">
        {strings.t('Skip to RNG Meter', '跳至保底进度')}
      </a>
      <div className={'app page-' + routes.indexOf(page)}>
        <Header />
        <main>
          <Arena />
          <Panels />
        </main>
        <Footer />
      </div>
      {popups.map((p, i) => (
        <Overlays key={i} popup={p} />
      ))}
    </Context.Provider>
  )
}
// A relative favicon would be resolved again after history.pushState on a subpage.
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
if (icon) icon.href = art('die')
createRoot(document.getElementById('root')!).render(<App />)
