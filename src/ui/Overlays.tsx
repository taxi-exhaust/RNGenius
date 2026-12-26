import { Explanation } from './Recommendation'
import { wiki } from '../domain/data'
import { activityGuideHref, docHref, modelHref } from './paths'
import { type Popup, useUI } from './context'
import { Stat, Dialog, External, Loading } from './components'
import { Market, ItemDetail } from './Market'
import { SettingsDialog } from './SettingsPanel'
import { Costs } from './Costs'
import { StrategyHelp } from './StrategySettings'
import { number, routeNames } from './language'
import { Guide } from './Guide'
import { Mineshaft } from './Mineshaft'
import { Profit, EncounterBreakdown } from './Profit'

function Method() {
  const { t, page, route, data, g } = useUI()
  const plan = data?.plan
  return (
    <Dialog title={t.common.howItWorks}>
      <h3>{t.method.title}</h3>
      <p>{t.method.scale}</p>
      <p>{t.method.editXp}</p>
      <p>{t.method.multiplier}</p>
      {page === 'experimentation' && (
        <>
          <h3>Ananke Feather</h3>
          <p>{t.method.ananke}</p>
          <p>{t.method.anankePayback}</p>
          <p>{t.method.matching}</p>
        </>
      )}
      {page === 'catacombs' && (
        <>
          <h3>Kismet Feather</h3>
          <p>{t.method.kismet}</p>
          <p>{t.method.kismetXp}</p>
          <p>{t.method.kismetAssumptions}</p>
        </>
      )}
      <h3>{g.objective === 'long' ? t.method.longTerm : t.method.nextAction}</h3>
      {g.objective === 'long' ? (
        <>
          <p>
            {page === 'frozen-corpses' ? t.method.shafts : plan?.average ? t.method.repeated : t.method.profit}
          </p>
          {page === 'experimentation' && !plan?.average && <p>{t.method.futureFeathers}</p>}
          {plan && (
            <>
              {plan.average ? (
                <Stat label={page === 'frozen-corpses' ? t.method.shaftBounds : t.method.attemptBounds}>
                  {number(plan.average.low, 1)} – {number(plan.average.high, 1)}
                </Stat>
              ) : (
                <>
                  <Stat label={t.method.horizon}>{plan.horizon}</Stat>
                  <Stat label={t.method.remainingXp}>{number(plan.xpValue, 4)}</Stat>
                </>
              )}
              <Stat label={t.method.gridStep}>{number(plan.grid, 4)} XP</Stat>
            </>
          )}
          <p>{t.method.estimates}</p>
        </>
      ) : (
        <p>{t.method.nextHint}</p>
      )}
      <h3>{route(page)}</h3>
      <p>
        {page === 'frozen-corpses'
          ? t.method.corpses
          : page === 'catacombs'
            ? t.method.chests
            : page === 'slayer'
              ? t.method.slayer
              : page === 'experimentation'
                ? t.method.experiments
                : t.method.nucleus}
      </p>
      <p className="sources">
        <External url={docHref('guide', g.lang)}>{t.method.playerGuide}</External>
        <External url={activityGuideHref(page, g.lang)}>{t.method.activityGuide(route(page))}</External>
        <External url={modelHref}>{t.method.model}</External>
      </p>
      <div className="sources">
        <External url={wiki + 'RNG_Meters'}>RNG Meters</External>
        <External url={wiki + routeNames[page].wiki}>{route(page)} Wiki</External>
        <External url="https://api.hypixel.net/">Hypixel API</External>
      </div>
    </Dialog>
  )
}

export function Overlays({ popup }: { popup: Popup }) {
  const { data, t } = useUI()
  if (popup === 'strategy-help') return <StrategyHelp />
  if (popup === 'strategy' || popup === 'modifiers') return <SettingsDialog initial={popup} />
  if (popup === 'costs') return <Costs />
  if (popup === 'market') return <Market />
  if (popup === 'method') return <Method />
  if (!data)
    return (
      <Dialog title={t.method.calculating}>
        <Loading />
      </Dialog>
    )
  if (popup === 'why') return <Explanation />
  if (popup === 'profit') return <Profit />
  if (popup === 'encounters') return <EncounterBreakdown />
  if (popup === 'guide') return <Guide />
  if (popup === 'shaft') return <Mineshaft />
  return <ItemDetail id={popup.id} />
}
