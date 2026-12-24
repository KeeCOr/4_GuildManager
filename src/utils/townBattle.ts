// Town smithy + supply depot + market + automatic-combat contract.
// State schema v2 (v1 saves migrate cleanly). Battle engine v2 = v1 + optional frozen supply; v1 dispatches replay unchanged.
// Pure state/battle/settlement logic. React only renders and bridges this module.
import type { Mercenary, MercenaryClass } from '../types'
import { MISSION_PAY_PER_DAY } from '../constants'
import { eqAtk, totalSurv } from './power'

export const TOWN_STATE_VERSION = 2
export const TOWN_ENGINE_V1 = 1
export const TOWN_ENGINE_VERSION = 2
export const SMITHY_BUILD_COST = 120
export const SMITHY_BUILD_MS = 2 * 60 * 1000
export const FORGE_COST = 40
export const FORGE_ATK_BONUS = 6
export const TOWN_CONTRACT_ID = 'town_supply_patrol'
export const TOWN_CONTRACT_NAME = '보급로 순찰 훈련'
export const TOWN_CONTRACT_MS = 5 * 60 * 1000
export const TOWN_CONTRACT_REWARD_GOLD = 150
export const TOWN_CONTRACT_REWARD_FAME = 3
export const TOWN_CONTRACT_REWARD_ORE = 2
export const TOWN_CONTRACT_FAIL_FAME = 1
export const TOWN_CONTRACT_MIN_PARTY = 2
export const TOWN_CONTRACT_MAX_PARTY = 3
export const TOWN_CONTRACT_MIN_CONDITION = 20
export const TOWN_MAX_ROUNDS = 40
export const TOWN_MAX_EVENTS = 400
export const TOWN_MAX_HISTORY = 8
export const TOWN_MAX_LOG = 30
export const DOWNED_HP = 10
export const DOWNED_CONDITION_CAP = 45
const MAX_DISPATCH_MS = 24 * 60 * 60 * 1000

// ── Supply depot / market tables (exact values are mirrored in the GDD) ───
export type SiteKind = 'depot' | 'market'
export type SupplyKind = 'medkit' | 'guard'
export type SupplySelection = SupplyKind | 'none'
export const SITE_NAMES: Record<SiteKind, string> = { depot: '보급창', market: '장터' }
export const SUPPLY_NAMES: Record<SupplyKind, string> = { medkit: '응급 약낭', guard: '방호 장구' }
export const SITE_BUILD_MS = 60 * 1000
/** Cost to reach level 1 (build) and level 2 (upgrade). Construction takes SITE_BUILD_MS either way. */
export const SITE_COSTS: Record<SiteKind, Record<1 | 2, { gold: number; ore: number }>> = {
  depot: { 1: { gold: 80, ore: 1 }, 2: { gold: 150, ore: 3 } },
  market: { 1: { gold: 100, ore: 1 }, 2: { gold: 150, ore: 3 } },
}
export const SUPPLY_CRAFT_GOLD = 15
export const SUPPLY_CRAFT_ORE = 1
export const SUPPLY_STOCK_CAP = 3
export const MEDKIT_THRESHOLD = 0.4
export const MEDKIT_HEAL: Record<1 | 2, number> = { 1: 30, 2: 45 }
export const GUARD_DEF: Record<1 | 2, number> = { 1: 4, 2: 6 }
export const MARKET_PRICES: Record<1 | 2, { buy: number; sell: number; cap: number }> = {
  1: { buy: 45, sell: 20, cap: 3 },
  2: { buy: 40, sell: 22, cap: 5 },
}
export const MARKET_OPENING_STOCK = 1
export const MARKET_RESTOCK_PER_PATROL = 1

export type SmithyStatus = 'empty' | 'building' | 'ready'
export interface SmithyState { status: SmithyStatus; startedAt: number | null; completesAt: number | null }
export type SiteLevel = 0 | 1 | 2
/** The single shared construction job for depot/market (smithy keeps its legacy status but shares the queue). */
export interface SiteJob { site: SiteKind; targetLevel: 1 | 2; startedAt: number; completesAt: number; paidGold: number; paidOre: number }
/** Frozen at launch: later upgrades/selection changes never touch an in-flight battle. */
export interface DispatchSupply { kind: SupplyKind; level: 1 | 2; amount: number }

export interface BattleUnitSnapshot {
  id: string
  name: string
  side: 'party' | 'enemy'
  class: MercenaryClass
  race: string
  gender: string
  maxHp: number
  hp: number
  atk: number
  def: number
}

export interface TownDispatch {
  dispatchId: string
  contractId: string
  engineVersion: number
  seed: number
  launchedAt: number
  completesAt: number
  forged: boolean
  units: BattleUnitSnapshot[]   // frozen party + enemies at launch
  supply?: DispatchSupply | null // engine v2 only
}

export interface TownReceipt {
  dispatchId: string
  outcome: 'win' | 'fail'
  settledAt: number
  instant: boolean
  goldDelta: number
  fameDelta: number
  oreDelta: number
  lines: string[]
  replay: TownDispatch | null    // only the newest receipt keeps a replayable snapshot
}

