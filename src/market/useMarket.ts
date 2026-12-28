import { useCallback, useEffect, useRef, useState } from 'react'
import seed from '../data/snapshot.json'
import {
  fetchAuctions,
  fetchBazaar,
  fetchMayor,
  fetchRecent,
  type GetJSON,
  type Market,
  type Recent,
} from './api'

export const snapshot = seed as unknown as Market
const feeds = ['bazaar', 'auctions', 'mayor'] as const
export type Feed = (typeof feeds)[number]
type State = 'snapshot' | 'updating' | 'current' | 'cached' | 'failed'
type RecentState = Exclude<State, 'snapshot'> | 'idle'
const key = (feed: keyof Market) => 'rngenius.quotes.v2.' + feed
const valid = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0

// Use the time of our successful download, not the age of an individual item's sales.
function fresh(data?: Recent) {
  const now = Date.now()
  return data && valid(data.ts) && data.ts <= now && now - data.ts < 3_600_000
}
function cachedRecent(): Recent | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key('recent')) ?? 'null')
    if (!fresh(data) || !data.prices || typeof data.prices !== 'object' || Array.isArray(data.prices)) return
    const prices = Object.values(data.prices)
    if (prices.length && prices.every(valid)) return data
  } catch {
    /* Storage is optional. */
  }
}

function cached<T extends Feed>(feed: T): Market[T] | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key(feed)) ?? 'null')
    if (!Number.isFinite(data?.ts) || data.ts < snapshot[feed].ts || data.ts > Date.now() + 60_000) return
    if (feed === 'mayor') {
      if (
        typeof data.name !== 'string' ||
        !Array.isArray(data.perks) ||
        data.perks.some((v: unknown) => typeof v !== 'string')
      )
        return
    } else {
      const obj = feed === 'bazaar' ? data.books : data.bins
      if (!obj || typeof obj !== 'object' || !Object.keys(obj).length) return
      if (feed === 'bazaar') {
        const side = (list: unknown) =>
          Array.isArray(list) && list.every((r) => Array.isArray(r) && valid(r[0]) && valid(r[1]))
        for (const v of Object.values(data.books as Market['bazaar']['books']))
          if (!side(v.asks) || !side(v.bids)) return
      } else {
        for (const b of Object.values(data.bins as Market['auctions']['bins']))
          if (!valid(b.price) || !valid(b.listings)) return
      }
    }
    return data
  } catch {
    /* Storage may be disabled or older than the current schema. */
  }
}

function reader(signal: AbortSignal): GetJSON {
  return async (url) => {
    const timeout = new AbortController()
    const cancel = () => timeout.abort()
    if (signal.aborted) throw Error('Cancelled')
    signal.addEventListener('abort', cancel, { once: true })
    const t = setTimeout(cancel, 25_000)
    try {
      const response = await fetch(url, {
        signal: timeout.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      })
      if (!response.ok) throw Error(String(response.status))
      return await response.json()
    } finally {
      clearTimeout(t)
      signal.removeEventListener('abort', cancel)
    }
  }
}

