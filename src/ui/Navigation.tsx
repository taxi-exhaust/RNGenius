import { useEffect, useId, useRef, useState } from 'react'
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
import { routes, github, wiki } from '../domain/data'
import { useUI } from './context'
import { href, root } from './paths'
import { routeNames } from './language'
import { Sprite } from './components'
import { AppearanceMenu, type Appearance } from './Appearance'

function About() {
  const { t } = useUI()
  const description = useId()
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const hide = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', hide)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', hide)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div
      className="about"
      ref={root}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setOpen(true)
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setOpen(false)
      }}
      onBlur={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={t('About RNGenius', '关于 RNGenius')}
        aria-describedby={description}
        aria-expanded={open}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) setOpen(true)
        }}
        onClick={(e) => {
          if (e.currentTarget.matches(':hover') && matchMedia('(hover: hover)').matches) setOpen(true)
          else setOpen((v) => !v)
        }}
      >
        <IconHelpCircle size={21} aria-hidden="true" />
      </button>
      <div role="tooltip" id={description} className="about-tip" hidden={!open}>
        <span>
          {t(
            'Compare RNG Meter targets in Hypixel SkyBlock. See when to switch for the highest expected profit at current prices and bonuses.',
            '根据 Hypixel SkyBlock 行情和你的加成，计算各阶段预期收益最高的 RNG Meter 目标和切换时机。',
          )}
        </span>
      </div>
    </div>
  )
}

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
  const syncing = Object.values(status).includes('updating')
  const live = status.bazaar === 'current' && status.auctions !== 'failed'
  const label = syncing ? t('Updating', '更新中') : live ? t('Prices', '行情') : t('Saved prices', '已存行情')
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
        title={t('Prices as of this time · go to ranking', '行情时间 · 点击查看排行')}
      >
        {live || syncing ? <IconChartBarPopular stroke={2.5} /> : <IconCloudOff />}
        <span>{label}</span>
        <span className="ticker">{value}</span>
        <span className="short-status">
          {live && !syncing
            ? stamp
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
export function Header({ appearance }: { appearance: Appearance }) {
  const { route, t, page, navigate, show } = useUI()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(scrollY > 8)
    update()
    window.addEventListener('scroll', update)
    return () => window.removeEventListener('scroll', update)
  }, [])
  return (
    <header className="site-header" data-scrolled={scrolled}>
      <div className="toolbar">
        <div className="identity">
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
            <img src={root + 'art/die.svg'} alt="" width="32" height="32" />
            RNGenius
          </a>
          <About />
        </div>
        <nav className="tabs" aria-label={t('Activities', '玩法')}>
          <span
            className="tab-indicator"
            aria-hidden="true"
            style={{ transform: 'translateX(' + routes.indexOf(page) * 100 + '%)' }}
          />
          {routes.map((r, i) => (
            <a
              href={href(r)}
              key={r}
              aria-label={route(r)}
              title={route(r)}
              className={'tab theme-' + i}
              aria-current={page === r ? 'page' : undefined}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                  e.preventDefault()
                  if (r === page) window.scrollTo(0, 0)
                  else navigate(r)
                }
              }}
            >
              <Sprite id={routeNames[r].icon} size={32} />
              <span className="tab-label">{route(r)}</span>
              <span className="tab-short">{routeNames[r].short}</span>
            </a>
          ))}
        </nav>
        <div className="mobile-settings">
          <button
            type="button"
            className="soft-btn open-settings"
            aria-label={t('Settings', '设置')}
            aria-haspopup="dialog"
            onClick={() => show('modifiers')}
          >
            <IconAdjustmentsHorizontal />
            <span>{t('Settings', '设置')}</span>
          </button>
        </div>
        <div className="toolbar-group">
          <MarketStatus />
          <LanguageMenu />
          <AppearanceMenu {...appearance} />
        </div>
      </div>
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
