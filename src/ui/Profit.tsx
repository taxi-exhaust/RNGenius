import { AnankeBreakdown } from './Ananke'
import { ANANKE_ID } from '../domain/ananke'
import { IconChevronRight, IconChevronDown, IconSettings } from '@tabler/icons-react'
import { corpses, items } from '../domain/data'
import { forgeCost } from '../domain/pools'
import { actionEarnings, planEarnings, type Earnings as Estimate } from '../domain/earnings'
import { encounterXP, nextXP, type AverageBounds, type Decision, type Expense } from '../domain/strategy'
import { phaseText } from './Timeline'
import { useResults } from './context'
import { Money, Stat, Dialog, Sprite } from './components'
import { art } from './paths'
import { FocusSelect, KismetConditions } from './Panels'
import { amount, chance, number } from './language'
import { mergeDrops } from '../domain/drops'
import { useOdds } from './Odds'

export function ProfitEquation({ result }: { result: Estimate }) {
  const { t, g, page } = useResults()
  const long = g.objective === 'long'
  const valid = Number.isFinite(result.cash)
  const change = valid ? (long ? result.progress : result.target) : NaN
  const projected = t.common.profitWithXp
  return (
    <>
      <div className="earnings-equation">
        <div>
          <span>{long ? t.common.netNow : t.common.baseNet}</span>
          <Money n={long ? result.cash : result.base} color />
        </div>
        <span>{change < 0 ? '−' : '+'}</span>
        <div>
          <span>{long ? t.common.xpChange : t.common.targetBonus}</span>
          <Money n={Math.abs(change)} />
        </div>
        <span>≈</span>
        <div>
          <span>{long ? projected : t.common.netProfit}</span>
          <Money n={result.total} signed />
        </div>
      </div>
      {valid && (
        <p className="note">
          {long ? (
            <>
              {result.target !== 0 && (
                <>
                  {t.profit.targetPrefix}
                  <Money n={result.target} full signed />
                  {t.profit.targetSuffix}
                </>
              )}
              {t.profit.xpExplanation}
            </>
          ) : page === 'experimentation' ? (
            t.profit.experimentNet
          ) : page === 'catacombs' ? (
            t.profit.chestNet
          ) : (
            t.profit.baseNetHint
          )}
        </p>
      )}
    </>
  )
}

export function EncounterBreakdown() {
  const ui = useResults()
  const {
    t,
    data: { plan, events },
    change,
    show,
  } = ui
  const total = events.reduce((n, e) => n + e.weight, 0) || 1
  const description = phaseText(plan.phase, ui)
  const result = planEarnings(events, plan)
  const long = ui.g.objective === 'long'

  return (
    <Dialog wide title={t.profit.averageTitle}>
      <div className="profit-advice">
        <strong>{description.label}</strong>
        <p>{t.profit.encounterHint}</p>
      </div>
      <ProfitEquation result={result} />
      <Stat label={t.profit.averageXp}>+{number(encounterXP(events, plan))} XP</Stat>
      {long && (
        <>
          <Stat label={t.profit.averageCoins}>
            <Money n={result.cash} signed full />
          </Stat>
          <Stat label={t.profit.futureEarnings}>
            <Money n={result.progress} signed full />
          </Stat>
        </>
      )}
      <Stat important label={long ? t.profit.averageWithXp : t.profit.averageNet}>
        <Money n={result.total} signed full />
      </Stat>
      {plan.average && <AverageReturn average={plan.average} />}
      {plan.phase.missing !== 0 && <p className="note warning">{t.profit.missingKeys}</p>}
      {long && result.cash < 0 && <p className="note">{t.profit.acceptLoss}</p>}
      <h3>{t.profit.contributions}</h3>
      <p className="note">{t.profit.weightHint}</p>
      <div className="average-list">
        {events.map((event, i) => {
          const d = plan.decisions[i]
          const frequency = event.weight / total
          const action = ui.corpseAction(event, d)
          const needsPrice = !event.disabled && event.weight > 0 && !Number.isFinite(d.cash)
          return (
            <button
              type="button"
              key={event.name}
              onClick={() => {
                change({ focus: i })
                show('profit')
              }}
            >
              <img src={art(corpses[i].toLowerCase())} alt="" />
              <span>
                <b>
                  {corpses[i]} · {action}
                </b>
                <small>
                  {chance(frequency)} × {needsPrice ? '—' : <Money n={d.open ? d.value : 0} />}
                </small>
              </span>
              <span className="contribution">
                <Money n={d.open ? d.value * frequency : 0} signed full />
                <small>{number(d.open ? event.xp * frequency : 0)} XP</small>
              </span>
              <IconChevronRight size={17} />
            </button>
          )
        })}
      </div>
      <p className="note">{t.profit.knownShaft}</p>
      <button type="button" className="link-row" onClick={() => show('shaft')}>
        {t.common.planMineshaft} <IconChevronRight size={16} />
      </button>
    </Dialog>
  )
}