export function useMarket(autoAuction: boolean, useRecent: boolean) {
  const [market, setMarket] = useState<Market>(() => ({
    bazaar: cached('bazaar') ?? snapshot.bazaar,
    auctions: cached('auctions') ?? snapshot.auctions,
    mayor: cached('mayor') ?? snapshot.mayor,
    recent: cachedRecent(),
  }))
  const [recentStatus, setRecentStatus] = useState<RecentState>(market.recent ? 'cached' : 'idle')
  const [status, setStatus] = useState<Record<Feed, State>>(
    () =>
      Object.fromEntries(feeds.map((f) => [f, market[f] === snapshot[f] ? 'snapshot' : 'cached'])) as Record<
        Feed,
        State
      >,
  )
  const [progress, setProgress] = useState<[number, number]>([0, 0])
  const auctionOnEntry = useRef(autoAuction)
  const running = useRef(new Map<keyof Market, AbortController>())
  const newest = useRef(market)
  const refreshRecent = useCallback(async () => {
    if (fresh(newest.current.recent) || running.current.has('recent')) return
    const controller = new AbortController()
    const { signal } = controller
    running.current.set('recent', controller)
    const apply = (recent: Recent | undefined, how: RecentState) => {
      if (signal.aborted) return
      if (newest.current.recent !== recent) {
        newest.current = { ...newest.current, recent }
        setMarket(newest.current)
      }
      setRecentStatus(how)
    }
    const read = async () => {
      // Another tab may have populated the cache while we waited, even on a manual refresh.
      const saved = cachedRecent()
      if (saved) return apply(saved, 'cached')
      if (!navigator.onLine) return apply(undefined, 'idle')
      setRecentStatus('updating')
      const data = await fetchRecent(reader(signal))
      if (signal.aborted) return
      apply(data, 'current')
      try {
        localStorage.setItem(key('recent'), JSON.stringify(data))
      } catch {
        /* In-memory data still works. */
      }
    }
    try {
      if (navigator.locks) await navigator.locks.request(key('recent'), { signal }, read)
      else await read()
    } catch {
      apply(undefined, 'failed')
    } finally {
      if (running.current.get('recent') === controller) running.current.delete('recent')
    }
  }, [])
  const refresh = useCallback(async (feed: Feed, manual = false) => {
    if (running.current.has(feed)) return
    const controller = new AbortController()
    running.current.set(feed, controller)
    const get = reader(controller.signal)
    const apply = (data: Market[Feed], how: State) => {
      if (controller.signal.aborted || data.ts < newest.current[feed].ts) return
      newest.current = { ...newest.current, [feed]: data }
      setMarket(newest.current)
      setStatus((s) => ({ ...s, [feed]: how }))
    }
    const read = async () => {
      if (controller.signal.aborted) return
      setStatus((s) => ({ ...s, [feed]: 'updating' }))
      if (feed === 'auctions') setProgress([0, 0])
      const data = await (feed === 'bazaar'
        ? fetchBazaar(get)
        : feed === 'auctions'
          ? fetchAuctions(get, (n, total) => {
              // Avoid repainting the full item table for every downloaded page.
              if (!controller.signal.aborted && (n <= 1 || n === total || n % 5 === 0)) setProgress([n, total])
            })
          : fetchMayor(get))
      if (controller.signal.aborted) return
      const latest = cached(feed) ?? newest.current[feed]
      if (data.ts < latest.ts || data.ts < newest.current[feed].ts) throw Error('Stale response')
      if (feed === 'mayor' && 'perks' in data && !data.rotation) data.rotation = newest.current.mayor.rotation
      apply(data, 'current')
      try {
        localStorage.setItem(key(feed), JSON.stringify(data))
      } catch {
        /* In-memory data still works. */
      }
    }
    try {
      // Serialize simultaneous entry scans. A saved quote is a fallback, not a reason to poll.
      if (navigator.locks && !manual) {
        await navigator.locks.request(key(feed), { signal: controller.signal }, read)
      } else await read()
    } catch {
      if (running.current.get(feed) !== controller) return
      const cancelled = controller.signal.aborted
      controller.abort()
      setStatus((s) => ({
        ...s,
        [feed]: cancelled ? (newest.current[feed] === snapshot[feed] ? 'snapshot' : 'cached') : 'failed',
      }))
    } finally {
      if (running.current.get(feed) === controller) running.current.delete(feed)
    }
  }, [])
  // Live feeds refresh once on entry, independently of the selected price mode.
  useEffect(() => {
    const scans = running.current
    if (navigator.onLine) {
      for (const feed of feeds) if (feed !== 'auctions' || auctionOnEntry.current) void refresh(feed)
    }
    return () => {
      for (const controller of scans.values()) controller.abort()
      scans.clear()
    }
  }, [refresh])
  useEffect(() => {
    if (useRecent) void refreshRecent()
  }, [useRecent, refreshRecent])
  useEffect(() => {
    if (!autoAuction) running.current.get('auctions')?.abort()
  }, [autoAuction])
  const refreshAll = () => {
    if (useRecent) void refreshRecent()
    for (const f of feeds) if (f !== 'auctions' || autoAuction) void refresh(f, true)
  }
  return { market, status, recentStatus, progress, refreshAll, refresh }
}
export type Feeds = ReturnType<typeof useMarket>
