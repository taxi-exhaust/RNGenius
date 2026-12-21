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
  const { t, navigate } = useUI()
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
        aria-label={t('Back to activity selection', '返回玩法选择')}
        aria-describedby={description}
        aria-expanded={open}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) setOpen(true)
        }}
        onClick={() => navigate('home')}
      >
        <IconHelpCircle size={21} aria-hidden="true" />
      </button>
      <div role="tooltip" id={description} className="about-tip" hidden={!open}>
        <span>
          {t(
            'Choose another Hypixel SkyBlock activity to compare RNG Meter targets. Your progress is saved.',
            '返回玩法选择，比较其他 Hypixel SkyBlock 玩法的 RNG Meter 目标。当前进度已保存。',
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
      <div className="lang-options frame" hidden={!open} inert={!open}>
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
function Introduction() {
  const { t } = useUI()
  return (
    <div className="start-intro">
      <p>
        {t('Find the best RNG Meter target in ', '在 ')}
        <strong>Hypixel SkyBlock</strong>
        {t('.', ' 中找出最优的 RNG Meter 目标。')}
        <br />
        {t(
          'See when to switch based on prices, XP and perks.',
          '根据行情、XP 和加成，计算收益最高的切换时机。',
        )}
      </p>
      <h2 id="activity-prompt">{t('Choose an activity', '选择玩法')}</h2>
    </div>
  )
}

export function Header({ appearance }: { appearance: Appearance }) {
  const { route, t, page, home, navigate, show } = useUI()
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
                href={root}
                title={t('Back to activity selection', '返回玩法选择')}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault()
                    navigate('home')
                  }
                }}
              >
                {logo}
              </a>
              <About />
            </>
          )}
        </div>
        {home && <Introduction />}
        <nav
          className="tabs"
          aria-label={t('Activities', '玩法')}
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
              href={href(r)}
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
              aria-label={t('Settings', '设置')}
              aria-haspopup="dialog"
              onClick={() => show('modifiers')}
            >
              <IconAdjustmentsHorizontal />
              <span>{t('Settings', '设置')}</span>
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
  const { t, show, home } = useUI()
  return (
    <footer className="site-footer">
      {!home && (
        <span>
          {t(
            'Independent SkyBlock calculator. Unaffiliated with Hypixel or Mojang.',
            '非官方 SkyBlock 计算器，与 Hypixel 或 Mojang 无关联。',
          )}
        </span>
      )}
      <div>
        {!home && (
          <button type="button" onClick={() => show('method')}>
            <IconInfoCircle />
            {t('How it works', '计算方式')}
          </button>
        )}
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
