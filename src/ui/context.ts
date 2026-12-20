import { createContext, useContext } from 'react'
import type { Route } from '../domain/data'
import type { RunConfig, Global, Settings } from '../domain/settings'
import type { Feeds } from '../market/useMarket'
import type { language } from './language'
import type { DisplayResult } from './useCalculator'

export type Popup = 'modifiers' | 'market' | 'odds' | 'profit' | 'method' | 'guide' | 'shaft' | { id: string }
export type UI = ReturnType<typeof language> &
  RunConfig & {
    data: DisplayResult | undefined
    calculating: boolean
    feeds: Feeds
    change: (s: Partial<Settings>) => void
    global: (g: Partial<Global>) => void
    navigate: (page: Route) => void
    choose: (boss: number, floor: string) => void
    show: (popup: Popup) => void
    close: () => void
    reset: () => void
    focus: number
  }
export const Context = createContext<UI | null>(null)
export function useUI() {
  return useContext(Context)!
}
export function useResults() {
  const ui = useUI()
  return { ...ui, data: ui.data! }
}
