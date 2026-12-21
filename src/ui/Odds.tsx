import type { DropSource } from '../domain/drops'
import type { Ranked } from '../domain/strategy'
import { useResults } from './context'
import { chance } from './language'
import { Stat } from './components'

export function useOdds() {
  const { page, s, t, data } = useResults()
  const dropLabel = t('Drop chance', '自然掉率')
  const hitLabel = t('Meter hit', '目标命中')
  const unknown = t('Unknown', '未公布')
  const costOnly = t('Cost only', '仅成本')
  const natural =
    page === 'catacombs'
      ? t(
          'Drop chance covers all available chests before targeting or rerolling.',
          '自然掉率为未选目标、未重抽时，所有可用宝箱中至少出现一次的概率。',
        )
      : page === 'frozen-corpses'
        ? t(
            'Drop chance assumes no target and opening every corpse, weighted by type.',
            '自然掉率按各类尸体出现频率加权，假设未选目标且每具都开。',
          )
        : page === 'crystal-nucleus'
          ? t(
              'Drop chance counts at least one copy per bundle with no target, including fixed rewards.',
              '未选目标时，每次结算至少获得一件的概率，包含固定奖励。',
            )
          : page === 'slayer'
            ? t(
                'Chance per kill with your current bonuses and no target.',
                '未选目标时，每次击杀至少获得一件的概率，已计入加成。',
              )
            : t(
                'Drop chance includes matching the pair with no target selected.',
                '未选目标时，每次实验获得奖励的概率，已计入配对成功率。',
              )
  const hit =
    page === 'catacombs'
      ? s.claimOnly
        ? t(
            'A meter hit requires buying the highest chest with the target inside. After a Kismet reroll only the final offer can count.',
            '买下含目标的最高级可用宝箱才算命中。使用 Kismet 重抽后，只按最终结果计算。',
          )
        : t(
            'A target appearing in the highest chest on either roll counts as a meter hit. Replacing it with Kismet cannot undo the hit or spend XP twice.',
            '最高级可用宝箱在任一次抽取中出现目标就算命中。使用 Kismet 不会撤销命中或重复扣除 XP。',
          )
      : page === 'frozen-corpses'
        ? t(
            'Meter hit includes skips and exclusions at your current XP.',
            '目标命中按当前 XP 计算，已考虑跳过和排除的尸体。',
          )
        : page === 'experimentation'
          ? t(
              'Meter hit uses each item’s own Ananke quantity and your chance of matching the pair.',
              '目标命中率按每件物品各自的最优羽毛用量计算，已计入配对成功率。',
            )
          : t(
              'Meter hit is the chance after targeting the item at your current XP.',
              '目标命中是按当前 XP 选中该物品后的获取概率。',
            )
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
  if (!drop)
    return (
      <p className="note">
        {t('This item is used for costs only at your current settings.', '当前设置下，此物品仅用于计算成本。')}
      </p>
    )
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
            <span>{page === 'catacombs' ? t('First roll', '首次开出') : t('If opened', '开启时')}</span>
            <span>{t('No target', '未选目标')}</span>
            {selected && <span>{t('If selected', '选中后')}</span>}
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
        <p className="note warning">
          {page === 'frozen-corpses'
            ? t(
                'The Vanguard weight is unpublished. The estimate uses the known pools. You can enter a weight in Modifiers.',
                'Vanguard 的权重未公布。估算仅计入已知掉落池，可在加成设置中填写权重。',
              )
            : t(
                'This rate is unpublished. Enter your own observation below.',
                '此概率暂未公布，可在下方输入自己的实测值。',
              )}
        </p>
      )}
    </section>
  )
}