export interface TownState {
  version: number
  smithy: SmithyState
  forgeCharges: number           // 0 or 1 prepared weapon honing, consumed at launch
  depot: SiteLevel
  market: SiteLevel
  job: SiteJob | null
  supplies: Record<SupplyKind, number>
  selectedSupply: SupplySelection
  marketStock: number            // ore the market can sell; refilled only by patrol settlement or player sales
  dispatch: TownDispatch | null
  history: TownReceipt[]
  log: string[]
}

export type BattleEventType = 'attack' | 'guard' | 'heal' | 'supply' | 'down' | 'end'
export interface BattleEvent {
  seq: number
  round: number
  type: BattleEventType
  actor: string
  target: string | null
  amount: number
  hpAfter: number | null
  reason: string
}
export interface BattleResult {
  outcome: 'win' | 'fail'
  endReason: 'enemies_routed' | 'party_down' | 'round_limit'
  rounds: number
  events: BattleEvent[]
  finalHp: Record<string, number>
}

export const createTownState = (): TownState => ({
  version: TOWN_STATE_VERSION,
  smithy: { status: 'empty', startedAt: null, completesAt: null },
  forgeCharges: 0,
  depot: 0,
  market: 0,
  job: null,
  supplies: { medkit: 0, guard: 0 },
  selectedSupply: 'none',
  marketStock: 0,
  dispatch: null,
  history: [],
  log: [],
})

const pushLog = (town: TownState, line: string): TownState => ({ ...town, log: [...town.log, line].slice(-TOWN_MAX_LOG) })

export type TownActionResult = { ok: true; town: TownState; goldDelta: number; oreDelta: number; message: string } | { ok: false; message: string }
export interface TownWallet { gold: number; ore: number }
const okResult = (town: TownState, goldDelta: number, oreDelta: number, message: string): TownActionResult => ({ ok: true, town, goldDelta, oreDelta, message })
export const ORE_SOURCE_HINT = `보급로 순찰 성공 시 +${TOWN_CONTRACT_REWARD_ORE}, 불 속성·함정 계약에서도 획득`

// ── Construction (one shared queue: smithy build or depot/market build/upgrade) ──
export function refreshTown(town: TownState, now: number): TownState {
  let next = town
  const s = next.smithy
  if (s.status === 'building' && s.completesAt !== null && s.completesAt <= now) {
    next = pushLog({ ...next, smithy: { ...s, status: 'ready' } }, '대장간 건설이 완료되었습니다.')
  }
  const j = next.job
  if (j && j.completesAt <= now) {
    const opened = j.site === 'market' && j.targetLevel === 1
    next = pushLog({ ...next, [j.site]: j.targetLevel, job: null, marketStock: opened ? MARKET_OPENING_STOCK : next.marketStock },
      `${SITE_NAMES[j.site]} ${j.targetLevel === 1 ? '건설' : '2단계 증축'}이 완료되었습니다.`)
  }
  return next
}

export const isConstructionBusy = (town: TownState): boolean => town.smithy.status === 'building' || town.job !== null
const BUSY_MESSAGE = '다른 공사가 진행 중입니다. 공사는 한 번에 하나씩만 가능합니다.'

export function startSmithyBuild(town: TownState, gold: number, now: number): TownActionResult {
  if (town.smithy.status !== 'empty') return { ok: false, message: '이미 대장간 부지가 사용 중입니다.' }
  if (isConstructionBusy(town)) return { ok: false, message: BUSY_MESSAGE }
  if (gold < SMITHY_BUILD_COST) return { ok: false, message: `금화 부족 — 대장간 건설에 ${SMITHY_BUILD_COST}G 필요` }
  const next = pushLog({ ...town, smithy: { status: 'building', startedAt: now, completesAt: now + SMITHY_BUILD_MS } }, `대장간 착공 (-${SMITHY_BUILD_COST}G)`)
  return okResult(next, -SMITHY_BUILD_COST, 0, '대장간 착공')
}

export function cancelSmithyBuild(town: TownState, now: number): TownActionResult {
  if (town.smithy.status !== 'building') return { ok: false, message: '취소할 공사가 없습니다.' }
  if (town.smithy.completesAt !== null && town.smithy.completesAt <= now) return { ok: false, message: '이미 완공된 공사는 취소할 수 없습니다.' }
  const next = pushLog({ ...town, smithy: { status: 'empty', startedAt: null, completesAt: null } }, `대장간 공사 취소 (+${SMITHY_BUILD_COST}G 전액 환불)`)
  return okResult(next, SMITHY_BUILD_COST, 0, '공사 취소, 전액 환불')
}

/** Depot/market build (level 0→1) or upgrade (1→2). Level-1 services keep working during an upgrade. */
export function startSiteWork(town: TownState, site: SiteKind, wallet: TownWallet, now: number): TownActionResult {
  const level = town[site]
  if (level >= 2) return { ok: false, message: `${SITE_NAMES[site]}은(는) 이미 최고 단계입니다.` }
  if (isConstructionBusy(town)) return { ok: false, message: BUSY_MESSAGE }
  const targetLevel = (level + 1) as 1 | 2
  const cost = SITE_COSTS[site][targetLevel]
  if (wallet.gold < cost.gold) return { ok: false, message: `금화 부족 — ${cost.gold}G 필요` }
  if (wallet.ore < cost.ore) return { ok: false, message: `마력 광석 부족 — ${cost.ore}개 필요 (${ORE_SOURCE_HINT})` }
  const job: SiteJob = { site, targetLevel, startedAt: now, completesAt: now + SITE_BUILD_MS, paidGold: cost.gold, paidOre: cost.ore }
  const verb = targetLevel === 1 ? '착공' : '2단계 증축 착공'
  return okResult(pushLog({ ...town, job }, `${SITE_NAMES[site]} ${verb} (-${cost.gold}G, 광석 -${cost.ore})`), -cost.gold, -cost.ore, `${SITE_NAMES[site]} ${verb}`)
}

