import { IconCoins, IconCheck } from '@tabler/icons-react'
import { number } from './language'
import { useUI } from './context'
import { Field, Select, Dialog } from './components'
import { Group, Num, Switch, PerkField } from './SettingsControls'

export function Costs() {
  const { page, s, t, floor, change, show, close } = useUI()
  return (
    <Dialog
      wide
      title={t.common.advancedStrategy}
      footer={
        <button className="action" type="button" onClick={close}>
          <IconCheck size={18} />
          {t.common.done}
        </button>
      }
    >
      {page === 'frozen-corpses' ? (
        <Group open icon="SKELETON_KEY" title={t.costs.keys}>
          <Field label={t.costs.keySource} note={t.costs.forgeNote}>
            <Select
              label={t.costs.keySource}
              value={s.keySource}
              options={[
                ['market', t.costs.market],
                ['cheapest', t.common.lowestCost],
                ['forge', 'Forge'],
              ]}
              onChange={(keySource) => change({ keySource })}
            />
          </Field>
          {s.keySource !== 'market' && (
            <>
              <Num k="forgeHour" label={t.costs.slotHour} note={t.costs.slotHourHint} />
              <Num
                k="forgeReduction"
                max={100}
                digits={2}
                unit="%"
                label="Quick Forge"
                note={t.costs.forgeSpeedHint}
              />
              <PerkField
                k="moltenForge"
                perk="Molten Forge"
                label="Cole · Molten Forge"
                note={t.costs.moltenForge}
              />
              <Num k="kinetic" max={1800} digits={1} label={t.costs.kinetic} note={t.costs.kineticHint} />
            </>
          )}
          <Num k="powder" digits={3} label={t.costs.glacitePowder} note={t.costs.powderHint} />
        </Group>
      ) : page === 'crystal-nucleus' ? (
        <>
          <Group open icon="JUNGLE_KEY" title={t.costs.crystals}>
            <Switch k="jungleKey" label={t.costs.buyJungleKey} />
            {s.jungleKey && <Switch k="odawa" label={t.costs.tradeOdawa} note={t.costs.tradeHint} />}
            <Switch k="egg" label={t.costs.buyEgg} note={t.costs.eggHint} />
            <Num k="compasses" label={t.costs.compasses} digits={2} max={100} note={t.costs.compassesHint} />
            <Num k="passCost" label={t.costs.passCost} note={t.costs.passHint} />
          </Group>
          <Group icon="HOTM" title={t.costs.powderValues}>
            <Switch k="hotm10" label="Heart of the Mountain 10" note={t.costs.powderConversion} />
            {s.hotm10 && (
              <>
                <Num k="gemstonePowder" digits={3} label={t.costs.gemstonePowder} />
                <Num k="mithrilPowder" digits={3} label={t.costs.mithrilPowder} />
              </>
            )}
          </Group>
        </>
      ) : page === 'catacombs' ? (
        <>
          <Group open icon="DUNGEON_CHEST_KEY" title={t.costs.chestRules}>
            <Num k="extraDiscount" max={100} unit="%" digits={2} label={t.costs.otherDiscounts} />
            <Num k="salvageEssence" label="Catacombs Gobbler" note={t.costs.salvageHint} />
          </Group>
          <Group icon="ANVIL" title={t.costs.equipment}>
            <p className="note">{t.costs.premiumHint}</p>
            <Num
              k="starPrice"
              label={t.costs.starPrice}
              note={floor[0] === 'M' ? t.costs.masterStars : t.costs.normalStars}
            />
            <Num k="rarityPremium" label={t.costs.rarityPremium} note={t.costs.rarityChance} />
            <Num k="enchantPremium" label={t.costs.enchantPremium} note={t.costs.enchantChance} />
            <Num k="gearBonus" label={t.costs.gearPremium} note={t.costs.gearHint} />
          </Group>
        </>
      ) : page === 'experimentation' ? (
        <>
          <Group open icon="EXP_BOTTLE" title={t.costs.resetCosts}>
            {s.reset > 0 && (
              <>
                <Switch k="bitsMarket" label={t.costs.bitsMarket} note={t.costs.bitsHint} />
                {!s.bitsMarket && <Num k="pricePerBit" digits={2} label={t.common.coinsPerBit} />}
              </>
            )}
            <Switch k="buyXP" label={t.costs.buyBottles} note={t.costs.bottleHint} />
            {s.buyXP && (
              <>
                <Field label={t.costs.bottleType}>
                  <Select
                    label={t.costs.bottleType}
                    value={s.xpBottle}
                    options={[
                      ['auto', t.common.lowestCost],
                      ['normal', 'Normal'],
                      ['grand', 'Grand'],
                      ['titanic', 'Titanic'],
                      ['colossal', 'Colossal'],
                    ]}
                    onChange={(xpBottle) => change({ xpBottle })}
                  />
                </Field>
                <Switch k="wholeBottles" label={t.costs.wholeBottles} note={t.costs.wholeBottlesHint} />
                <Num
                  k="bottleMultiplier"
                  min={0.01}
                  max={100}
                  unit="×"
                  digits={2}
                  label={t.costs.bottleMultiplier}
                  note={t.costs.multiplierHint}
                />
              </>
            )}
          </Group>
          <Group icon="ANANKE_FEATHER" title={t.costs.rewardRates}>
            <Num k="ultra" max={100} unit="%" digits={5} label={t.costs.rarePool} note={t.costs.rareHint} />
            <Num
              k="lowerUltra"
              max={100}
              unit="%"
              digits={5}
              label={t.costs.lowerStakes}
              note={t.costs.lowerStakesHint}
            />
            {!s.lowerUltra && (s.stake === 3 || s.stake === 4) && (
              <Switch k="assumeZeroUltra" label={t.costs.zeroPool} note={t.costs.zeroPoolHint} />
            )}
            <Num
              k="ordinary"
              max={100}
              unit="%"
              digits={5}
              label={t.costs.standardBook}
              note={t.costs.bookHint}
            />
          </Group>
        </>
      ) : null}
      <Group icon="JUICE" title={t.costs.meterRules} open>
        <Num k="juice" max={100} label={t.costs.juice} note={t.costs.juiceHint(number(s.juiceXP, 3))} />
        {s.juice > 0 && <Num k="juiceXP" label={t.costs.juiceXp} />}
        {page === 'slayer' && (
          <Switch k="slayerOverflow" label={t.costs.boostedCopies} note={t.costs.boostedHint} />
        )}
        {(page === 'frozen-corpses' || page === 'crystal-nucleus') && (
          <Switch k="bonusGuarantee" label={t.costs.extraRoll} note={t.costs.extraRollHint} />
        )}
      </Group>
      <Group icon="COINS" title={t.costs.otherCosts} open>
        <Num k="extraCost" label={t.costs.additionalCost} note={t.costs.costHint} />
        <Num k="extraLoot" label={t.costs.additionalIncome} note={t.costs.incomeHint} />
      </Group>
      <button className="link-row" type="button" onClick={() => show('market')}>
        <IconCoins />
        {t.costs.fees}
      </button>
    </Dialog>
  )
}
