import { IconArrowDownLeft, IconArrowUpRight, IconTag } from '@tabler/icons-react'
import type { Mode } from '../domain/settings'
import { useUI } from './context'
import { Sprite, Segments } from './components'

export function PriceSettings() {
  const { t, g, global } = useUI()
  const options: [Mode, string][] = [
    ['instant', t.common.instant],
    ['orders', t.common.order],
  ]
  return (
    <section className="price-settings panel frame" aria-label={t.prices.title}>
      <header className="panel-header">
        <h2>
          <Sprite id="COINS" size={32} />
          {t.prices.title}
        </h2>
      </header>
      <div className="trade-modes">
        <div className="strategy-row">
          <span>
            <IconTag aria-hidden="true" size={16} stroke={2.5} />
            {t.prices.itemPrices}
          </span>
          <Segments
            label={t.prices.itemPrices}
            value={g.priceMode}
            options={[
              ['recent', t.prices.recent],
              ['live', t.prices.live],
            ]}
            onChange={(priceMode) => global({ priceMode })}
          />
        </div>
        {(['buyMode', 'sellMode'] as const).map((key) => {
          const buy = key === 'buyMode'
          const Arrow = buy ? IconArrowDownLeft : IconArrowUpRight
          return (
            <div className="strategy-row trade-side" key={key}>
              <span>
                <Arrow aria-hidden="true" size={16} stroke={2.5} />
                {buy ? t.common.buy : t.common.sell}
              </span>
              <Segments
                label={buy ? t.prices.buyMode : t.prices.sellMode}
                value={g[key]}
                options={options}
                onChange={(mode) => global({ [key]: mode })}
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}