/** Cancels whatever occupies the shared queue and refunds exactly what was paid; a repeat call finds nothing to refund. */
export function cancelConstruction(town: TownState, now: number): TownActionResult {
  if (town.smithy.status === 'building') return cancelSmithyBuild(town, now)
  const j = town.job
  if (!j) return { ok: false, message: '취소할 공사가 없습니다.' }
  if (j.completesAt <= now) return { ok: false, message: '이미 완공된 공사는 취소할 수 없습니다.' }
  const next = pushLog({ ...town, job: null }, `${SITE_NAMES[j.site]} 공사 취소 (+${j.paidGold}G, 광석 +${j.paidOre} 전액 환불)`)
  return okResult(next, j.paidGold, j.paidOre, '공사 취소, 전액 환불')
}

// ── Supply crafting / selection ───────────────────────────────────────────
export function craftSupply(town: TownState, kind: SupplyKind, wallet: TownWallet): TownActionResult {
  if (town.depot < 1) return { ok: false, message: '보급창 완공 후 제작할 수 있습니다.' }
  if (town.supplies[kind] >= SUPPLY_STOCK_CAP) return { ok: false, message: `${SUPPLY_NAMES[kind]} 보관 한도(${SUPPLY_STOCK_CAP}개)에 도달했습니다.` }
  if (wallet.gold < SUPPLY_CRAFT_GOLD) return { ok: false, message: `금화 부족 — ${SUPPLY_CRAFT_GOLD}G 필요` }
  if (wallet.ore < SUPPLY_CRAFT_ORE) return { ok: false, message: `마력 광석 부족 — ${SUPPLY_CRAFT_ORE}개 필요 (${ORE_SOURCE_HINT})` }
  const next = pushLog({ ...town, supplies: { ...town.supplies, [kind]: town.supplies[kind] + 1 } }, `${SUPPLY_NAMES[kind]} 제작 (-${SUPPLY_CRAFT_GOLD}G, 광석 -${SUPPLY_CRAFT_ORE})`)
  return okResult(next, -SUPPLY_CRAFT_GOLD, -SUPPLY_CRAFT_ORE, `${SUPPLY_NAMES[kind]} 제작 완료`)
}

export function selectSupply(town: TownState, kind: SupplySelection): TownActionResult {
  if (kind !== 'none' && town.supplies[kind] < 1) return { ok: false, message: `${SUPPLY_NAMES[kind]} 재고가 없습니다.` }
  return okResult({ ...town, selectedSupply: kind }, 0, 0, kind === 'none' ? '보급 없이 출정하도록 설정' : `다음 출정 보급: ${SUPPLY_NAMES[kind]}`)
}

export const supplyStrength = (kind: SupplyKind, level: 1 | 2): number => kind === 'medkit' ? MEDKIT_HEAL[level] : GUARD_DEF[level]

// ── Market (ore only; buy price is always above sell price, so no gold minting) ──
export const marketCap = (town: TownState): number => town.market >= 1 ? MARKET_PRICES[town.market as 1 | 2].cap : 0

export function tradeOre(town: TownState, side: 'buy' | 'sell', wallet: TownWallet): TownActionResult {
  if (town.market < 1) return { ok: false, message: '장터 완공 후 거래할 수 있습니다.' }
  const price = MARKET_PRICES[town.market as 1 | 2]
  if (side === 'buy') {
    if (town.marketStock < 1) return { ok: false, message: '장터에 광석 재고가 없습니다. 순찰대가 귀환하면 1개 들어옵니다.' }
    if (wallet.gold < price.buy) return { ok: false, message: `금화 부족 — ${price.buy}G 필요` }
    return okResult(pushLog({ ...town, marketStock: town.marketStock - 1 }, `장터에서 마력 광석 구입 (-${price.buy}G)`), -price.buy, 1, '마력 광석 1개 구입')
  }
  if (town.marketStock >= price.cap) return { ok: false, message: `장터 광석 진열대가 가득 찼습니다 (최대 ${price.cap}개).` }
  if (wallet.ore < 1) return { ok: false, message: '판매할 마력 광석이 없습니다.' }
  return okResult(pushLog({ ...town, marketStock: town.marketStock + 1 }, `장터에 마력 광석 판매 (+${price.sell}G)`), price.sell, -1, '마력 광석 1개 판매')
}

export function buyForge(town: TownState, gold: number): TownActionResult {
  if (town.smithy.status !== 'ready') return { ok: false, message: '대장간 완공 후 사용할 수 있습니다.' }
  if (town.forgeCharges >= 1) return { ok: false, message: '이미 다음 출정용 무기 연마가 준비되어 있습니다.' }
  if (gold < FORGE_COST) return { ok: false, message: `금화 부족 — 무기 연마에 ${FORGE_COST}G 필요` }
  const next = pushLog({ ...town, forgeCharges: 1 }, `무기 연마 준비 (-${FORGE_COST}G, 다음 순찰 공격력 +${FORGE_ATK_BONUS})`)
  return okResult(next, -FORGE_COST, 0, '무기 연마 준비 완료')
}