function Advice() {
  const ui = useResults()
  const {
    t,
    item,
    page,
    data: { plan, events },
    focus,
    g,
    viewMarket,
    show,
    corpse,
  } = ui
  const e = events[focus],
    d = plan.decisions[focus]
  const frozen = page === 'frozen-corpses'
  const long = g.objective === 'long'
  const name = corpse(focus)
  const missing = !Number.isFinite(d.cash)
  const select = d.selected
  const goal = plan.goal ? item(plan.goal.id) : ''
  const loss = amount(-d.cash)
  const xp = number(e.xp) + ' XP'
  const action = e.disabled
    ? t.profit.excluded(name)
    : !e.weight
      ? t.profit.noSpawn(name)
      : missing
        ? t.profit.missingCost
        : frozen
          ? d.open
            ? t.common.openCorpse(name)
            : t.profit.skipCorpse(name)
          : !plan.goal
            ? t.profit.noTarget
            : select
              ? page === 'experimentation'
                ? phaseText(plan.phase, ui).title
                : select.ready && page !== 'catacombs'
                  ? t.common.claimItem(item(select.id))
                  : t.common.selectItem(item(select.id))
              : !frozen && plan.xp >= plan.goal.need
                ? t.common.saveXp
                : t.profit.saveFor(goal)

  function reason() {
    if (e.disabled) return t.profit.excludedHint
    if (!e.weight) return t.profit.noSpawnHint
    if (missing) return t.profit.missingHint
    if (plan.switchAdjusted && plan.switchCostPercent)
      return t.strategy.switchReason(number(plan.switchCostPercent))
    if (frozen && !d.open) {
      if (long && d.cash >= 0) return t.profit.skipHint
      return long ? t.profit.longLoss(loss) : t.profit.currentLoss(loss)
    }
    if (frozen && d.cash < 0 && long) return t.profit.recoverLoss({ loss, xp })
    if (select) {
      const target = item(select.id)
      if (plan.ananke?.count) {
        const a = plan.ananke
        return t.profit.anankeHit({
          count: a.count,
          xp: number(a.rollXP),
          target,
          chance: chance(select.chance),
        })
      }
      if (!plan.xp) return t.profit.zeroXp(target)
      if (page === 'catacombs' && select.ready) return t.profit.guaranteedChest
      if (select.chance >= 1 && select.ready)
        return t.profit.guaranteedDrop({ target, cost: number(select.need) })
      if (page === 'experimentation' && select.ready) return t.profit.guaranteedPair
      return t.profit.chanceChange({ target, base: chance(select.baseChance), chance: chance(select.chance) })
    }
    if (frozen && plan.selected) return t.profit.otherCorpse({ target: item(plan.selected.id), xp })
    if (page === 'catacombs' && !e.xp) return t.profit.scoreHint
    if (!goal) return t.profit.locked
    if (!long) return t.profit.noGain
    return t.profit.saveHint(goal)
  }
  return (
    <div className="profit-advice">
      <strong>{action}</strong>
      <p>{reason()}</p>
      {missing && (
        <button type="button" className="inline-link" onClick={() => viewMarket('unpriced')}>
          {t.profit.editMissing}
          <IconChevronRight size={16} />
        </button>
      )}
      {e.disabled && (
        <button type="button" className="inline-link" onClick={() => show('strategy')}>
          {t.common.strategy}
          <IconChevronRight size={16} />
        </button>
      )}
    </div>
  )
}

