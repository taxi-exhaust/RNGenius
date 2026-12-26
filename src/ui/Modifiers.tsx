import { Group, HeldCrystals, Num, Switch, PerkField, Inline } from './SettingsControls'
import { IconRotateClockwise, IconArrowBackUp, IconPlus, IconMinus } from '@tabler/icons-react'
import { bonusPreset, previousBonuses } from '../domain/boosts'
import { loot, roman } from '../domain/data'
import { fairChance, frozenCrystals, nucleusCrystals } from '../domain/pools'
import { type Settings } from '../domain/settings'
import { useUI } from './context'
import { dyeEffect } from '../market/rotation'
import { Field, Select, Numeric, Sprite } from './components'
import { chance, number } from './language'

function Frozen() {
  const { s, t } = useUI()
  return (
    <>
      <HeldCrystals ids={frozenCrystals} />
      <Group open icon="FROZEN" title={t.boosts.corpseRewards}>
        <Num k="milestone" label="Frozen Corpse milestone" max={7} note={t.boosts.milestoneHint} />
        <Num k="departed" label="Gifts from the Departed" max={100} note={t.boosts.departedHint} />
        <Num k="resourceful" max={5} unit="%" label="Resourceful" note={t.boosts.resourcefulHint} />
        <Switch k="blueCheese" label="Blue Cheese Goblin Omelette" note={t.boosts.blueCheeseHint} />
        <Switch k="hotm10" label="Heart of the Mountain 10" note={t.boosts.hotmHint} />
      </Group>
      <Group icon="PICKAXE" title={t.boosts.encounters}>
        <Num k="deadChest" max={50} label="Dead Man’s Chest" note={t.boosts.deadChestHint} />
        <Num k="seeker" max={50} label="Vanguard Seeker" note={t.boosts.seekerHint} />
        <Switch k="matchingBlock" label={t.boosts.matchingBlock} note={t.boosts.matchingHint} />
        <Switch
          k="customFairy"
          label={t.boosts.customFairy}
          note={t.boosts.modeledFrequency + ' · ' + chance(fairChance({ ...s, customFairy: false }))}
        />
        {s.customFairy && <Num k="fairy" max={100} digits={4} unit="%" label={t.boosts.fairyFrequency} />}
        <Num
          k="vanguardWeight"
          max={1e6}
          digits={2}
          label={t.boosts.vanguardWeight}
          note={t.boosts.vanguardHint}
        />
      </Group>
    </>
  )
}
function Echoes() {
  const { t } = useUI()
  return (
    <>
      <Num k="echo" max={10} label="Echo of Boxes" note={t.boosts.echoHint} />
      <Num k="echoEcho" max={10} label="Echo of Echoes" note={t.boosts.echoEchoHint} />
    </>
  )
}
function Nucleus() {
  const { t } = useUI()
  return (
    <>
      <HeldCrystals ids={nucleusCrystals} />
      <Group open icon="CRYSTAL" title={t.boosts.nucleusRolls}>
        <Switch k="minersBlessing" label="Miner’s Blessing" note={t.boosts.minersBlessingHint} />
        <Switch k="highRoller" label="High Roller" note={t.boosts.highRollerHint} />
        <Num k="mole" max={100} unit="%" label="Mole · Nucleic Veins" note={t.boosts.extraRollChance} />
        <Num k="biggerBox" max={10} label="Bigger Box" note={t.boosts.biggerBoxHint} />
        <Echoes />
      </Group>
    </>
  )
}
function Slayer() {
  const { s, boss, t, change } = useUI()
  const vamp = boss === 4
  const tiers = loot.slayers[boss].tiers.length
  return (
    <>
      <Group open icon="SWORD" title={t.boosts.slayerProfile}>
        <Num k="level" max={vamp ? 5 : 9} label={t.boosts.slayerLevel} note={t.boosts.levelHint} />
        <Field label={t.boosts.highestTier} note={t.boosts.highestHint}>
          <Select
            label={t.boosts.highestTier}
            value={s.highest}
            options={Array.from({ length: tiers - s.tier + 1 }, (_, i) => [i + s.tier, roman[i + s.tier]])}
            onChange={(highest) => change({ highest })}
          />
        </Field>
        <Num k="magicFind" max={500} digits={1} label="Magic Find" note={t.boosts.magicFindHint} />
        <Num k="huntingFortune" max={10000} digits={1} label="Hunting Fortune" note={t.boosts.shardHint} />
        <Num k="bonusMobs" max={50} digits={2} label={t.boosts.bonusMobs} note={t.boosts.bonusMobsHint} />
        <Switch k="bitsEligible" label={t.boosts.bits} note={t.boosts.bitsHint} />
      </Group>
      <Group open icon="SLAYER" title={t.boosts.questCosts}>
        {vamp ? (
          <Num k="pricePerMote" digits={5} label={t.boosts.moteValue} note={t.boosts.moteHint} />
        ) : (
          <Field label={t.boosts.discount} note={t.boosts.discountHint}>
            <Select
              label={t.boosts.discount}
              value={s.questDiscount}
              options={[
                [0, t.boosts.none],
                [4, 'Slayer VII · 4%'],
                [5, 'Brewery · 5%'],
              ]}
              onChange={(questDiscount) => change({ questDiscount })}
            />
          </Field>
        )}
        {s.bitsEligible && <Num k="pricePerBit" digits={2} label={t.common.coinsPerBit} />}
      </Group>
      <Group icon="AATROX" title={t.boosts.aatrox}>
        <PerkField k="pathfinder" perk="Pathfinder" label="Pathfinder" note={t.boosts.pathfinderHint} />
        <PerkField k="halfFee" perk="SLASHED Pricing" label="Slashed Pricing" note={t.boosts.halfFeeHint} />
        <PerkField k="slayerXP" perk="Slayer XP Buff" label="Slayer XP Buff" note={t.boosts.slayerXpHint} />
      </Group>
    </>
  )
}

