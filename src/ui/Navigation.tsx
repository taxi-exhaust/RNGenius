import { useEffect, useRef, useState } from 'react'
import {
  IconChartBarPopular,
  IconChevronDown,
  IconWorld,
  IconRefresh,
  IconCheck,
  IconBrandGithub,
  IconBook,
  IconInfoCircle,
  IconHelpCircle,
  IconCloudOff,
  IconAdjustmentsHorizontal,
} from '@tabler/icons-react'
import { languages, locales } from '../i18n'
import { routes, github, wiki } from '../domain/data'
import { useUI } from './context'
import { docHref, href, root } from './paths'
import { routeNames } from './language'
import { Sprite } from './components'
import { AppearanceMenu, type Appearance } from './Appearance'

function LanguageMenu() {
  const { g, t, global } = useUI()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const hide = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', hide)
    return () => window.removeEventListener('pointerdown', hide)
  }, [open])
  return (
    <div
      ref={ref}
      className="language-menu"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        className="toolbar-btn"
        type="button"
        aria-expanded={open}
        aria-label={t.navigation.language}
        onClick={() => setOpen(!open)}
      >
        <IconWorld />
        <span>{locales[g.lang].short}</span>
        <IconChevronDown className="chev" size={16} stroke={3} />
      </button>
      <div className="lang-options frame" hidden={!open} inert={!open}>
        {languages.map((lang) => (
          <button
            type="button"
            key={lang}
            lang={locales[lang].tag}
            onClick={() => {
              global({ lang })
              setOpen(false)
            }}
          >
            {locales[lang].name}
            {g.lang === lang && <IconCheck size={18} />}
          </button>
        ))}
      </div>
    </div>
  )
}
function MarketStatus() {
  const {
    feeds: { status, market, progress, refreshAll, recentStatus },
    g,
    t,
    viewMarket,
    timeLocale,
  } = useUI()
  const recent = g.priceMode === 'recent' ? market.recent : undefined
  const syncing =
    Object.values(status).includes('updating') || (g.priceMode === 'recent' && recentStatus === 'updating')
  const current = !!recent || (status.bazaar === 'current' && status.auctions !== 'failed')
  const label = syncing
    ? t.common.updating
    : recent
      ? t.strategy.recent
      : current
        ? t.navigation.prices
        : t.navigation.savedPrices
  const stamp = new Date(recent?.ts ?? market.bazaar.ts).toLocaleTimeString(timeLocale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const [n, total] = progress
  const value = syncing && status.auctions === 'updating' && total ? n + '/' + total : stamp
  return (
    <>
      <button
        className="toolbar-btn market-link"
        type="button"
        aria-label={t.navigation.marketPrices + ' · ' + label}
        onClick={() => viewMarket()}
        aria-controls="market"
        title={recent ? t.navigation.recentTime : t.navigation.priceTime}
      >
        {current || syncing ? <IconChartBarPopular stroke={2.5} /> : <IconCloudOff />}
        <span>{label}</span>
        <span className="ticker">{value}</span>
        <span className="short-status">
          {current && !syncing
            ? stamp
            : syncing
              ? total && status.auctions === 'updating'
                ? value
                : t.navigation.sync
              : t.navigation.saved}
        </span>
      </button>
      <button
        className="toolbar-btn refresh"
        type="button"
        aria-label={t.navigation.refreshPrices}
        title={t.navigation.refreshPrices}
        disabled={syncing}
        onClick={refreshAll}
      >
        <IconRefresh className={syncing ? 'spin' : ''} />
        <span>{t.navigation.refresh}</span>
      </button>
    </>
  )
}
function Introduction() {
  const { t } = useUI()
  return (
    <div className="start-intro">
      <p>
        <strong>Hypixel SkyBlock RNG Meter {t.navigation.calculator}</strong>
        <br />
        {t.navigation.introduction}
      </p>
      <h2 id="activity-prompt">{t.navigation.chooseActivity}</h2>
    </div>
  )
}

export function Header({ appearance }: { appearance: Appearance }) {
  const { route, t, page, home, navigate, show, g } = useUI()
  const logo = (
    <>
      <img src={root + 'art/die.svg'} alt="" width="32" height="32" />
      <span>RNGenius</span>
    </>
  )
  return (
    <header className="site-header">
      <div className="toolbar">
        <div className="identity">
          {home ? (
            <h1 className="brand">{logo}</h1>
          ) : (
            <>
              <a
                className="brand"
                href={href('home', g.lang)}
                title={t.navigation.backToActivities}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault()
                    navigate('home')
                  }
                }}
              >
                {logo}
              </a>
              <button
                type="button"
                className="back-to-picker"
                aria-label={t.navigation.backToActivities}
                onClick={() => navigate('home')}
              >
                <IconHelpCircle size={21} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
        {home && <Introduction />}
        <nav
          className="tabs"
          aria-label={t.navigation.activities}
          aria-labelledby={home ? 'activity-prompt' : undefined}
        >
          {!home && (
            <span
              className="tab-indicator"
              aria-hidden="true"
              style={{ transform: 'translateX(' + routes.indexOf(page) * 100 + '%)' }}
            />
          )}
          {routes.map((r, i) => (
            <a
              href={href(r, g.lang)}
              key={r}
              aria-label={route(r)}
              className={'tab theme-' + i}
              aria-current={!home && page === r ? 'page' : undefined}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault()
                  if (!home && r === page) window.scrollTo(0, 0)
                  else navigate(r)
                }
              }}
            >
              <Sprite id={routeNames[r].icon} size={home ? 64 : 32} />
              <span className="tab-label">{route(r)}</span>
              <span className="tab-short">{routeNames[r].short}</span>
            </a>
          ))}
        </nav>
        {!home && (
          <div className="mobile-settings">
            <button
              type="button"
              className="soft-btn open-settings"
              aria-label={t.common.settings}
              aria-haspopup="dialog"
              onClick={() => show('modifiers')}
            >
              <IconAdjustmentsHorizontal />
              <span>{t.common.settings}</span>
            </button>
          </div>
        )}
        <div className="toolbar-group">
          {!home && <MarketStatus />}
          <LanguageMenu />
          <AppearanceMenu {...appearance} />
        </div>
      </div>
    </header>
  )
}
export function Footer() {
  const { t, show, home, g } = useUI()
  return (
    <footer className="site-footer">
      {!home && <span>{t.navigation.disclaimer}</span>}
      <div>
        {!home && (
          <button type="button" onClick={() => show('method')}>
            <IconInfoCircle />
            {t.common.howItWorks}
          </button>
        )}
        <a href={wiki + 'RNG_Meters'} target="_blank" rel="noreferrer">
          <IconBook />
          Wiki
        </a>
        {!home && g.priceMode === 'recent' && (
          <a href="https://sky.coflnet.com/data" target="_blank" rel="noreferrer">
            {t.navigation.recentSource}
          </a>
        )}
        <a href={docHref('credits', g.lang)} target="_blank" rel="noreferrer">
          {t.navigation.credits}
        </a>
        <a href={github} target="_blank" rel="noreferrer">
          <IconBrandGithub />
          GitHub
        </a>
      </div>
    </footer>
  )
}
