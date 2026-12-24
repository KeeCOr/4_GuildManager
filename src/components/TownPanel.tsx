import { useState, type ReactNode } from 'react'
import type { Mercenary } from '../types'
import guildHallArt from '../assets/Generated/guild-hall.png'
import depotArt from '../assets/Generated/infirmary.png'
import marketArt from '../assets/Generated/merchant-caravan.png'
import weaponRackArt from '../assets/BG/props/cutouts/training_weapon_rack.png'
import forgeFireArt from '../assets/BG/props/cutouts/dining_fireplace.png'
import { MercAvatar } from './MercAvatar'
import { ResourceAmount } from './ResourceAmount'
import {
  canJoinTownContract, FORGE_ATK_BONUS, FORGE_COST, GUARD_DEF, isConstructionBusy, marketCap, MARKET_PRICES, MEDKIT_HEAL, ORE_SOURCE_HINT,
  SITE_BUILD_MS, SITE_COSTS, SITE_NAMES, SMITHY_BUILD_COST, SMITHY_BUILD_MS, SUPPLY_CRAFT_GOLD, SUPPLY_CRAFT_ORE, SUPPLY_NAMES, SUPPLY_STOCK_CAP,
  supplyStrength, TOWN_CONTRACT_MAX_PARTY, TOWN_CONTRACT_MIN_CONDITION, TOWN_CONTRACT_MIN_PARTY, TOWN_CONTRACT_MS, TOWN_CONTRACT_NAME,
  TOWN_CONTRACT_REWARD_FAME, TOWN_CONTRACT_REWARD_GOLD, TOWN_CONTRACT_REWARD_ORE, townPartyIds,
  type DispatchSupply, type SiteKind, type SupplyKind, type SupplySelection, type TownState,
} from '../utils/townBattle'