const featherID = 'KISMET_FEATHER'

function featherSpend(k: NonNullable<Decision['kismet']>) {
  return Number.isFinite(k.price) && k.retry > 0 ? k.retry * k.price : 0
}

function incomeAndExpenses(baseline: Expense[], d: Decision) {
  const gain = d.selected?.gain ?? 0
  const k = d.kismet
  if (d.ananke?.count) {
    const { count, cost } = d.ananke
    return { expenses: [...baseline, { id: ANANKE_ID, amount: cost, quantity: count }], gain: gain + cost }
  }
  if (!k) return { expenses: baseline, gain }
  // The target gain is net of the change in feather spending. Add that
  // difference back to chest income before charging the actual expense once.
  const previous = baseline.find((x) => x.id === featherID)?.amount ?? 0
  const expenses = baseline.filter((x) => x.id !== featherID)
  const spent = featherSpend(k)
  if (k.retry > 0 && Number.isFinite(k.price)) {
    expenses.push({ id: featherID, amount: spent, quantity: k.retry })
  }
  return { expenses, gain: gain + spent - previous }
}

function Earnings() {
  const { focus, t, item, page, s, data, show } = useResults()
  const e = data.events[focus],
    d = data.plan.decisions[focus]
  const frozen = page === 'frozen-corpses',
    dungeon = page === 'catacombs'
  const { expenses, gain } = incomeAndExpenses(e.expenses, d)
  // Without a target there is no separate target-gain row to account
  // for a change in reroll policy. Show actual pre-feather income here.
  const income =
    dungeon && !d.selected
      ? d.cash + s.extraCost + expenses.reduce((sum, entry) => sum + entry.amount, 0)
      : e.loot
  const label = t.common.netNow
  const title = frozen
    ? t.profit.ifOpened
    : page === 'slayer'
      ? t.profit.perBoss
      : page === 'experimentation'
        ? t.profit.perExperiment
        : t.profit.perRun
  return (
    <>
      <h3>{title}</h3>
      <ProfitEquation result={actionEarnings(d)} />
      <p className="note">
        {dungeon ? t.profit.chestIncome : t.profit.saleIncome}
        {frozen && !d.open && t.profit.skipIncome}
      </p>
      <details className="group earnings-list">
        <summary>
          {t.profit.incomeAndExpenses}
          <IconChevronDown />
        </summary>
        <div>
          <Stat label={dungeon ? t.profit.chestBase : t.profit.baseDrops}>
            <Money n={income - s.extraLoot} full />
          </Stat>
          {d.selected && (
            <Stat
              label={
                dungeon ? t.profit.chestChange(item(d.selected.id)) : t.profit.targetChange(item(d.selected.id))
              }
            >
              <Money n={gain} signed full />
            </Stat>
          )}
          {!!s.extraLoot && (
            <Stat label={t.profit.extraIncome}>
              <Money n={s.extraLoot} signed full />
            </Stat>
          )}
          {expenses.map(({ id, amount: spent, quantity }, i) => {
            const name =
              item(id) +
              (quantity !== undefined && (quantity !== 1 || id === featherID)
                ? ' × ' + number(quantity, 4)
                : '')
            return (
              <Stat
                key={i}
                label={
                  items[id] ? (
                    <button type="button" className="inline-link" onClick={() => show({ id })}>
                      <Sprite id={id} />
                      <span>{name}</span>
                      <IconChevronRight size={14} />
                    </button>
                  ) : (
                    name
                  )
                }
              >
                <Money n={-spent} full />
              </Stat>
            )
          })}
          {!!s.extraCost && (
            <Stat label={t.profit.extraCost}>
              <Money n={-s.extraCost} full />
            </Stat>
          )}
          <Stat label={label} important>
            <Money n={d.cash} signed full />
          </Stat>
          {expenses.some((x) => x.quantity && !Number.isInteger(x.quantity)) && (
            <p className="note">{t.profit.fractionalHint}</p>
          )}
          {d.kismet && <p className="note">{t.profit.rerollCostHint}</p>}
        </div>
      </details>
    </>
  )
}