// ── Party / snapshot ──────────────────────────────────────────────────────
export function canJoinTownContract(m: Mercenary, deployedIds: ReadonlySet<string>): boolean {
  return m.status === '대기중' && !deployedIds.has(m.id) && m.condition >= TOWN_CONTRACT_MIN_CONDITION && m.hp > 0
}

export function snapshotMerc(m: Mercenary, forged: boolean): BattleUnitSnapshot {
  const surv = m.stats.생존율 + totalSurv(m)
  const maxHp = Math.round(60 + surv + m.level * 3)
  const hpRatio = Math.max(0.1, Math.min(1, m.hp / 100))
  const baseAtk = m.stats.공격력 + eqAtk(m) + (forged ? FORGE_ATK_BONUS : 0)
  return {
    id: m.id, name: m.name, side: 'party', class: m.class, race: m.race, gender: m.traits.gender,
    maxHp, hp: Math.max(1, Math.round(maxHp * hpRatio)),
    atk: Math.max(1, Math.round(baseAtk * (0.6 + 0.4 * m.condition / 100))),
    def: Math.round(surv / 5) + (m.class === '전사' ? 4 : 0),
  }
}

export const TOWN_ENEMIES: readonly BattleUnitSnapshot[] = [
  { id: 'e1', name: '도적 돌격병', side: 'enemy', class: '전사', race: '인간', gender: '남', maxHp: 150, hp: 150, atk: 26, def: 6 },
  { id: 'e2', name: '도적 사수', side: 'enemy', class: '궁수', race: '인간', gender: '여', maxHp: 110, hp: 110, atk: 28, def: 3 },
  { id: 'e3', name: '도적 두목', side: 'enemy', class: '도적', race: '인간', gender: '남', maxHp: 190, hp: 190, atk: 31, def: 8 },
]

export type LaunchResult = { ok: true; town: TownState; dispatch: TownDispatch } | { ok: false; message: string }

export function launchTownContract(town: TownState, mercs: Mercenary[], ids: string[], deployedIds: ReadonlySet<string>, now: number, seed: number, dispatchId: string): LaunchResult {
  if (town.dispatch) return { ok: false, message: '이미 순찰대가 출정 중입니다.' }
  const unique = [...new Set(ids)]
  if (unique.length < TOWN_CONTRACT_MIN_PARTY || unique.length > TOWN_CONTRACT_MAX_PARTY) return { ok: false, message: `순찰대는 ${TOWN_CONTRACT_MIN_PARTY}~${TOWN_CONTRACT_MAX_PARTY}명이어야 합니다.` }
  const party = unique.map(id => mercs.find(m => m.id === id))
  if (party.some(m => !m || !canJoinTownContract(m, deployedIds))) return { ok: false, message: '대기 중이고 컨디션 20 이상인 용병만 출정할 수 있습니다.' }
  const forged = town.forgeCharges > 0
  const sel = town.selectedSupply
  const level: 1 | 2 = town.depot >= 2 ? 2 : 1
  const supply: DispatchSupply | null = sel !== 'none' && town.depot >= 1 && town.supplies[sel] > 0 ? { kind: sel, level, amount: supplyStrength(sel, level) } : null
  const dispatch: TownDispatch = {
    dispatchId, contractId: TOWN_CONTRACT_ID, engineVersion: TOWN_ENGINE_VERSION, seed: seed >>> 0,
    launchedAt: now, completesAt: now + TOWN_CONTRACT_MS, forged,
    units: [...(party as Mercenary[]).map(m => snapshotMerc(m, forged)), ...TOWN_ENEMIES.map(e => ({ ...e }))],
    supply,
  }
  const supplies = supply ? { ...town.supplies, [supply.kind]: town.supplies[supply.kind] - 1 } : town.supplies
  const selectedSupply: SupplySelection = supply && supplies[supply.kind] < 1 ? 'none' : sel
  const tags = [forged ? '연마 무기' : '', supply ? SUPPLY_NAMES[supply.kind] : ''].filter(Boolean).join(', ')
  const next = pushLog({ ...town, forgeCharges: forged ? 0 : town.forgeCharges, supplies, selectedSupply, dispatch }, `${TOWN_CONTRACT_NAME} 출정 (${party.length}명${tags ? ', ' + tags : ''})`)
  return { ok: true, town: next, dispatch }
}

// ── Deterministic battle ──────────────────────────────────────────────────
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const GUARD_THRESHOLD = 0.6
const GUARD_COOLDOWN = 3
const HEAL_THRESHOLD = 0.5
const HEAL_COOLDOWN = 2