interface Props {
  town: TownState
  mercs: Mercenary[]
  deployedIds: ReadonlySet<string>
  gold: number
  ore: number
  crystals: number
  now: number
  onClose: () => void
  onBuild: () => void
  onCancelBuild: () => void
  onForge: () => void
  onSiteWork: (site: SiteKind) => void
  onCraft: (kind: SupplyKind) => void
  onSelectSupply: (kind: SupplySelection) => void
  onTrade: (side: 'buy' | 'sell') => void
  onLaunch: (ids: string[]) => void
  onInstant: () => void
  onWatch: (mode: 'live' | 'replay') => void
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const paper = { background: 'linear-gradient(180deg, #2b2116, #1d160e)', border: '1px solid rgba(201,162,39,0.35)' }
const ink = { color: '#d6c7a6' }
const SUPPLY_KINDS: SupplyKind[] = ['medkit', 'guard']

export const describeSupplyEffect = (kind: SupplyKind, level: 1 | 2): string => kind === 'medkit'
  ? `HP 40% 미만으로 떨어진 가장 위급한 아군을 1회 +${MEDKIT_HEAL[level]} 응급 치료`
  : `출정 순간 순찰대 전원 방어 +${GUARD_DEF[level]}`
export const describeDispatchSupply = (s: DispatchSupply | null | undefined): string =>
  s ? `${SUPPLY_NAMES[s.kind]} ${s.level}단계 — ${describeSupplyEffect(s.kind, s.level)}` : '보급 없음'

function PlotCard({ art, label, status, progress, badge, children }: { art: string; label: string; status: 'empty' | 'building' | 'ready'; progress?: number; badge?: string; children?: ReactNode }) {
  return (
    <div className="gm-town-plot relative rounded-xl overflow-hidden" data-plot={label} data-status={status}
      style={{ ...paper, minHeight: 132, borderStyle: status === 'empty' ? 'dashed' : 'solid' }}>
      <img src={art} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover"
        style={{ opacity: status === 'empty' ? 0.18 : status === 'building' ? 0.45 : 0.85, filter: status === 'ready' ? undefined : 'grayscale(0.75)' }} />
      {children}
      {progress !== undefined && (
        <div className="absolute left-2 right-2 top-2 h-2 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div style={{ width: `${progress}%`, height: '100%', background: '#c9a227' }} />
        </div>
      )}
      <div className="absolute left-2 bottom-2 right-2 flex flex-wrap items-end justify-between gap-1">
        <span className="rounded px-2 py-0.5 text-sm font-bold" style={{ background: 'rgba(0,0,0,0.7)', color: '#f5deb3', overflowWrap: 'anywhere' }}>{label}</span>
        {badge && <span className="rounded px-2 py-0.5 text-[11px] font-bold" style={{ background: 'rgba(120,53,15,0.85)', color: '#fde68a' }}>{badge}</span>}
      </div>
    </div>
  )
}

function CostButton({ testId, label, gold, ore, disabled, onClick }: { testId: string; label: string; gold: number; ore: number; disabled: boolean; onClick: () => void }) {
  return (
    <button className="gm-button-primary rounded-md px-3 py-1.5 text-sm font-bold inline-flex flex-wrap items-center gap-1.5" data-testid={testId} disabled={disabled} onClick={onClick}>
      {label} <ResourceAmount kind="gold" amount={gold} iconSize={14} />{ore > 0 && <ResourceAmount kind="ore" amount={ore} iconSize={14} />}
    </button>
  )
}

export function TownPanel(p: Props) {
  const { town, mercs, now } = p
  const [picked, setPicked] = useState<string[]>([])
  const smithy = town.smithy
  const busy = isConstructionBusy(town)
  const job = town.job
  const smithyLeft = smithy.status === 'building' && smithy.completesAt ? smithy.completesAt - now : 0
  const jobLeft = job ? job.completesAt - now : 0
  const queueLeft = smithy.status === 'building' ? smithyLeft : jobLeft
  const queuePct = smithy.status === 'building' ? 100 * (1 - smithyLeft / SMITHY_BUILD_MS) : job ? 100 * (1 - jobLeft / SITE_BUILD_MS) : 0
  const queueName = smithy.status === 'building' ? '대장간 건설' : job ? `${SITE_NAMES[job.site]} ${job.targetLevel === 1 ? '건설' : '2단계 증축'}` : ''
  const refund = smithy.status === 'building' ? { gold: SMITHY_BUILD_COST, ore: 0 } : job ? { gold: job.paidGold, ore: job.paidOre } : null
  const dispatch = town.dispatch
  const partyIds = townPartyIds(town)
  const eligible = mercs.filter(m => canJoinTownContract(m, p.deployedIds))
  const pickedValid = picked.filter(id => eligible.some(m => m.id === id))
  const latest = town.history[0] ?? null
  const depotLevel: 1 | 2 = town.depot >= 2 ? 2 : 1
  const selected = town.selectedSupply
  const toggle = (id: string) => setPicked(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length >= TOWN_CONTRACT_MAX_PARTY ? prev : [...prev, id])

  /** Player-facing reason an action is unavailable, or null when it can be done. */
  const blockReason = (gold: number, ore: number, needsQueue: boolean): string | null => {
    if (needsQueue && busy) return '다른 공사가 끝나거나 취소된 뒤 착공할 수 있습니다 (공사는 한 번에 하나).'
    if (p.gold < gold) return `금화가 ${gold - p.gold}G 부족합니다.`
    if (p.ore < ore) return `마력 광석이 ${ore - p.ore}개 부족합니다 — ${ORE_SOURCE_HINT}.`
    return null
  }
  const siteStatus = (site: SiteKind): 'empty' | 'building' | 'ready' => town[site] >= 1 ? 'ready' : job?.site === site ? 'building' : 'empty'
  const siteWork = (site: SiteKind, effect: string) => {
    const level = town[site]
    if (level >= 2) return <p className="text-xs" style={{ color: '#86efac' }}>2단계 증축 완료 (최고 단계).</p>
    if (job?.site === site) return <p className="text-xs" style={{ color: '#fde68a' }}>{level === 0 ? '건설' : '2단계 증축'} 중 — {fmt(jobLeft)} 남음.{level >= 1 ? ' 증축 중에도 1단계 기능은 그대로 이용할 수 있습니다.' : ''}</p>
    const target = (level + 1) as 1 | 2
    const cost = SITE_COSTS[site][target]
    const reason = blockReason(cost.gold, cost.ore, true)
    return (
      <div className="space-y-1">
        {level >= 1 && <p className="text-xs" style={ink}>2단계 증축: {effect}</p>}
        <CostButton testId={`${site}-${level === 0 ? 'build' : 'upgrade'}`} label={level === 0 ? '착공' : '2단계 증축'} gold={cost.gold} ore={cost.ore} disabled={!!reason} onClick={() => p.onSiteWork(site)} />
        {reason && <p className="text-[11px]" style={{ color: '#fca5a5' }} data-testid={`${site}-reason`}>{reason}</p>}
      </div>
    )
  }
  const price = town.market >= 1 ? MARKET_PRICES[town.market as 1 | 2] : null
  const cap = marketCap(town)

  return (
    <div className="gm-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.76)' }}
      onClick={e => e.target === e.currentTarget && p.onClose()}>
      <div className="gm-modal-frame gm-town-panel rounded-2xl overflow-hidden w-[min(1040px,96vw)] max-h-[94vh] overflow-y-auto"
        style={{ background: '#110c07', border: '1px solid rgba(201,162,39,0.45)' }}>
        <div className="gm-panel-header px-5 py-3 flex flex-wrap gap-3 items-center justify-between" style={{ background: 'linear-gradient(135deg, rgba(92,60,20,0.55), rgba(30,20,10,0.9))' }}>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold" style={{ color: '#f5deb3' }}>아이언홀드 마을 — 길드 외곽</h2>
            <p className="text-xs" style={{ color: 'rgba(230,215,180,0.7)' }}>대장간·보급창·장터를 세우고, 순찰대 보상으로 마을을 키워 보급로를 지켜주세요.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm font-bold" style={{ color: '#f5deb3' }} data-testid="town-wallet">
            <ResourceAmount kind="gold" amount={p.gold} iconSize={16} />
            <ResourceAmount kind="ore" amount={p.ore} iconSize={16} />
          </div>
          <button onClick={p.onClose} className="gm-button-chrome rounded-md px-3 py-1 text-sm font-bold" data-testid="town-close">길드로 돌아가기</button>
        </div>

        {/* Town strip: guild hall + three plots, composed from existing raster art */}
        <div className="gm-town-map grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-4" style={{ background: 'linear-gradient(180deg, #1b2230 0%, #2a2418 60%, #3a2c18 100%)' }}>
          <button onClick={p.onClose} className="gm-town-building relative rounded-xl overflow-hidden text-left" style={{ ...paper, minHeight: 132 }} aria-label="길드 본부로 들어가기">
            <img src={guildHallArt} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.85 }} />
            <span className="absolute left-2 bottom-2 rounded px-2 py-0.5 text-sm font-bold" style={{ background: 'rgba(0,0,0,0.65)', color: '#f5deb3' }}>길드 본부 · 입장</span>
          </button>
          <div data-smithy={smithy.status} className="contents">
            <PlotCard art={weaponRackArt} label={smithy.status === 'empty' ? '빈 부지 · 대장간' : smithy.status === 'building' ? `대장간 건설 중 ${fmt(smithyLeft)}` : '대장간'}
              status={smithy.status} progress={smithy.status === 'building' ? queuePct : undefined}
              badge={smithy.status === 'ready' && town.forgeCharges > 0 ? '연마 무기 준비됨' : undefined}>
              {smithy.status !== 'empty' && (
                <div className="absolute inset-0" style={{ background: '#1d160e', opacity: smithy.status === 'building' ? 0.6 : 1, filter: smithy.status === 'building' ? 'grayscale(0.7)' : undefined }}>
                  <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(180deg, #4b3a26, #2e2215)' }} />
                  <img src={forgeFireArt} alt="" aria-hidden="true" className="absolute" style={{ left: '8%', bottom: '12%', height: '72%', filter: 'drop-shadow(0 0 16px rgba(251,146,60,0.55))' }} />
                  <img src={weaponRackArt} alt="" aria-hidden="true" className="absolute" style={{ right: '6%', bottom: '12%', height: '64%' }} />
                </div>
              )}
            </PlotCard>
          </div>
          <PlotCard art={depotArt} status={siteStatus('depot')} progress={job?.site === 'depot' ? queuePct : undefined}
            label={town.depot === 0 ? (job?.site === 'depot' ? `보급창 건설 중 ${fmt(jobLeft)}` : '빈 부지 · 보급창') : `보급창 ${town.depot}단계${job?.site === 'depot' ? ' · 증축 중' : ''}`}
            badge={town.depot >= 1 && selected !== 'none' ? `${SUPPLY_NAMES[selected]} 준비` : undefined} />
          <PlotCard art={marketArt} status={siteStatus('market')} progress={job?.site === 'market' ? queuePct : undefined}
            label={town.market === 0 ? (job?.site === 'market' ? `장터 건설 중 ${fmt(jobLeft)}` : '빈 부지 · 장터') : `장터 ${town.market}단계${job?.site === 'market' ? ' · 증축 중' : ''}`}
            badge={town.market >= 1 ? `광석 재고 ${town.marketStock}/${cap}` : undefined} />
        </div>

        {busy && refund && (
          <div className="mx-5 mt-4 rounded-xl p-3 flex flex-wrap items-center gap-3" style={paper} data-testid="town-queue">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold" style={{ color: '#fde68a' }}>공사 중: {queueName} — {fmt(queueLeft)} 남음</p>
              <p className="text-[11px]" style={ink}>공사는 한 번에 하나만 진행됩니다. 접속하지 않아도 완공 시각이 지나면 완공됩니다.</p>
            </div>
            <button className="gm-button-muted rounded-md px-3 py-1.5 text-sm font-semibold inline-flex flex-wrap items-center gap-1" data-testid="smithy-cancel" onClick={p.onCancelBuild}>
              공사 취소 · 전액 환불 <ResourceAmount kind="gold" amount={refund.gold} iconSize={14} />{refund.ore > 0 && <ResourceAmount kind="ore" amount={refund.ore} iconSize={14} />}
            </button>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4 px-5 py-4">
          {/* Smithy */}
          <section className="rounded-xl p-3 space-y-2" style={paper} aria-label="대장간">
            <h3 className="text-sm font-bold" style={{ color: '#f5deb3' }}>대장간</h3>
            {smithy.status === 'empty' && <>
              <p className="text-xs" style={ink}>건설 {Math.round(SMITHY_BUILD_MS / 60000)}분 · 착공 시 1회 차감 · 공사 중 취소 시 전액 환불.</p>
              <CostButton testId="smithy-build" label="착공" gold={SMITHY_BUILD_COST} ore={0} disabled={!!blockReason(SMITHY_BUILD_COST, 0, true)} onClick={p.onBuild} />
              {blockReason(SMITHY_BUILD_COST, 0, true) && <p className="text-[11px]" style={{ color: '#fca5a5' }}>{blockReason(SMITHY_BUILD_COST, 0, true)}</p>}
            </>}
            {smithy.status === 'building' && <p className="text-xs" style={ink}>완공까지 {fmt(smithyLeft)} 남음.</p>}
            {smithy.status === 'ready' && <>
              <p className="text-xs" style={ink}>무기 연마: 다음 {TOWN_CONTRACT_NAME} 출정 1회 동안 순찰대 전원 기본 공격력 +{FORGE_ATK_BONUS}. 출정 순간 전투에 고정되며, 이후 장비를 바꿔도 진행 중 전투는 변하지 않습니다. 최대 1회분 보관.</p>
              <button className="gm-button-primary rounded-md px-3 py-1.5 text-sm font-bold inline-flex items-center gap-1" data-testid="smithy-forge"
                disabled={town.forgeCharges > 0 || p.gold < FORGE_COST} onClick={p.onForge}>
                {town.forgeCharges > 0 ? '연마 준비 완료' : <>무기 연마 <ResourceAmount kind="gold" amount={FORGE_COST} iconSize={14} /></>}
              </button>
            </>}
          </section>

          {/* Supply depot */}
          <section className="rounded-xl p-3 space-y-2" style={paper} aria-label="보급창" data-testid="depot-section">
            <h3 className="text-sm font-bold" style={{ color: '#f5deb3' }}>보급창{town.depot >= 1 ? ` ${town.depot}단계` : ''}</h3>
            {town.depot === 0 && <p className="text-xs" style={ink}>순찰대가 챙겨 갈 보급품을 만듭니다. 건설 {SITE_BUILD_MS / 1000}초 · 공사 중 취소 시 금화와 광석 전액 환불.</p>}
            {town.depot >= 1 && <>
              <ul className="space-y-1.5">
                {SUPPLY_KINDS.map(kind => {
                  const count = town.supplies[kind]
                  const reason = count >= SUPPLY_STOCK_CAP ? `보관 한도 ${SUPPLY_STOCK_CAP}개` : blockReason(SUPPLY_CRAFT_GOLD, SUPPLY_CRAFT_ORE, false)
                  return (
                    <li key={kind} className="rounded-lg p-2 space-y-1" style={{ background: 'rgba(0,0,0,0.25)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold" style={{ color: '#f5deb3' }}>{SUPPLY_NAMES[kind]} <span className="text-xs font-semibold" style={ink} data-testid={`supply-count-${kind}`}>보유 {count}/{SUPPLY_STOCK_CAP}</span></span>
                        <CostButton testId={`craft-${kind}`} label="제작" gold={SUPPLY_CRAFT_GOLD} ore={SUPPLY_CRAFT_ORE} disabled={!!reason} onClick={() => p.onCraft(kind)} />
                      </div>
                      <p className="text-[11px]" style={ink}>{describeSupplyEffect(kind, depotLevel)}</p>
                      {reason && <p className="text-[11px]" style={{ color: '#fca5a5' }}>{reason}</p>}
                    </li>
                  )
                })}
              </ul>
              <div role="radiogroup" aria-label="다음 출정 보급 선택" className="flex flex-wrap gap-1.5">
                {(['none', ...SUPPLY_KINDS] as SupplySelection[]).map(kind => {
                  const on = selected === kind
                  const disabled = kind !== 'none' && town.supplies[kind] < 1
                  return (
                    <button key={kind} role="radio" aria-checked={on} disabled={disabled} data-testid={`select-${kind}`} onClick={() => p.onSelectSupply(kind)}
                      className="rounded-md px-2.5 py-1 text-xs font-semibold"
                      style={{ border: `1px solid ${on ? 'rgba(250,204,21,0.8)' : 'rgba(201,162,39,0.25)'}`, background: on ? 'rgba(120,80,20,0.4)' : 'transparent', color: '#f5deb3', opacity: disabled ? 0.45 : 1 }}>
                      {kind === 'none' ? '보급 없이' : SUPPLY_NAMES[kind]}
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px]" style={{ color: 'rgba(230,215,180,0.7)' }}>출정 1회에 보급품 1개. 출정이 받아들여질 때만 1개 소모되며, 귀환 후 돌려받지 않습니다.</p>
            </>}
            {siteWork('depot', `응급 약낭 +${MEDKIT_HEAL[1]}→+${MEDKIT_HEAL[2]}, 방호 장구 방어 +${GUARD_DEF[1]}→+${GUARD_DEF[2]}`)}
          </section>

          {/* Market */}
          <section className="rounded-xl p-3 space-y-2" style={paper} aria-label="장터" data-testid="market-section">
            <h3 className="text-sm font-bold" style={{ color: '#f5deb3' }}>장터{town.market >= 1 ? ` ${town.market}단계` : ''}</h3>
            {town.market === 0 && <p className="text-xs" style={ink}>마력 광석을 사고팝니다. 건설 {SITE_BUILD_MS / 1000}초 · 개장 시 광석 재고 1개.</p>}
            {price && <>
              <p className="text-xs" style={ink} data-testid="market-stock">광석 재고 {town.marketStock}/{cap} · 순찰대가 귀환할 때마다 1개 입고 (시간이 지나도 채워지지 않음).</p>
              <div className="flex flex-wrap gap-1.5">
                <button className="gm-button-primary rounded-md px-3 py-1.5 text-sm font-bold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed" data-testid="market-buy"
                  disabled={town.marketStock < 1 || p.gold < price.buy} onClick={() => p.onTrade('buy')}>
                  광석 1개 구입 <ResourceAmount kind="gold" amount={price.buy} iconSize={14} />
                </button>
                <button className="gm-button-muted rounded-md px-3 py-1.5 text-sm font-semibold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed" data-testid="market-sell"
                  disabled={town.marketStock >= cap || p.ore < 1} onClick={() => p.onTrade('sell')}>
                  광석 1개 판매 <ResourceAmount kind="gold" amount={price.sell} prefix="+" iconSize={14} />
                </button>
              </div>
              {town.marketStock < 1 && <p className="text-[11px]" style={{ color: '#fca5a5' }}>재고 없음 — 다음 순찰 귀환 때 1개 들어옵니다.</p>}
              {town.marketStock >= cap && <p className="text-[11px]" style={{ color: '#fca5a5' }}>진열대가 가득 차 지금은 팔 수 없습니다.</p>}
              {p.ore < 1 && town.marketStock < cap && <p className="text-[11px]" style={{ color: '#fca5a5' }}>판매할 마력 광석이 없습니다.</p>}
            </>}
            {siteWork('market', `재고 한도 ${MARKET_PRICES[1].cap}→${MARKET_PRICES[2].cap}, 구입 ${MARKET_PRICES[1].buy}→${MARKET_PRICES[2].buy}G, 판매 ${MARKET_PRICES[1].sell}→${MARKET_PRICES[2].sell}G`)}
          </section>

          {/* Contract */}
          <section className="rounded-xl p-3 space-y-2" style={paper} aria-label={TOWN_CONTRACT_NAME}>
            <h3 className="text-sm font-bold" style={{ color: '#f5deb3' }}>계약: {TOWN_CONTRACT_NAME}</h3>
            <p className="text-xs" style={ink}>
              {Math.round(TOWN_CONTRACT_MS / 60000)}분 · 도적 3인과 실제 자동 전투 · 성공 시 보상 {TOWN_CONTRACT_REWARD_GOLD}G(급여 차감) · 명성 +{TOWN_CONTRACT_REWARD_FAME} · 마력 광석 +{TOWN_CONTRACT_REWARD_ORE}. 실패 시 명성 -1.
              훈련 순찰이라 사망은 없으며 전투불능은 부상으로 귀환합니다.
            </p>
            {dispatch ? (
              <div className="space-y-2" data-testid="town-dispatch">
                <div className="flex gap-1">{partyIds.map(id => { const m = mercs.find(x => x.id === id); return m ? <MercAvatar key={id} m={m} size={44} /> : null })}</div>
                <p className="text-sm font-bold" style={{ color: now >= dispatch.completesAt ? '#86efac' : '#fde68a' }}>
                  {now >= dispatch.completesAt ? '귀환 정산 중…' : `귀환까지 ${fmt(dispatch.completesAt - now)}`}{dispatch.forged ? ' · 연마 무기' : ''}
                </p>
                <p className="text-[11px]" style={ink} data-testid="dispatch-supply">휴대 보급: {describeDispatchSupply(dispatch.supply)}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button className="gm-button-chrome rounded-md px-3 py-1 text-sm font-bold" data-testid="town-watch" onClick={() => p.onWatch('live')}>전투 관전</button>
                  <button className="gm-button-muted rounded-md px-3 py-1 text-sm font-semibold inline-flex items-center gap-1" data-testid="town-instant"
                    disabled={p.crystals < 1 || now >= dispatch.completesAt} onClick={p.onInstant}>즉시 완료 <ResourceAmount kind="crystal" amount={1} iconSize={14} /></button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs" style={{ color: 'rgba(230,215,180,0.7)' }}>순찰대 {TOWN_CONTRACT_MIN_PARTY}~{TOWN_CONTRACT_MAX_PARTY}명 선택 (대기 중 · 컨디션 {TOWN_CONTRACT_MIN_CONDITION} 이상). 출정 즉시 다른 계약·원정에서 제외됩니다.{town.forgeCharges > 0 ? ' 연마 무기가 이번 출정에 사용됩니다.' : ''}</p>
                <p className="text-[11px]" style={{ color: '#fde68a' }} data-testid="launch-supply">
                  이번 출정 보급: {selected !== 'none' && town.depot >= 1 && town.supplies[selected] > 0
                    ? `${SUPPLY_NAMES[selected]} ${depotLevel}단계 (${selected === 'medkit' ? `+${supplyStrength(selected, depotLevel)} 치료` : `방어 +${supplyStrength(selected, depotLevel)}`})`
                    : '없음'}
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="순찰대 선택">
                  {eligible.length === 0 && <span className="text-xs opacity-70" style={ink}>출정 가능한 용병이 없습니다.</span>}
                  {eligible.map(m => {
                    const on = pickedValid.includes(m.id)
                    return (
                      <button key={m.id} onClick={() => toggle(m.id)} aria-pressed={on} data-merc={m.id}
                        className="rounded-lg p-1 flex flex-col items-center text-[11px]"
                        style={{ border: `1px solid ${on ? 'rgba(250,204,21,0.8)' : 'rgba(201,162,39,0.2)'}`, background: on ? 'rgba(120,80,20,0.35)' : 'transparent', color: '#f5deb3', width: 70 }}>
                        <MercAvatar m={m} size={44} />
                        <span className="max-w-full text-center" style={{ overflowWrap: 'anywhere' }}>{m.name}</span>
                        <span className="opacity-70">{m.class} · {m.condition}</span>
                      </button>
                    )
                  })}
                </div>
                <button className="gm-button-primary rounded-md px-3 py-1.5 text-sm font-bold" data-testid="town-launch"
                  disabled={pickedValid.length < TOWN_CONTRACT_MIN_PARTY}
                  onClick={() => { p.onLaunch(pickedValid); setPicked([]) }}>순찰 출정 ({pickedValid.length}명)</button>
              </>
            )}
          </section>
        </div>

        {latest && (
          <section className="mx-5 mb-4 rounded-xl p-3" style={paper} aria-label="최근 귀환 보고" data-testid="town-report">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <h3 className="text-sm font-bold" style={{ color: latest.outcome === 'win' ? '#86efac' : '#fca5a5' }}>최근 귀환 보고 — {latest.outcome === 'win' ? '성공' : '실패'}{latest.instant ? ' (수정 즉시 완료)' : ''}</h3>
              {latest.replay && <button className="gm-button-muted rounded-md px-2.5 py-1 text-xs font-semibold" data-testid="town-replay" onClick={() => p.onWatch('replay')}>전투 다시 보기</button>}
            </div>
            <ul className="mt-1 space-y-0.5 text-xs" style={{ color: '#e8d9b8', overflowWrap: 'anywhere' }}>{latest.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </section>
        )}
        {town.log.length > 0 && (
          <details className="mx-5 mb-4 text-xs" style={{ color: 'rgba(230,215,180,0.75)' }}>
            <summary className="cursor-pointer">마을 기록 ({town.log.length})</summary>
            <ul className="mt-1 space-y-0.5" style={{ overflowWrap: 'anywhere' }}>{[...town.log].reverse().map((l, i) => <li key={i}>{l}</li>)}</ul>
          </details>
        )}
      </div>
    </div>
  )
}