function Dungeons() {
  const { s, change, t, floor } = useUI()
  return (
    <>
      <Group open icon="TREASURE" title={t.boosts.rewardQuality}>
        <Switch k="completed" label={t.boosts.bossDefeated} />
        {!s.completed && floor === 'M7' && (
          <Switch k="witherKing" label={t.boosts.witherKing} note={t.boosts.witherKingHint} />
        )}
        <Switch k="classMilestone" label={t.boosts.classMilestone} note={t.boosts.milestoneRequired} />
        {floor === 'M5' && (
          <Field label={t.boosts.woodQuality} note={t.boosts.woodHint}>
            <Select
              label={t.boosts.woodQuality}
              value={s.m5Wood}
              options={[
                [135, t.boosts.floorTable],
                [140, t.boosts.overview],
              ]}
              onChange={(m5Wood) => change({ m5Wood })}
            />
          </Field>
        )}
        <p className="note">{t.boosts.scoreHint}</p>
        <Field label={t.boosts.treasure}>
          <Select
            label={t.boosts.treasure}
            value={s.treasure}
            options={[
              [0, t.boosts.none],
              [1, 'Talisman +1%'],
              [2, 'Ring +2%'],
              [3, 'Artifact +3%'],
            ]}
            onChange={(treasure) => change({ treasure })}
          />
        </Field>
        <Field label="Boss Luck">
          <Select
            label="Boss Luck"
            value={s.bossLuck}
            options={[0, 1, 3, 5, 10].map((v) => [v, '+' + v])}
            onChange={(bossLuck) => change({ bossLuck })}
          />
        </Field>
        <Num k="catBox" max={10} label="Catacombs Box" />
        <Echoes />
        <Switch k="doubleQuality" label={t.boosts.doubleQuality} note={t.boosts.qualityHint} />
      </Group>
      <Group icon="PAUL" title={t.boosts.paul}>
        <PerkField k="ezpz" perk="EZPZ" label="EZPZ" note={t.boosts.scoreBonus} />
        <PerkField k="marauder" perk="Marauder" label="Marauder" note={t.boosts.chestDiscount} />
      </Group>
    </>
  )
}
function Experiments() {
  const { s, t } = useUI()
  return (
    <>
      <Group open icon="EXPERIMENTATION" title={t.boosts.boardXp}>
        <Num k="wisdom" max={10000} digits={1} label="Enchanting Wisdom" note={t.boosts.wisdomHint} />
        <Num
          k="guardian"
          max={100}
          label={t.boosts.guardian}
          note={t.boosts.guardianHint({
            bonus: number(s.guardian * 0.3),
            total: number(s.wisdom + s.guardian * 0.3),
          })}
        />
        <Num k="skillXP" max={10000} unit="%" digits={2} label={t.boosts.skillXp} note={t.boosts.skillXpHint} />
        <Num k="pairXP" label={t.boosts.baseXp} note={t.boosts.pairXpHint} />
      </Group>
      <Group open icon="PET_GUARDIAN_LEGENDARY" title={t.boosts.superpairs}>
        {s.guardian > 0 && (
          <Switch k="guardianMythic" label="Mythic Guardian" note={t.boosts.guardianMythicHint} />
        )}
        <Switch k="endermanVIII" label="Enderman Slayer VIII" note={t.boosts.endermanHint} />
        <Num k="match" max={100} unit="%" digits={1} label={t.boosts.match} note={t.boosts.matchHint} />
        {s.stake <= 1 && (
          <Num
            k="normalBottles"
            label={t.boosts.normalBottles}
            max={500}
            digits={2}
            note={t.boosts.bottlesHint}
          />
        )}
        {s.stake >= 1 && (
          <Num
            k="grandBottles"
            label={t.boosts.grandBottles}
            max={500}
            digits={2}
            note={t.boosts.bottlesHint}
          />
        )}
      </Group>
    </>
  )
}