function KismetBreakdown() {
  const { t, show, g, data, chest } = useResults()
  const d = data.plan.decisions[0]
  const k = d.kismet
  if (!k) return null
  const top = chest(data.events[0].details!.top)
  const hasPrice = Number.isFinite(k.price)
  return (
    <>
      <h3>{t.profit.kismet}</h3>
      <p className="note">
        {!hasPrice ? t.profit.noFeatherPrice : !k.retry ? t.profit.keepOffer(top) : t.profit.checkOffer(top)}
      </p>
      {k.retry > 0 &&
        (k.targetRule === undefined ? (
          <Stat important label={t.profit.cutoff}>
            <Money n={k.threshold} full />
          </Stat>
        ) : (
          <div className="kismet-conditions">
            <KismetConditions rule={k} />
          </div>
        ))}
      <Stat
        label={
          <button type="button" className="inline-link" onClick={() => show({ id: featherID })}>
            <Sprite id={featherID} />
            {t.common.featherPrice}
            <IconChevronRight size={14} />
          </button>
        }
      >
        {hasPrice ? <Money n={k.price} full /> : t.common.missingPrice}
      </Stat>
      <Stat label={t.profit.rerollChance}>{chance(k.retry)}</Stat>
      {k.retryTarget > 0 && <Stat label={t.profit.targetRerolls}>{chance(k.retryTarget)}</Stat>}
      <Stat label={t.profit.featherCost}>
        <Money n={featherSpend(k)} full />
      </Stat>
      <Stat label={t.profit.rerollGain}>
        <Money n={k.cashGain} signed full />
      </Stat>
      {g.objective === 'long' && (
        <Stat label={t.profit.rerollGainWithXp}>
          <Money n={k.valueGain} signed full />
        </Stat>
      )}
      <p className="note">{t.profit.rerollHint}</p>
    </>
  )
}