/** Supplies never consume RNG, so an engine-v2 battle without supply is identical to engine v1 (v1 dispatches never carry one). */
export function simulateTownBattle(d: Pick<TownDispatch, 'units' | 'seed'> & { supply?: DispatchSupply | null }): BattleResult {
  const rng = mulberry32(d.seed)
  const units = d.units.map(u => ({ ...u }))
  const party = units.filter(u => u.side === 'party')
  const enemies = units.filter(u => u.side === 'enemy')
  const cd: Record<string, number> = {}
  let guard: { by: string; ward: string } | null = null
  const events: BattleEvent[] = []
  const emit = (e: Omit<BattleEvent, 'seq'>) => { if (events.length < TOWN_MAX_EVENTS - 1) events.push({ ...e, seq: events.length }) }
  const alive = (list: typeof units) => list.filter(u => u.hp > 0)
  const ratio = (u: { hp: number; maxHp: number }) => u.hp / u.maxHp
  const supply = d.supply ?? null
  let medkitReady = supply?.kind === 'medkit'
  if (supply?.kind === 'guard') {
    for (const u of party) u.def += supply.amount
    emit({ round: 0, type: 'supply', actor: 'guard', target: null, amount: supply.amount, hpAfter: null, reason: 'guard_kit' })
  }
  const tryMedkit = (round: number) => {
    if (!medkitReady || !supply) return
    const hurt = alive(party).filter(a => ratio(a) < MEDKIT_THRESHOLD).sort((a, b) => ratio(a) - ratio(b) || a.id.localeCompare(b.id))[0]
    if (!hurt) return
    medkitReady = false
    const amount = Math.min(hurt.maxHp - hurt.hp, supply.amount)
    hurt.hp += amount
    emit({ round, type: 'supply', actor: 'medkit', target: hurt.id, amount, hpAfter: hurt.hp, reason: 'medkit_below_40' })
  }
  const strike = (round: number, actor: typeof units[0], target: typeof units[0], mult: number) => {
    let victim = target
    let reduce = 1
    if (actor.side === 'enemy' && guard && guard.ward === target.id) {
      const guardian = units.find(u => u.id === guard!.by && u.hp > 0)
      if (guardian) { victim = guardian; reduce = 0.5 }
    }
    const variance = 0.85 + rng() * 0.3
    const dmg = Math.max(1, Math.round((actor.atk * mult * variance - victim.def * 0.5) * reduce))
    victim.hp = Math.max(0, victim.hp - dmg)
    emit({ round, type: 'attack', actor: actor.id, target: victim.id, amount: dmg, hpAfter: victim.hp, reason: victim !== target ? `guarded:${target.id}` : 'basic' })
    if (victim.hp === 0) {
      emit({ round, type: 'down', actor: victim.id, target: null, amount: 0, hpAfter: 0, reason: victim.side === 'party' ? 'knocked_out' : 'routed' })
      if (guard && (guard.by === victim.id || guard.ward === victim.id)) guard = null
    }
    if (victim.side === 'party') tryMedkit(round)
  }
  let round = 0
  let endReason: BattleResult['endReason'] = 'round_limit'
  while (round < TOWN_MAX_ROUNDS) {
    round++
    for (const actor of [...party, ...enemies]) {
      if (actor.hp <= 0) continue
      const foes = alive(actor.side === 'party' ? enemies : party)
      if (foes.length === 0) break
      for (const k of Object.keys(cd)) if (k.startsWith(actor.id + ':') && cd[k] > 0) cd[k]--
      if (actor.side === 'party') {
        if (guard && guard.by === actor.id) guard = null // guard lasts until the guardian's next turn
        const allies = alive(party).filter(a => a.id !== actor.id)
        if (actor.class === '성직자' && !(cd[actor.id + ':heal'] > 0)) {
          const hurt = alive(party).filter(a => ratio(a) < HEAL_THRESHOLD).sort((a, b) => ratio(a) - ratio(b) || a.id.localeCompare(b.id))[0]
          if (hurt) {
            const amount = Math.min(hurt.maxHp - hurt.hp, Math.round(12 + actor.atk * 0.6))
            hurt.hp += amount
            cd[actor.id + ':heal'] = HEAL_COOLDOWN
            emit({ round, type: 'heal', actor: actor.id, target: hurt.id, amount, hpAfter: hurt.hp, reason: 'lowest_hp_below_50' })
            continue
          }
        }
        if (actor.class === '전사' && !(cd[actor.id + ':guard'] > 0)) {
          const ward = allies.filter(a => ratio(a) < GUARD_THRESHOLD).sort((a, b) => ratio(a) - ratio(b) || a.id.localeCompare(b.id))[0]
          if (ward) {
            guard = { by: actor.id, ward: ward.id }
            cd[actor.id + ':guard'] = GUARD_COOLDOWN
            emit({ round, type: 'guard', actor: actor.id, target: ward.id, amount: 0, hpAfter: null, reason: 'protect_below_60' })
            continue
          }
        }
        const target = actor.class === '궁수'
          ? [...foes].sort((a, b) => a.hp - b.hp || a.id.localeCompare(b.id))[0]
          : foes[0]
        strike(round, actor, target, actor.class === '성직자' ? 0.6 : 1)
      } else {
        const target = foes[Math.floor(rng() * foes.length)]
        strike(round, actor, target, 1)
      }
    }
    if (alive(enemies).length === 0) { endReason = 'enemies_routed'; break }
    if (alive(party).length === 0) { endReason = 'party_down'; break }
  }
  const outcome = endReason === 'enemies_routed' ? 'win' : 'fail'
  events.push({ seq: events.length, round, type: 'end', actor: outcome, target: null, amount: 0, hpAfter: null, reason: endReason })
  return { outcome, endReason, rounds: round, events, finalHp: Object.fromEntries(units.map(u => [u.id, u.hp])) }
}

