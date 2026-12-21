import { IconChevronRight } from '@tabler/icons-react'
import { ANANKE_ID, ANANKE_XP, type Ananke } from '../domain/ananke'
import { Money, Sprite, Stat } from './components'
import { useResults } from './context'
import { number } from './language'

function summary(a: Ananke, { t, data }: ReturnType<typeof useResults>) {
  if (a.count)
    return t(
      'Before starting, use ' + a.count + ' × Ananke Feather',
      '实验前使用 ' + a.count + ' 根 Ananke Feather',
    )
  if (data.plan.goal && data.plan.xp >= data.plan.goal.need && (data.plan.locked || !a.alternative))
    return t('Meter full · No feathers needed', '进度已满，无需羽毛')
  if (!Number.isFinite(a.price)) return t('No price · No feathers planned', '缺少报价，本次不用羽毛')
  return t('Start without a feather', '本次不用羽毛')
}

export function AnankeAdvice() {
  const ui = useResults()
  const {
    t,
    show,
    data: { plan },
    s,
    g,
  } = ui
  const a = plan.ananke
  if (!a) return null
  const quoted = Number.isFinite(a.price)
  const other = a.alternative
  const requirePayback = g.objective === 'next' || !s.allowAnankeLoss
  return (
    <div className="feather-advice ananke-advice" data-count={a.count}>
      <button className="feather-price" type="button" onClick={() => show({ id: ANANKE_ID })}>
        <Sprite id={ANANKE_ID} size={32} />
        <span>
          Ananke Feather
          <small>
            {quoted ? (
              <>
                {t('Price ', '单价 ')}
                <Money n={a.price} />
              </>
            ) : (
              t('Set price', '填写报价')
            )}
          </small>
        </span>
      </button>
      <div className="feather-rule">
        <strong>{summary(a, ui)}</strong>
        <span>
          {a.count ? (
            <>
              {number(plan.xp)} → {number(a.rollXP)} XP · {t('Cost ', '花费 ')}
              <Money n={a.cost} />
            </>
          ) : !quoted ? (
            t('Enter the buy price to compare.', '填写买入价后即可比较。')
          ) : requirePayback && !other && plan.goal && plan.xp < plan.goal.need ? (
            t('Feathers would not improve this board’s expected net coins.', '买羽毛无法提高本局预期净收益。')
          ) : (
            t('+150,000 XP each before starting Superpairs.', '每根在实验前增加 150,000 XP。')
          )}
        </span>
      </div>
      <button className="feather-result" type="button" onClick={() => show('profit')}>
        {other ? (
          <>
            <strong>
              <Money n={a.count ? other.cashGain : other.valueGain} signed />
            </strong>
            <small>
              {a.count
                ? t('Net change now', '本局净收益变化')
                : t('If using ' + other.count + ' instead', '若用 ' + other.count + ' 根的收益变化')}
            </small>
          </>
        ) : (
          t('See breakdown', '查看收益明细')
        )}
      </button>
    </div>
  )
}

export function AnankeBreakdown() {
  const ui = useResults()
  const {
    t,
    show,
    g,
    data: { plan },
  } = ui
  const a = plan.ananke
  if (!a) return null
  const other = a.alternative
  return (
    <>
      <h3>{t('Ananke Feather · Before Superpairs', 'Ananke Feather · 实验前加 XP')}</h3>
      <p className="note">
        {summary(a, ui)}
        {t(
          '. Each adds 150,000 XP before the board appears. Only a successful match spends meter XP.',
          '。每根在翻牌前增加 150,000 XP。只有配对成功才消耗进度。',
        )}
        {g.objective === 'long' && ui.s.allowAnankeLoss
          ? t(' Future XP savings may offset a loss now.', '已允许用后续实验节省的费用抵消本局亏损。')
          : t(
              ' Added proceeds this board must exceed the feather cost after fees, natural drops and match odds.',
              '扣除交易费用并计入自然掉落和配对成功率后，本局新增的预期实收须高于羽毛成本。',
            )}
      </p>
      <Stat
        label={
          <button type="button" className="inline-link" onClick={() => show({ id: ANANKE_ID })}>
            <Sprite id={ANANKE_ID} />
            {t('Feather price', '羽毛单价')}
            <IconChevronRight size={14} />
          </button>
        }
      >
        {Number.isFinite(a.price) ? <Money n={a.price} full /> : t('Missing', '缺少报价')}
      </Stat>
      {a.count > 0 && (
        <>
          <Stat label={t('Feather cost', '羽毛总成本') + ' × ' + a.count}>
            <Money n={a.cost} full />
          </Stat>
          <Stat label={t('XP before matching', '配对前进度')}>
            {number(plan.xp)} + {number(a.count * ANANKE_XP)} = {number(a.rollXP)} XP
          </Stat>
        </>
      )}
      {other && (
        <>
          <Stat
            important={g.objective === 'next'}
            label={t('Net change with ' + other.count + ' now', '使用 ' + other.count + ' 根的本次净收益变化')}
          >
            <Money n={other.cashGain} signed full />
          </Stat>
          {g.objective === 'long' && (
            <Stat important label={t('Change including future XP', '计入后续 XP 的收益变化')}>
              <Money n={other.valueGain} signed full />
            </Stat>
          )}
          <p className="note">
            {t(
              'Compared with the best plan without using feathers this time. The difference already includes the purchase cost. Stored XP stays unchanged until you edit it.',
              '以上变化以本次不用羽毛的最佳方案为基准，已扣除买入成本。建议用量不会改写已存 XP。',
            )}
          </p>
        </>
      )}
    </>
  )
}
