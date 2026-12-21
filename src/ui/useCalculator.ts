import { strategyKey } from '../domain/profiles'
import { useEffect, useRef, useState, useMemo } from 'react'
import { profileKey, type RunConfig } from '../domain/settings'
import type { Summary } from '../domain/engine'
import type { Market } from '../market/api'
import { pricing, type Pricing } from '../market/pricing'

export type DisplayResult = Summary & { prices: Pricing }
type Reply = { id: number; data: Summary }
type State = { config: RunConfig; market: Market; data: Summary }
const key = (c: RunConfig) => strategyKey(c.page, profileKey(c.page, c.boss, c.floor), c.s)
export function useCalculator(config: RunConfig, market: Market, enabled: boolean, includeShaft: boolean) {
  const worker = useRef<Worker | null>(null)
  const generation = useRef(0)
  const [result, set] = useState<State>()
  useEffect(() => {
    try {
      worker.current = new Worker(new URL('../domain/worker.ts', import.meta.url), { type: 'module' })
    } catch {
      /* local fallback */
    }
    return () => {
      worker.current?.terminate()
      worker.current = null
    }
  }, [])
  useEffect(() => {
    const id = ++generation.current
    if (!enabled) return
    const complete = (data: Summary) => {
      if (generation.current === id) set({ config, market, data })
    }
    const fallback = async () => {
      worker.current?.terminate()
      worker.current = null
      const { run } = await import('../domain/engine')
      if (generation.current === id) complete(run({ config, market, includeGuide: true, includeShaft }))
    }
    const w = worker.current
    if (!w) {
      void fallback()
      return
    }
    w.onmessage = (msg: MessageEvent<Reply>) => {
      if (msg.data.id === id) complete(msg.data.data)
    }
    w.onerror = (event) => {
      event.preventDefault()
      void fallback()
    }
    w.postMessage({ config, market, id, includeGuide: true, includeShaft })
  }, [config, market, enabled, includeShaft])
  const data = useMemo(
    () =>
      result
        ? { ...result.data, prices: pricing(result.market, result.config.g, result.config.s.pricePerMote) }
        : undefined,
    [result],
  )
  return {
    data: result && key(config) === key(result.config) ? data : undefined,
    calculating:
      result?.config !== config ||
      result?.market !== market ||
      !data?.guide ||
      !!(includeShaft && !data?.shaft),
  }
}