function Pity() {
  const { s, t, change } = useUI()
  return (
    <Field
      label={
        <span className="item-label">
          <Sprite id="PITY" size={32} />
          Pity
        </span>
      }
      note={t.boosts.pityHint}
    >
      <span className="stepper">
        <button
          type="button"
          aria-label={t.boosts.decreasePity}
          disabled={s.pity <= 0}
          onClick={() => change({ pity: s.pity - 1 })}
        >
          <IconMinus />
        </button>
        <Numeric value={s.pity} label={t.boosts.pity} max={10} onChange={(pity) => change({ pity })} />
        <button
          type="button"
          aria-label={t.boosts.increasePity}
          disabled={s.pity >= 10}
          onClick={() => change({ pity: s.pity + 1 })}
        >
          <IconPlus />
        </button>
      </span>
    </Field>
  )
}

function ModifierFields() {
  const { page, s, t, change, feeds, item, boss, floor } = useUI()
  const { dye, known, year, rate } = dyeEffect(feeds.market, page, boss, floor, s)
  return (
    <>
      <Pity />
      {page === 'frozen-corpses' ? (
        <Frozen />
      ) : page === 'slayer' ? (
        <Slayer />
      ) : page === 'experimentation' ? (
        <Experiments />
      ) : page === 'catacombs' ? (
        <Dungeons />
      ) : (
        <Nucleus />
      )}
      {dye && (
        <Group icon={dye} title={t.boosts.rotation}>
          <Field
            label={t.boosts.vincent}
            note={
              item(dye) + ' · ' + (known && year !== undefined ? t.boosts.wikiYear(year) : t.boosts.unknownYear)
            }
          >
            <Select
              label={t.boosts.dyeMultiplier}
              value={s.autoDye ? 0 : s.dye}
              options={[
                [0, t.common.auto + ' · ' + rate + '×'],
                [1, '1×'],
                [2, '2×'],
                [3, '3×'],
              ]}
              onChange={(v) => change({ autoDye: v === 0, dye: v || 1 })}
            />
          </Field>
        </Group>
      )}
    </>
  )
}
export function Modifiers() {
  const { page, boss, s, t, change, reset, presetBackup: backup, rememberPreset } = useUI()
  const on = bonusPreset(page, boss, true)
  const off = bonusPreset(page, boss, false)
  const apply = (patch: Partial<Settings>) => {
    // Keep the original setup when comparing on, off and back to on.
    if (!backup) rememberPreset(previousBonuses(s, patch))
    change(patch)
  }
  const active = (patch: Partial<Settings>) =>
    Object.entries(patch).every(([key, v]) => {
      if (key === 'locks' && patch.locks)
        return s.locks.length === patch.locks.length && patch.locks.every((id) => s.locks.includes(id))
      return s[key as keyof Settings] === v
    })
  const shortcuts = (
    <div className="presets" title={on.locks ? t.boosts.crystalPresetHint : t.boosts.presetHint}>
      <div role="group" aria-label={t.boosts.presets}>
        <button className="plain-btn" type="button" aria-pressed={active(on)} onClick={() => apply(on)}>
          <span className="crisp">{t.boosts.allOn}</span>
        </button>
        <button className="plain-btn" type="button" aria-pressed={active(off)} onClick={() => apply(off)}>
          <span className="crisp">{t.boosts.allOff}</span>
        </button>
        <button
          className="plain-btn"
          type="button"
          disabled={!backup}
          onClick={() => {
            if (backup) change(backup)
            rememberPreset()
          }}
        >
          <IconArrowBackUp />
          <span className="crisp">{t.boosts.undo}</span>
        </button>
        <button
          className="plain-btn reset"
          type="button"
          onClick={() => {
            reset()
            rememberPreset()
          }}
          title={t.boosts.resetHint}
          aria-label={t.boosts.resetModifiers}
        >
          <IconRotateClockwise size={17} />
          {t.boosts.reset}
        </button>
      </div>
    </div>
  )
  return (
    <>
      {shortcuts}
      <div className="modifier-scroll">
        <Inline.Provider value>
          <ModifierFields />
        </Inline.Provider>
      </div>
    </>
  )
}