/** Presentation-only: events the viewer may reveal before completion, proportional to elapsed real time. */
export function revealedEventCount(total: number, d: Pick<TownDispatch, 'launchedAt' | 'completesAt'>, now: number): number {
  if (now >= d.completesAt) return total
  const span = Math.max(1, d.completesAt - d.launchedAt)
  return Math.max(0, Math.min(total - 1, Math.floor(total * (now - d.launchedAt) / span)))
}

// ── Settlement (exactly once per dispatchId) ──────────────────────────────
export interface MercSettlement { id: string; hp: number; condition: number; status: '대기중' | '부상'; morale: number; favorability: number }
export interface TownSettlement {
  town: TownState
  receipt: TownReceipt
  mercUpdates: MercSettlement[]
  goldDelta: number
  fameDelta: number
  oreDelta: number
  result: BattleResult
}

export function isTownDispatchDue(town: TownState, now: number): boolean {
  return !!town.dispatch && town.dispatch.completesAt <= now
}

/** Returns null when nothing is due or this dispatch was already settled. `instant` = paid crystal completion. */
export function settleTownDispatch(town: TownState, mercs: Mercenary[], now: number, instant = false): TownSettlement | null {
  const d = town.dispatch
  if (!d) return null
  if (!instant && d.completesAt > now) return null
  if (town.history.some(r => r.dispatchId === d.dispatchId)) return { ...emptySettlement(town, d), town: { ...town, dispatch: null } }
  const result = simulateTownBattle(d)
  const partyUnits = d.units.filter(u => u.side === 'party')
  const win = result.outcome === 'win'
  const lines: string[] = [win ? `✅ [${TOWN_CONTRACT_NAME}] 도적단 격퇴 (${result.rounds}라운드)` : `❌ [${TOWN_CONTRACT_NAME}] ${result.endReason === 'round_limit' ? '제한 라운드 내 격퇴 실패' : '순찰대 전원 전투불능'} — 철수`]
  const mercUpdates: MercSettlement[] = []
  let wages = 0
  for (const u of partyUnits) {
    const m = mercs.find(x => x.id === u.id)
    if (!m || m.status !== '파견중') continue // never touch dead/soul, dismissed or unrelated mercs
    const finalHp = result.finalHp[u.id] ?? 0
    const downed = finalHp <= 0
    const drain = win ? 8 : 12
    const condition = Math.max(0, m.condition - drain)
    const hp = downed ? Math.min(m.hp, DOWNED_HP) : Math.min(m.hp, Math.max(DOWNED_HP, Math.round(100 * finalHp / u.maxHp)))
    mercUpdates.push({
      id: m.id, hp, status: downed ? '부상' : '대기중',
      condition: downed ? Math.min(condition, DOWNED_CONDITION_CAP) : condition,
      morale: Math.max(0, Math.min(100, (m.morale ?? 70) + (win ? 5 : -5))),
      favorability: Math.max(0, Math.min(100, m.favorability + (win ? 2 : -2))),
    })
    wages += MISSION_PAY_PER_DAY[m.grade] ?? 15
    lines.push(downed ? `🤕 ${m.name} 전투불능 — 부상 후송 (HP ${hp}, 사망 없음)` : `🛡 ${m.name} 귀환 — HP ${m.hp}→${hp}, 컨디션 -${drain}`)
  }
  const goldDelta = win ? Math.max(0, TOWN_CONTRACT_REWARD_GOLD - wages) : 0
  const fameDelta = win ? TOWN_CONTRACT_REWARD_FAME : -TOWN_CONTRACT_FAIL_FAME
  const oreDelta = win ? TOWN_CONTRACT_REWARD_ORE : 0
  if (win) lines.push(`💰 보상 ${TOWN_CONTRACT_REWARD_GOLD}G − 급여 ${wages}G = 길드 수입 +${goldDelta}G · 명성 +${fameDelta} · 마력 광석 +${oreDelta}`)
  else lines.push(`📉 보상 없음, 급여 미지급 · 명성 -${TOWN_CONTRACT_FAIL_FAME}`)
  if (instant) lines.push('💎 수정 1개로 즉시 완료 — 출정 때 정해진 전투 결과 그대로 정산')
  if (d.supply) lines.push(supplyReceiptLine(d, result))
  const cap = marketCap(town)
  const restock = Math.max(0, Math.min(MARKET_RESTOCK_PER_PATROL, cap - town.marketStock))
  if (restock > 0) lines.push(`🏪 순찰대가 장터에 마력 광석 ${restock}개를 들여왔습니다 (재고 ${town.marketStock + restock}/${cap})`)
  const receipt: TownReceipt = { dispatchId: d.dispatchId, outcome: result.outcome, settledAt: now, instant, goldDelta, fameDelta, oreDelta, lines: lines.slice(0, 12), replay: d }
  const history = [receipt, ...town.history.map(r => ({ ...r, replay: null }))].slice(0, TOWN_MAX_HISTORY)
  const next = pushLog({ ...town, dispatch: null, history, marketStock: town.marketStock + restock }, lines[0])
  return { town: next, receipt, mercUpdates, goldDelta, fameDelta, oreDelta, result }
}

