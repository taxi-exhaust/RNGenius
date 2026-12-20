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
  IconCloudOff,
  IconArrowDownLeft,
  IconArrowUpRight,
} from '@tabler/icons-react'
import { routes, github, wiki } from '../domain/data'
import { useUI } from './context'
import { href, root } from './paths'
import { routeNames } from './language'
import { type Mode } from '../domain/settings'
import { Sprite, Segments } from './components'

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
        aria-label={t('Language', '语言')}
        onClick={() => setOpen(!open)}
      >
        <IconWorld />
        <span>{t('EN', '中文')}</span>
        <IconChevronDown className="chev" size={16} stroke={3} />
      </button>
      {open && (
        <div className="lang-options frame">
          {(['en', 'zh'] as const).map((lang) => (
            <button
              type="button"
              key={lang}
              lang={lang}
              onClick={() => {
                global({ lang })
                setOpen(false)
              }}
            >
              {lang === 'en' ? 'English' : '简体中文'}
              {g.lang === lang && <IconCheck size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
function MarketStatus() {
  const {
    feeds: { status, market, progress, refreshAll },
    t,
    viewMarket,
  } = useUI()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  const fresh = (s: string) => s === 'current' || s === 'cached'
  const syncing = Object.values(status).includes('updating')
  const live =
    fresh(status.bazaar) &&
    fresh(status.auctions) &&
    now - market.bazaar.ts < 180000 &&
    now - market.auctions.ts < 1200000
  const label = live
    ? t('Live Market', '实时行情')
    : syncing
      ? t('Updating', '更新中')
      : t('Saved Prices', '已保存行情')
  const stamp = new Date(market.bazaar.ts).toLocaleTimeString('en-GB', {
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
        aria-label={t('Market prices', '市场行情') + ' · ' + label}
        onClick={() => viewMarket()}
        aria-controls="market"
        title={t('Jump to target ranking and prices', '跳转到目标排行与市场行情')}
      >
        {live || syncing ? <IconChartBarPopular stroke={2.5} /> : <IconCloudOff />}
        <span>{label}</span>
        <span className="ticker">{value}</span>
        <span className="short-status">
          {live
            ? t('Live', '实时')
            : syncing
              ? total && status.auctions === 'updating'
                ? value
                : t('Sync', '更新')
              : t('Saved', '缓存')}
        </span>
      </button>
      <button
        className="toolbar-btn refresh"
        type="button"
        aria-label={t('Refresh prices', '刷新价格')}
        title={t('Refresh prices', '刷新价格')}
        disabled={syncing}
        onClick={refreshAll}
      >
        <IconRefresh className={syncing ? 'spin' : ''} />
        <span>{t('Refresh', '刷新')}</span>
      </button>
    </>
  )
}
function TradeModes() {
  const { t, g, global } = useUI()
  const options: [Mode, string][] = [
    ['instant', t('Instant', '即时')],
    ['orders', t('Order', '挂单')],
  ]
  return (
    <div className="trade-modes">
      <div className="trade-side">
        <span>
          <IconArrowDownLeft />
          {t('Buy', '买入')}
        </span>
        <Segments
          label={t('Buy mode', '买入模式')}
          value={g.buyMode}
          options={options}
          onChange={(buyMode) => global({ buyMode })}
        />
      </div>
      <div className="trade-side">
        <span>
          <IconArrowUpRight />
          {t('Sell', '卖出')}
        </span>
        <Segments
          label={t('Sell mode', '卖出模式')}
          value={g.sellMode}
          options={options}
          onChange={(sellMode) => global({ sellMode })}
        />
      </div>
    </div>
  )
}
export function Header() {
  const { route, t, page, navigate } = useUI()
  return (
    <header className="site-header">
      <div className="toolbar">
        <a
          className="brand"
          href={root}
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
              e.preventDefault()
              navigate(routes[0])
              window.scrollTo(0, 0)
            }
          }}
        >
          <img src={root + 'art/die.svg'} alt="" width="44" height="44" />
          RNGenius
        </a>
        <TradeModes />
        <div className="toolbar-group">
          <MarketStatus />
          <LanguageMenu />
        </div>
      </div>
      <nav className="tabs" aria-label={t('Activities', '玩法')}>
        {routes.map((r) => (
          <a
            href={href(r)}
            key={r}
            aria-label={route(r)}
            title={route(r)}
            className="tab frame"
            aria-current={page === r ? 'page' : undefined}
            onClick={(e) => {
              if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                e.preventDefault()
                if (r === page) window.scrollTo(0, 0)
                else navigate(r)
              }
            }}
          >
            <Sprite id={routeNames[r].icon} size="2.03em" />
            <span className="tab-label">{route(r)}</span>
            <span className="tab-short">{routeNames[r].short}</span>
          </a>
        ))}
      </nav>
    </header>
  )
}
export function Footer() {
  const { t, show } = useUI()
  return (
    <footer className="site-footer">
      <span>
        {t(
          'Independent SkyBlock calculator. Unaffiliated with Hypixel or Mojang.',
          '非官方 SkyBlock 计算器，与 Hypixel 或 Mojang 无关联。',
        )}
      </span>
      <div>
        <button type="button" onClick={() => show('method')}>
          <IconInfoCircle />
          {t('How it works', '计算方式')}
        </button>
        <a href={wiki + 'RNG_Meters'} target="_blank" rel="noreferrer">
          <IconBook />
          Wiki
        </a>
        <a href={root + 'art/sources.txt'} target="_blank" rel="noreferrer">
          {t('Credits', '素材来源')}
        </a>
        <a href={github} target="_blank" rel="noreferrer">
          <IconBrandGithub />
          GitHub
        </a>
      </div>
    </footer>
  )
}
