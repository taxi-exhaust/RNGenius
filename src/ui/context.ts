import { createContext, useContext } from 'react'
import type { Route } from '../domain/data'
import type { RunConfig, Settings } from '../domain/settings'
import type { Preferences, Profile } from '../domain/profiles'
import type { Feeds } from '../market/useMarket'
import type { language } from './language'
import type { DisplayResult } from './useCalculator'

export type Popup =
  | 'strategy'
  | 'strategy-help'
  | 'costs'
  | 'modifiers'
  | 'market'
  | 'profit'
  | 'encounters'
  | 'method'
  | 'why'
  | 'guide'
  | 'shaft'
  | { id: string }
export type MarketScope = 'all' | 'targets' | 'other' | 'unpriced'
export type UI = ReturnType<typeof language> &
  RunConfig & {
    data: DisplayResult | undefined
    calculating: boolean
    feeds: Feeds
    change: (s: Partial<Profile>) => void
    global: (g: Partial<Preferences>) => void
    home: boolean
    navigate: (page: Route | 'home') => void
    choose: (boss: number, floor: string) => void
    show: (popup: Popup) => void
    viewMarket: (scope?: MarketScope) => void
    close: () => void
    reset: () => void
    presetBackup?: Partial<Settings>
    rememberPreset: (value?: Partial<Settings>) => void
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