function supplyReceiptLine(d: TownDispatch, result: BattleResult): string {
  const sup = d.supply!
  const name = `${SUPPLY_NAMES[sup.kind]}(${sup.level}단계)`
  if (sup.kind === 'guard') return `🧰 보급 ${name} — 순찰대 전원 방어 +${sup.amount} 적용 (소모됨)`
  const used = result.events.find(e => e.type === 'supply' && e.actor === 'medkit')
  if (!used) return `🧰 보급 ${name} — HP 40% 미만 아군이 없어 쓰지 않음 (출정 시 소모, 환불 없음)`
  return `🧰 보급 ${name} — ${d.units.find(u => u.id === used.target)?.name ?? '아군'} HP +${used.amount} 응급 치료 (소모됨)`
}

function emptySettlement(town: TownState, d: TownDispatch): TownSettlement {
  const receipt = town.history.find(r => r.dispatchId === d.dispatchId)!
  return { town, receipt, mercUpdates: [], goldDelta: 0, fameDelta: 0, oreDelta: 0, result: simulateTownBattle(d) }
}

export function applyMercSettlement(mercs: Mercenary[], updates: MercSettlement[]): Mercenary[] {
  if (updates.length === 0) return mercs
  return mercs.map(m => {
    const u = updates.find(x => x.id === m.id)
    if (!u || m.status !== '파견중') return m
    return { ...m, hp: u.hp, condition: u.condition, status: u.status, morale: u.morale, favorability: u.favorability }
  })
}

// ── Save normalization ────────────────────────────────────────────────────
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const CLASSES: readonly string[] = ['궁수', '성직자', '도적', '마법사', '전사']

function normUnit(raw: unknown): BattleUnitSnapshot | null {
  if (!isObj(raw)) return null
  const { id, name, side, race, gender, maxHp, hp, atk, def } = raw
  if (typeof id !== 'string' || typeof name !== 'string' || (side !== 'party' && side !== 'enemy') || !CLASSES.includes(raw.class as string)) return null
  if (!fin(maxHp) || !fin(hp) || !fin(atk) || !fin(def) || maxHp < 1 || maxHp > 1000 || hp < 1 || hp > maxHp || atk < 1 || atk > 500 || def < 0 || def > 200) return null
  return { id: id.slice(0, 64), name: name.slice(0, 40), side, class: raw.class as MercenaryClass, race: String(race ?? '인간').slice(0, 8), gender: String(gender ?? '남').slice(0, 4), maxHp, hp, atk, def }
}

function normDispatch(raw: unknown): TownDispatch | null {
  if (!isObj(raw)) return null
  const { dispatchId, contractId, engineVersion, seed, launchedAt, completesAt, forged, units } = raw
  if (typeof dispatchId !== 'string' || !dispatchId || contractId !== TOWN_CONTRACT_ID || (engineVersion !== TOWN_ENGINE_V1 && engineVersion !== TOWN_ENGINE_VERSION)) return null
  if (!fin(seed) || !fin(launchedAt) || !fin(completesAt) || completesAt - launchedAt < TOWN_CONTRACT_MS || completesAt - launchedAt > MAX_DISPATCH_MS) return null
  if (!Array.isArray(units) || units.length > TOWN_CONTRACT_MAX_PARTY + TOWN_ENEMIES.length) return null
  const norm = units.map(normUnit)
  if (norm.some(u => !u)) return null
  const list = norm as BattleUnitSnapshot[]
  const partyCount = list.filter(u => u.side === 'party').length
  if (partyCount < TOWN_CONTRACT_MIN_PARTY || partyCount > TOWN_CONTRACT_MAX_PARTY || list.filter(u => u.side === 'enemy').length !== TOWN_ENEMIES.length) return null
  if (new Set(list.map(u => u.id)).size !== list.length) return null
  const base = { dispatchId: dispatchId.slice(0, 64), contractId: TOWN_CONTRACT_ID, seed: seed >>> 0, launchedAt, completesAt, forged: forged === true, units: list }
  if (engineVersion === TOWN_ENGINE_V1) return { ...base, engineVersion: TOWN_ENGINE_V1 } // v1 never carries a supply
  if (raw.supply === null || raw.supply === undefined) return { ...base, engineVersion: TOWN_ENGINE_VERSION, supply: null }
  const supply = normSupply(raw.supply)
  return supply ? { ...base, engineVersion: TOWN_ENGINE_VERSION, supply } : null
}

/** A supply is only accepted with the exact strength its kind/level grants, so a tampered save cannot inflate a battle. */
function normSupply(raw: unknown): DispatchSupply | null {
  if (!isObj(raw) || (raw.kind !== 'medkit' && raw.kind !== 'guard') || (raw.level !== 1 && raw.level !== 2)) return null
  const amount = supplyStrength(raw.kind, raw.level)
  return raw.amount === amount ? { kind: raw.kind, level: raw.level, amount } : null
}

