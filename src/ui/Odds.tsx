import type { DropSource } from '../domain/drops'
import type { Ranked } from '../domain/strategy'
import { useResults } from './context'
import { chance } from './language'
import { Stat } from './components'

export function useOdds() {
  const { page, t, data } = useResults()
  const dropLabel = t.odds.dropChance
  const hitLabel = t.odds.meterHit
  const unknown = t.common.unknown
  const costOnly = t.odds.costOnly
  const natural =
    page === 'catacombs'
      ? t.odds.chestDrop
      : page === 'frozen-corpses'
        ? t.odds.corpseDrop
        : page === 'crystal-nucleus'
          ? t.odds.nucleusDrop
          : page === 'slayer'
            ? t.odds.slayerDrop
            : t.odds.pairDrop
  const hit =
    page === 'catacombs'
      ? t.odds.chestHit
      : page === 'frozen-corpses'
        ? t.odds.corpseHit
        : page === 'experimentation'
          ? t.odds.pairHit
          : t.odds.meterHitHint
  function format(drop: Pick<DropSource, 'chance' | 'approximate'>, detailed = false) {
    return drop.chance === undefined ? unknown : (drop.approximate ? '≈' : '') + chance(drop.chance, detailed)
  }
  function meterHit(target: Ranked, detailed = false) {
    const drop = data.drops[target.id]
    if (target.ready) return chance(target.chance, detailed)
    if (drop && drop.chance === undefined) return unknown
    return (target.approximate || drop?.approximate ? '≈' : '') + chance(target.chance, detailed)
  }
  const sourceName = (name: string) => (page === 'catacombs' ? name + ' Chest' : name)
  function tooltip(id: string) {
    const drop = data.drops[id]
    if (!drop) return costOnly
    if (page !== 'catacombs' && page !== 'frozen-corpses') return natural
    return drop.sources.map((v) => sourceName(v.name) + ' · ' + format(v, true)).join('\n')
  }
  return { dropLabel, hitLabel, unknown, costOnly, natural, hit, format, sourceName, tooltip, meterHit }
}

export function DropDetails({ id }: { id: string }) {
  const { page, t, data } = useResults()
  const { dropLabel, natural, format, sourceName } = useOdds()
  const drop = data.drops[id]
  if (!drop) return <p className="note">{t.odds.costOnlyHint}</p>
  const multiple = page === 'catacombs' || page === 'frozen-corpses'
  const selected = drop.sources.some((source) => source.selected !== undefined)
  return (
    <section className="drop-detail">
      <Stat label={dropLabel} important>
        {format(drop, true)}
      </Stat>
      <p className="note">{natural}</p>
      {multiple && (
        <div className={'drop-sources' + (selected ? ' compared' : '')}>
          <div className="drop-columns">
            <span>{page === 'catacombs' ? t.odds.firstRoll : t.odds.ifOpened}</span>
            <span>{t.odds.noTarget}</span>
            {selected && <span>{t.odds.ifSelected}</span>}
          </div>
          {drop.sources.map((v) => (
            <div key={v.name}>
              <span>{sourceName(v.name)}</span>
              <span>{format(v, true)}</span>
              {selected && <span>{v.selected === undefined ? format(v, true) : chance(v.selected, true)}</span>}
            </div>
          ))}
        </div>
      )}
      {drop.sources.some((v) => v.chance === undefined) && (
        <p className="note warning">{page === 'frozen-corpses' ? t.odds.vanguardWeight : t.odds.unknownRate}</p>
      )}
    </section>
  )
}