function Progress() {
  const {
    focus,
    t,
    data: { plan, events, bonusXP },
    g,
    page,
  } = useResults()
  const e = events[focus],
    d = plan.decisions[focus]
  const frozen = page === 'frozen-corpses'
  const select = d.selected
  const long = g.objective === 'long' && Number.isFinite(d.cash)
  const skip = frozen && !d.open
  const rollXP = plan.ananke?.rollXP ?? plan.xp
  const showHit = select && select.chance > 0
  const showMiss = !select || select.chance < 1
  return (
    <>
      <h3>{skip ? t.profit.openingEffect : t.profit.xpOutcome}</h3>
      <Stat label={t.profit.initialXp}>{number(plan.xp)} XP</Stat>
      {bonusXP > 0 && <p className="note">{t.profit.topUps(number(bonusXP))}</p>}
      {!!plan.ananke?.count && <Stat label={t.profit.afterFeathers}>{number(rollXP)} XP</Stat>}
      <Stat label={skip ? t.profit.openingXp : t.profit.newXp}>+{number(e.xp)} XP</Stat>
      {page === 'catacombs' && select && <p className="note">{t.profit.firstAppearance}</p>}
      {showHit && <Stat label={t.profit.hitXp}>{number(nextXP(rollXP, e.xp, select.need, true))} XP</Stat>}
      {showMiss && (
        <Stat label={showHit ? t.profit.missXp : t.profit.endingXp}>{number(rollXP + e.xp)} XP</Stat>
      )}
      {long && (
        <>
          <p className="note">{t.profit.futureHint}</p>
          <Stat label={t.profit.futureValue}>
            <Money n={d.progressValue} signed full />
          </Stat>
          <Stat important label={frozen ? t.profit.openOrSkip : t.profit.profitWithProgress}>
            <Money n={d.value} signed full />
          </Stat>
        </>
      )}
    </>
  )
}
function KeyCosts() {
  const {
    focus,
    t,
    item,
    s,
    g,
    data: { events, plan, prices },
  } = useResults()
  const e = events[focus],
    dt = e.details!,
    d = plan.decisions[focus]
  const key = forgeCost(focus, s, prices)
  const handle = key.cheapHandle ? '3 × ' + item('GLACITE_JEWEL') : item('BEJEWELED_HANDLE')
  const material =
    focus === 3
      ? key.cheapPlate
        ? 'Umber Plate + Tungsten Plate + Mithril Plate'
        : item('PERFECT_PLATE')
      : '192 × ' + item(focus === 1 ? 'ENCHANTED_UMBER' : 'ENCHANTED_TUNGSTEN')
  const keep = 1 - s.resourceful / 100
  const cash = (d.loot - s.extraCost) / keep
  const long = (d.loot + d.progressValue - s.extraCost) / keep
  const limit = (v: number) => (v < 0 ? t.profit.alwaysLoss : <Money n={v} full />)
  return (
    <>
      <h3>{focus ? t.profit.keyLimit : t.profit.dropFactors}</h3>
      {focus > 0 ? (
        <>
          <Stat label={t.profit.keyPrice + ' · ' + (key.forging ? 'Forge' : t.profit.market)}>
            <Money n={key.price} full />
          </Stat>
          <Stat label={t.profit.breakEven}>{limit(cash)}</Stat>
          {g.objective === 'long' && Number.isFinite(d.cash) && (
            <Stat label={t.profit.breakEvenWithXp}>{limit(long)}</Stat>
          )}
          <p className="note">
            {t.profit.breakEvenHint}
            {s.resourceful > 0 && t.profit.keyRetention(s.resourceful)}
          </p>
          <details className="group">
            <summary>
              {t.profit.forgeComparison}
              <IconChevronDown />
            </summary>
            <div>
              <Stat label={t.profit.buyKey}>
                <Money n={key.market} full />
              </Stat>
              <Stat label={t.profit.forgeKey}>
                <Money n={key.forge} full />
              </Stat>
              <p className="note">
                {handle + ' + ' + material}
                {focus === 3 && !s.hotm10 && t.profit.requiresHotm}
              </p>
            </div>
          </details>
        </>
      ) : (
        <p className="note">{t.profit.noKey}</p>
      )}
      <Stat label={t.profit.rolls}>{number(e.rolls!, 4)}</Stat>
      <Stat label={t.profit.extraRoll}>{chance(dt.bonus)}</Stat>
      <Stat label={t.profit.fairyChance}>{chance(dt.fairy)}</Stat>
      <Stat label={t.profit.extraCorpse}>{chance(dt.extra)}</Stat>
      {focus === 3 && !s.vanguardWeight && <p className="note warning">{t.profit.chestplateHint}</p>}
    </>
  )
}

function ActivityNotes() {
  const { page, focus, data, t, item, s, viewMarket, chest } = useResults()
  const e = data.events[focus],
    dt = e.details!
  if (page === 'frozen-corpses') return <KeyCosts />
  if (page === 'catacombs') {
    if (dt.top < 0) return null
    return (
      <>
        <h3>{t.profit.compareChests}</h3>
        <p className="note">{t.profit.chestHint(chest(dt.top))}</p>
        {Array.from({ length: dt.top + 1 }, (_, i) => (
          <Stat key={i} label={chest(i) + ' · ' + t.common.quality + ' ' + dt['q' + i]}>
            <Money n={dt['net' + i]} full />
          </Stat>
        ))}
        <Stat label={chest(dt.top) + t.profit.baseCost}>
          <Money n={dt.fee} full />
        </Stat>
        <p className="note">{t.profit.rerollOrder}</p>
      </>
    )
  }
  if (page === 'crystal-nucleus') {
    const parts = t.profit.robotParts
    const apparatus = item('PRECURSOR_APPARATUS')
    const used = dt.usesParts ? t.profit.allParts : apparatus
    return (
      <>
        <h3>{t.profit.sapphire}</h3>
        <p className="note">{t.profit.sapphireCost(used)}</p>
        <Stat label={parts}>
          <Money n={dt.partsTotal} full />
        </Stat>
        <Stat label={apparatus}>
          <Money n={dt.apparatus} full />
        </Stat>
        {s.jungleKey && (
          <>
            <h3>{t.profit.amethyst}</h3>
            <Stat label={item('JUNGLE_KEY')}>
              <Money n={dt.jungle} full />
            </Stat>
            {s.odawa && (
              <Stat label={'100 × ' + item('SLUDGE_JUICE')}>
                <Money n={dt.sludge} full />
              </Stat>
            )}
          </>
        )}
        <h3>{t.profit.nucleus}</h3>
        <p className="note">{t.profit.guaranteedGems(number(e.rolls!, 4))}</p>
      </>
    )
  }
  if (page === 'slayer')
    return (
      <>
        <h3>{t.profit.availableDrops}</h3>
        <Stat label={t.profit.magicFind}>{number(dt.find)}</Stat>
        <Stat label={t.profit.lockedDrops}>{dt.levelLocked}</Stat>
        {dt.netMotes !== 0 && <Stat label={t.profit.remainingMotes}>{number(dt.netMotes)}</Stat>}
      </>
    )
  return (
    <>
      <h3>{t.profit.superpairs}</h3>
      {s.stake >= 3 && (
        <Stat label={t.profit.rareChance}>{dt.unknownUltra ? t.common.unknown : chance(dt.rare)}</Stat>
      )}
      <Stat label={t.profit.matchChance}>{chance(s.match / 100)}</Stat>
      <p className="note">{t.profit.matchingHint}</p>
      <button type="button" className="link-row" onClick={() => viewMarket('targets')}>
        {t.profit.editRates}
        <IconChevronRight />
      </button>
    </>
  )
}

