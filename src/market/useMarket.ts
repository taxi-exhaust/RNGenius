import { useCallback, useEffect, useRef, useState } from 'react'
import seed from '../data/snapshot.json'
import { fetchAuctions, fetchBazaar, fetchMayor, type GetJSON, type Market } from './api'

export const snapshot = seed as unknown as Market
export type Feed = keyof Market
type State = 'snapshot' | 'updating' | 'current' | 'cached' | 'failed'
const feeds: Feed[] = ['bazaar', 'auctions', 'mayor']
const key = (feed: Feed) => 'rngenius.quotes.v2.' + feed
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
      const valid = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0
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

export function useMarket(autoAuction: boolean) {
  const [market, setMarket] = useState<Market>(() => ({
    bazaar: cached('bazaar') ?? snapshot.bazaar,
    auctions: cached('auctions') ?? snapshot.auctions,
    mayor: cached('mayor') ?? snapshot.mayor,
  }))
  const [status, setStatus] = useState<Record<Feed, State>>(
    () =>
      Object.fromEntries(feeds.map((f) => [f, market[f] === snapshot[f] ? 'snapshot' : 'cached'])) as Record<
        Feed,
        State
      >,
  )
  const [progress, setProgress] = useState<[number, number]>([0, 0])
  const auctionOnEntry = useRef(autoAuction)
  const running = useRef(new Map<Feed, AbortController>())
  const newest = useRef(market)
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
  // One request per feed on app entry, shared by every route. Changes to
  // visibility, the network, settings and the clock never fetch more quotes.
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
    if (!autoAuction) running.current.get('auctions')?.abort()
  }, [autoAuction])
  const refreshAll = () => {
    for (const f of feeds) if (f !== 'auctions' || autoAuction) void refresh(f, true)
  }
  return { market, status, progress, refreshAll, refresh }
}
export type Feeds = ReturnType<typeof useMarket>