const clampInt = (v: unknown, lo: number, hi: number) => fin(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : lo
const siteLevel = (v: unknown): SiteLevel => v === 1 || v === 2 ? v : 0

function normJob(raw: unknown, levels: Record<SiteKind, SiteLevel>): SiteJob | null {
  if (!isObj(raw) || (raw.site !== 'depot' && raw.site !== 'market')) return null
  const site = raw.site
  const targetLevel = levels[site] + 1
  if (raw.targetLevel !== targetLevel || targetLevel > 2) return null
  const cost = SITE_COSTS[site][targetLevel as 1 | 2]
  if (!fin(raw.startedAt) || !fin(raw.completesAt) || raw.completesAt - raw.startedAt !== SITE_BUILD_MS) return null
  if (raw.paidGold !== cost.gold || raw.paidOre !== cost.ore) return null // refund can never exceed the table cost
  return { site, targetLevel: targetLevel as 1 | 2, startedAt: raw.startedAt, completesAt: raw.completesAt, paidGold: cost.gold, paidOre: cost.ore }
}

function normReceipt(raw: unknown, keepReplay: boolean): TownReceipt | null {
  if (!isObj(raw) || typeof raw.dispatchId !== 'string' || (raw.outcome !== 'win' && raw.outcome !== 'fail') || !fin(raw.settledAt)) return null
  return {
    dispatchId: raw.dispatchId.slice(0, 64), outcome: raw.outcome, settledAt: raw.settledAt, instant: raw.instant === true,
    goldDelta: clampInt(raw.goldDelta, 0, TOWN_CONTRACT_REWARD_GOLD), fameDelta: fin(raw.fameDelta) ? clampInt(raw.fameDelta, -TOWN_CONTRACT_FAIL_FAME, TOWN_CONTRACT_REWARD_FAME) : 0, oreDelta: clampInt(raw.oreDelta, 0, TOWN_CONTRACT_REWARD_ORE),
    lines: Array.isArray(raw.lines) ? raw.lines.filter((l): l is string => typeof l === 'string').slice(0, 12).map(l => l.slice(0, 160)) : [],
    replay: keepReplay ? normDispatch(raw.replay) : null,
  }
}

/**
 * Restores town state from a save. Missing/corrupt → empty plot, no extra quest.
 * Schema v1 migrates to v2 (no depot/market/supplies; in-flight and replay v1 dispatches keep engine v1).
 * `droppedMercIds`: party of a rejected in-flight dispatch, so the caller can release them instead of leaving them stuck.
 */
export function normalizeTownState(raw: unknown, now: number): { town: TownState; droppedMercIds: string[] } {
  if (!isObj(raw) || (raw.version !== 1 && raw.version !== TOWN_STATE_VERSION)) return { town: createTownState(), droppedMercIds: droppedFrom(raw) }
  const v2 = raw.version === TOWN_STATE_VERSION
  const s = isObj(raw.smithy) ? raw.smithy : {}
  let smithy: SmithyState = { status: 'empty', startedAt: null, completesAt: null }
  if (s.status === 'ready') smithy = { status: 'ready', startedAt: fin(s.startedAt) ? s.startedAt : null, completesAt: fin(s.completesAt) ? s.completesAt : null }
  else if (s.status === 'building' && fin(s.startedAt) && fin(s.completesAt) && s.completesAt - s.startedAt === SMITHY_BUILD_MS) smithy = { status: 'building', startedAt: s.startedAt, completesAt: s.completesAt }
  const history = (Array.isArray(raw.history) ? raw.history : []).slice(0, TOWN_MAX_HISTORY).map((r, i) => normReceipt(r, i === 0)).filter((r): r is TownReceipt => !!r)
  let dispatch = normDispatch(raw.dispatch)
  const droppedMercIds = raw.dispatch && !dispatch ? droppedFrom(raw) : []
  if (dispatch && history.some(r => r.dispatchId === dispatch!.dispatchId)) dispatch = null // already settled: never pay twice
  const levels = { depot: v2 ? siteLevel(raw.depot) : 0, market: v2 ? siteLevel(raw.market) : 0 } as Record<SiteKind, SiteLevel>
  // Shared queue: a job that would coexist with a smithy build is corrupt and dropped (smithy keeps priority).
  const job = v2 && smithy.status !== 'building' ? normJob(raw.job, levels) : null
  const sup = v2 && isObj(raw.supplies) ? raw.supplies : {}
  const supplies = { medkit: clampInt(sup.medkit, 0, SUPPLY_STOCK_CAP), guard: clampInt(sup.guard, 0, SUPPLY_STOCK_CAP) }
  const sel = v2 ? raw.selectedSupply : 'none'
  const selectedSupply: SupplySelection = (sel === 'medkit' || sel === 'guard') && supplies[sel] > 0 ? sel : 'none'
  const town: TownState = {
    version: TOWN_STATE_VERSION, smithy,
    forgeCharges: smithy.status === 'ready' && raw.forgeCharges === 1 ? 1 : 0,
    depot: levels.depot, market: levels.market, job, supplies, selectedSupply,
    marketStock: levels.market >= 1 ? clampInt(raw.marketStock, 0, MARKET_PRICES[levels.market as 1 | 2].cap) : 0,
    dispatch, history,
    log: (Array.isArray(raw.log) ? raw.log : []).filter((l): l is string => typeof l === 'string').slice(-TOWN_MAX_LOG).map(l => l.slice(0, 160)),
  }
  return { town: refreshTown(town, now), droppedMercIds }
}

function droppedFrom(raw: unknown): string[] {
  if (!isObj(raw) || !isObj(raw.dispatch) || !Array.isArray(raw.dispatch.units)) return []
  return raw.dispatch.units.filter(u => isObj(u) && u.side === 'party' && typeof u.id === 'string').map(u => (u as { id: string }).id).slice(0, TOWN_CONTRACT_MAX_PARTY)
}

export const townPartyIds = (town: TownState): string[] => town.dispatch ? town.dispatch.units.filter(u => u.side === 'party').map(u => u.id) : []