function Loot() {
  const { t, page, focus, data, show, item } = useResults()
  const { format, dropLabel } = useOdds()
  const e = data.events[focus]
  if (!e.parts.length) return null
  return (
    <details className="group">
      <summary>
        {t.profit.untargetedDrops}
        <IconChevronDown />
      </summary>
      <div className="loot-list">
        <p className="note">{page === 'catacombs' ? t.profit.firstRollHint : t.profit.quantityHint}</p>
        <div className="loot-head">
          <span>{t.common.item}</span>
          <span>{dropLabel}</span>
          <span>{t.profit.quantity}</span>
          <span>{t.profit.value}</span>
        </div>
        {mergeDrops(e.parts)
          .sort((a, b) => b.net - a.net)
          .map((part) => (
            <button
              type="button"
              key={part.id}
              disabled={!items[part.id]}
              onClick={() => show({ id: part.id })}
            >
              <span className="item-label">
                <Sprite id={part.id} size={32} />
                {item(part.id)}
              </span>
              <span className="loot-rate" title={format(part, true)}>
                {format(part)}
              </span>
              <span>×{number(part.count, 6)}</span>
              <Money n={part.net} />
            </button>
          ))}
      </div>
    </details>
  )
}

export function Profit() {
  const { focus, t, page, corpse, bossName, boss, show, route, data } = useResults()
  const frozen = page === 'frozen-corpses'
  const title = frozen ? corpse(focus) : page === 'slayer' ? bossName(boss) : route(page)
  return (
    <Dialog wide title={title + ' · ' + t.common.breakdown}>
      {frozen && (
        <div className="focus-bar">
          {t.common.corpseType}
          <FocusSelect />
        </div>
      )}
      <Advice />
      <Earnings />
      {!frozen && data.plan.average && <AverageReturn average={data.plan.average} />}
      {page === 'catacombs' && <KismetBreakdown />}
      {page === 'experimentation' && <AnankeBreakdown />}
      <Progress />
      <ActivityNotes />
      <Loot />
      <button type="button" className="link-row" onClick={() => show('market')}>
        <IconSettings />
        {t.profit.fees}
      </button>
    </Dialog>
  )
}

export function AverageReturn({ average }: { average: AverageBounds }) {
  const { t, page } = useResults()
  return (
    <>
      <Stat label={page === 'frozen-corpses' ? t.profit.averageShaft : t.profit.averageAttempt}>
        {average.converged ? (
          <Money n={(average.low + average.high) / 2} full />
        ) : (
          number(average.low, 0) + ' – ' + number(average.high, 0)
        )}
      </Stat>
      {!average.converged && <p className="note warning">{t.profit.iterationLimit}</p>}
    </>
  )
}
