import { guildAudio } from './guildAudio'
import { createGuildTelemetry } from './telemetry/observe'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { initialMercenaries, ALL_QUESTS, generateMercenary, EXP_TO_NEXT, RACE_BONUS_DESC } from './data/mercenaries'
import { EQUIPMENT_POOL, findEquip, getEquipped, getSetBonuses, powerScore, rollQuestDrop, generateMerchantStock, questTier } from './data/equipment'
import { createDungeon, DUNGEON_TRIGGER_CHANCE, dungeonFloorDifficulty, dungeonFloorDeathRisk, dungeonFloorGold, dungeonFloorXp } from './data/dungeons'
import { effPower, effPowerVs, combatPower, canTrap, eqAtk, eqTrap, eqSurv, passiveDeathMod } from './utils/power'
import { elementRelation } from './utils/elements'
import { getMercPassiveStats, GRADE_PASSIVE_SLOTS, pickRandomPassive, PASSIVE_POOL, PASSIVE_SYNERGIES, findPassive } from './data/passives'
import { StatRadar } from './components/StatRadar'
import { MercAvatar } from './components/MercAvatar'
import { EquipmentModal } from './components/EquipmentModal'
import { MerchantPanel } from './components/MerchantPanel'
import { DungeonPanel } from './components/DungeonPanel'
import { ExpeditionPanel, ExpeditionLaunchModal } from './components/ExpeditionPanel'
import { ResourceAmount } from './components/ResourceAmount'
import { StatAmount } from './components/StatAmount'
import { ToastContainer, useToast } from './components/Toast'
import { useMerchant } from './hooks/useMerchant'
import { useDungeon } from './hooks/useDungeon'
import { getSprite } from './assets/Character/sprites'
import { UI_ICONS } from './assets/uiIcons'
import { deriveRoomAgents, getRoomActionLabel } from './utils/roomAgents'
import { getHirePortraitViewBox } from './utils/hirePortrait'
import { SCENE_REF, ROOM_ZONES, EXTERIOR_ZONE, fitSceneToViewport, focusOriginFor } from './utils/sceneGeometry'
import { clampScenePan, roomRoamRange } from './utils/sceneNavigation'
import { calcQuestFailureFamePenalty, limitSuccessfulQuestDeaths, drawQuestPool, questOfferPurpose } from './utils/quest'
import { applySpecialBonusStats, createSpecialBonusOffer, MANUAL_BONUS_TIERS, restorePendingBonusOffers } from './utils/specialBonus'
import { persistSaveSlots } from './utils/saveStorage'
import { condRecovery, previewSpecialBonus, previewInjuryRecovery, previewRevive, REVIVE_RESULT, INJURY_RECOVERY_THRESHOLD } from './utils/costPreview'
import type { SpecialBonusOffer } from './utils/specialBonus'
import { addQuestLoot, EMPTY_QUEST_MATERIALS, QUEST_MATERIAL_NAMES, rollQuestLoot } from './utils/questLoot'
import type { QuestItem, QuestMaterialStock } from './utils/questLoot'
import { CLASS_TRAITS } from './data/classTraits'
import { calcTraitConditionDrain, calcTraitDeathRiskMultiplier, calcTraitSuccessBonus, ELEMENT_TRAIT_DESC, getMonsterEncounter, RACE_TRAITS } from './data/combatTraits'
import bgBase from './assets/BG/BG_Base.jpg'
import sceneFrontProps from './assets/BG/props/front/scene-front-props.png'
import type { Mercenary, Quest, ActiveQuest, GuildBuildings, CampaignState, Equipment, EquipSlot, MerchantState, ActiveDungeon, ActiveExpedition, ExpeditionResult, SaveSlotData, RoomId } from './types'
import { getQuestReadinessComparison } from './utils/questReadiness'
import { groupQuestResultLines } from './utils/questResultSections'
import { LearningQuestPanel, ReceptionSpeech, ReceptionCueInline } from './components/LearningQuestPanel'
import { getReceptionSpeech, getReceptionCue } from './utils/npcLearningGuide'
import { LearningDispatchComparison } from './components/LearningDispatchComparison'
import { LiveDispatchPreview } from './components/LiveDispatchPreview'
import { ContractFollowupNotice } from './components/ContractFollowupNotice'
import { createContractFollowup, restoreContractFollowup, resolveContractFollowup, commitContractFollowup, settleContractFollowup, followupBonusFor, completionToken } from './utils/contractFollowup'
import type { ContractFollowupState } from './utils/contractFollowup'
import { getRepeatDispatchDrain, REPEAT_DISPATCH_DRAIN } from './utils/contractRotation'
import { GuildJourneyCue, ReturnReportStamp } from './presentation/GuildJourneyCue'
import { getReturnPresentation, rememberReturn, getReturnSnapshot, departureParticipants } from './presentation/journeyPresentation'
import type { JourneyCue, ReturnPresentation } from './presentation/journeyPresentation'
import { advanceLearningProgress, createLearningProgress, restoreLearningProgress, getLearningQuest, learningCompletedCount, snapshotLearningParty } from './utils/learningQuests'
import { applyMercSettlement, buyForge, cancelConstruction, craftSupply, createTownState, isTownDispatchDue, launchTownContract, normalizeTownState, refreshTown, selectSupply, settleTownDispatch, startSiteWork, startSmithyBuild, townPartyIds, tradeOre, TOWN_CONTRACT_NAME, type TownActionResult, type TownState, type TownWallet } from './utils/townBattle'
import { TownPanel } from './components/TownPanel'
import { BattleViewer } from './components/BattleViewer'

// ── Display helpers ────────────────────────────────────────────────────────

const RACE_ICONS: Record<string, string> = { 엘프: '🧝', 인간: '⚜️', 드워프: '⛏️', 수인: '🐺' }
const CLASS_ICONS: Record<string, string> = { 전사: '⚔️', 궁수: '🏹', 도적: '🗡️', 마법사: '🪄', 성직자: '🕊️' }
const GRADE_STARS: Record<string, string> = { S: '★★★★★', A: '★★★★', B: '★★★', C: '★★', D: '★' }
const ROOM_NAMES: RoomId[] = ['길드마스터룸', '훈련소', '식당']
type SceneFocusId = RoomId | '외부'
// Focus targets are world rects; the camera origin is derived from the shared scene fit.
const SCENE_FOCUS: Record<SceneFocusId, { label: string; scale: number }> = {
  '길드마스터룸': { label: '길드마스터룸', scale: 1.72 },
  '훈련소': { label: '훈련소', scale: 1.72 },
  '식당': { label: '식당', scale: 1.72 },
  '외부': { label: '외부 진입로', scale: 1.55 },
}
const ROOM_LABEL_STYLE: Record<RoomId, { icon: string; color: string; border: string }> = {
  '길드마스터룸': { icon: '👑', color: 'rgba(200,170,255,0.95)', border: 'rgba(160,110,255,0.55)' },
  '훈련소': { icon: '⚔️', color: 'rgba(255,155,90,0.95)', border: 'rgba(220,100,50,0.55)' },
  '식당': { icon: '🍖', color: 'rgba(80,230,125,0.95)', border: 'rgba(60,200,100,0.55)' },
}
const SCENE_MIN_ZOOM = 1
const SCENE_MAX_ZOOM = 2.35
const SCENE_RESET_ZOOM = 1.03

// 속성 아이콘·색상
const ELEMENT_ICON: Record<string, string> = { 불: '🔥', 얼음: '🧊', 자연: '🌿', 암흑: '🌑', 빛: '✨' }

const ELEMENT_COLOR: Record<string, string> = {
  불: 'text-orange-400', 얼음: 'text-cyan-300',
  자연: 'text-green-400', 암흑: 'text-purple-400', 빛: 'text-yellow-100'
}
const ELEMENT_BG: Record<string, string> = {
  불: 'rgba(234,88,12,0.25)', 얼음: 'rgba(34,211,238,0.2)',
  자연: 'rgba(34,197,94,0.2)', 암흑: 'rgba(147,51,234,0.2)', 빛: 'rgba(253,224,71,0.2)'
}

const gradeText = (g: string) =>
  ({ S: 'text-fuchsia-300', A: 'text-amber-300', B: 'text-emerald-300', C: 'text-sky-300', D: 'text-slate-400' }[g] ?? 'text-slate-400')
const gradeBg = (g: string) =>
  ({ S: 'bg-fuchsia-700', A: 'bg-amber-700', B: 'bg-emerald-700', C: 'bg-sky-800', D: 'bg-slate-700' }[g] ?? 'bg-slate-700')

// 미션 급여: 등급별 1일당 지급액 (퀘스트 완료 시 duration만큼 정산)
const MISSION_PAY_PER_DAY: Record<string, number> = { D: 4, C: 10, B: 45, A: 90, S: 160 }
const ARRIVAL_REFRESH_COST = 150
const PREMIUM_REFRESH_COST = 5   // crystals

// 호감도 이모지
const favEmoji = (fav: number) =>
  fav >= 81 ? '❤️' : fav >= 61 ? '😊' : fav >= 41 ? '😐' : fav >= 21 ? '😒' : '💔'

// effPower, combatPower, canTrap imported from utils/power

function calcChemistryScore(party: Mercenary[]): number {
  if (party.length <= 1) return 70
  const avgCoop = party.reduce((s, m) => s + m.traits.cooperation, 0) / party.length
  const avgEgo  = party.reduce((s, m) => s + m.traits.ego, 0) / party.length
  const highEgoCount = party.filter(m => m.traits.ego > 70).length
  const clashPenalty = highEgoCount >= 2 ? (highEgoCount - 1) * 18 : 0
  const synAvg = party.reduce((s, m) => s + m.traits.synergy_factor, 0) / party.length
  let score = avgCoop * 0.55 + (100 - avgEgo) * 0.35 + (synAvg - 1) * 50 - clashPenalty

  // 종족 다양성: 같은 종족이면 무난하게 수렴, 다른 종족이 섞일수록 시너지↑
  const uniqueRaces = new Set(party.map(m => m.race)).size
  if (uniqueRaces === 1) {
    score = score * 0.65 + 70 * 0.35  // 단일 종족: 극단을 줄이고 평균으로 수렴
  } else {
    score += (uniqueRaces - 1) * 9    // 2종족: +9, 3종족: +18, 4종족: +27
  }

  // 나이대 유사성: 편차가 작을수록 보너스
  const ages = party.map(m => m.age)
  const avgAge = ages.reduce((a, b) => a + b, 0) / ages.length
  const ageDev = ages.reduce((s, a) => s + Math.abs(a - avgAge), 0) / ages.length
  if (ageDev <= 4)       score += 10
  else if (ageDev <= 9)  score += 5

  // 성별 혼합 보너스
  const uniqueGenders = new Set(party.map(m => m.traits.gender)).size
  if (uniqueGenders > 1) score += 8

  return Math.max(0, Math.min(100, Math.round(score)))
}
// combatPower and canTrap imported from utils/power

const condBar = (cond: number) => {
  const pct = cond
  const col = cond >= 70 ? '#22c55e' : cond >= 40 ? '#f59e0b' : '#ef4444'
  return (
    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: col }} />
    </div>
  )
}

const moraleBar = (mor: number) => {
  const col = mor >= 70 ? '#818cf8' : mor >= 40 ? '#f59e0b' : '#ef4444'
  return (
    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${mor}%`, background: col }} />
    </div>
  )
}


// ── 오프닝 스텝 (게임 시작 시 모달) ──────────────────────────────────────────
const INTRO_STEPS = [
  {
    icon: '🌑',
    tag: '세계관',
    title: '중세 암흑 판타지의 세계',
    body: [
      '험준한 산맥과 마족의 영토가 맞닿은 요새 도시 — 아이언홀드.',
      '이 땅에는 전쟁, 야수, 함정, 부패한 귀족들이 끊임없이 용병을 필요로 한다.',
      '당신은 도시 변두리의 낡은 건물을 사들여 용병단 길드를 세웠다.',
      '아직 이름도 없는 작은 길드지만, 언젠가 이 땅에서 가장 강력한 용병단이 될 것이다.',
    ],
    tips: [],
  },
  {
    icon: '🎯',
    tag: '목표',
    title: '당신의 목표',
    body: [
      '계약을 수행하고, 명성을 쌓고, 길드를 성장시켜라.',
      '드래곤 토벌까지 — 살아남을 수 있다면.',
    ],
    tips: [
      '명성(⭐)을 쌓아 길드 레벨을 올리세요',
      '금화(💰)로 건물을 짓고 더 강한 용병을 유치하세요',
      '용병이 죽으면 장례 보상금이 차감됩니다 — 무모한 파견은 금물',
    ],
  },
]

// ── 플레이 흐름 힌트 (상황에 맞게 자동 등장) ─────────────────────────────────
const HINT_STEPS: { id: string; icon: string; tag: string; title: string; body: string; tips: string[] }[] = [
  {
    id: 'hire',
    icon: '🚶',
    tag: '용병 고용',
    title: '용병이 문 앞에 찾아왔어요',
    body: '왼쪽 패널에서 도착한 용병을 확인하고 고용해보세요.',
    tips: [
      '카드 클릭 → 상세 스탯 확인',
      '[⚔ 고용] 클릭으로 즉시 영입, [✕] 로 거절',
      '🔄 50G — 새 용병 목록으로 즉시 교체 가능',
    ],
  },
  {
    id: 'quest',
    icon: '📜',
    tag: '계약 수행',
    title: '계약을 수주해봐요',
    body: '용병을 슬롯에 배치하고 파견하면 실시간으로 퀘스트가 진행됩니다.',
    tips: [
      '용병 클릭 선택 → 슬롯 클릭 또는 드래그로 배치',
      '속성 일치(✦) 시 성공률·보너스가 크게 오릅니다',
      '함정 퀘스트(🔧)는 도적·궁수 필수',
    ],
  },
  {
    id: 'economy',
    icon: '💰',
    tag: '자원 관리',
    title: '자원을 꼼꼼히 챙기세요',
    body: '금화와 사기를 관리해야 길드가 유지됩니다.',
    tips: [
      '12시간 이상 파견을 보내지 않으면 사기가 떨어집니다',
      '사기가 낮으면 퀘스트 성공률이 떨어집니다',
      '건물 업그레이드(병영·선술집·의무소)로 효율을 높이세요',
    ],
  },
  {
    id: 'growth',
    icon: '📈',
    tag: '용병 성장',
    title: '용병을 키워보세요',
    body: '퀘스트 성공과 훈련으로 레벨업 — 모든 능력치가 오릅니다.',
    tips: [
      '훈련소에 배치하면 매일 경험치 획득',
      '길드마스터룸 배치 → 호감도↑ → 실효 전력↑',
      '무기 업그레이드(용병 상세 화면)로 스탯 강화',
    ],
  },
]

const HINT_STORAGE_KEY = 'sma_shown_hints'
const loadShownHints = (): Set<string> => {
  try { return new Set(JSON.parse(localStorage.getItem(HINT_STORAGE_KEY) ?? '[]')) } catch { return new Set() }
}
const persistShownHints = (s: Set<string>) =>
  localStorage.setItem(HINT_STORAGE_KEY, JSON.stringify([...s]))

// ── Building definitions ───────────────────────────────────────────────────

const BUILDING_INFO = {
  hall:      { name: '길드 홀',  icon: '🏰', maxLevel: 4, buildCost: 0,
               desc: (lv: number) => `동시 계약 ${[2,3,4,5][Math.min(lv-1,3)]}개` },
  barracks:  { name: '병영',     icon: '⛺', maxLevel: 4, buildCost: 300,
               desc: (lv: number) => `${[3,3,2,2][lv-1]}일마다 ${[1,2,3,4][lv-1]}명 도착 · 신병 Lv${arrivalRecruitLevel(lv)}` },
  training:  { name: '훈련소',   icon: '⚔️', maxLevel: 4, buildCost: 400,
               desc: (lv: number) => `경험치 +${[0,30,70,120][lv-1]}%` },
  tavern:    { name: '선술집',   icon: '🍺', maxLevel: 4, buildCost: 600,
               desc: (lv: number) => ['D~C급','D~B급','D~A급','D~S급'][lv-1]+' 용병 유치' },
  infirmary: { name: '의무소',   icon: '❤️‍🩹', maxLevel: 4, buildCost: 400,
               desc: (lv: number) => `컨디션 회복 +${[8,15,25,40][lv-1]}/일` },
} as const

// Upgrade cost: base_cost × 2^(currentLevel)
const upgradeCost = (id: keyof GuildBuildings, currentLevel: number): number => {
  const bases: Record<string, number> = { hall: 500, barracks: 300, training: 400, tavern: 600, infirmary: 400 }
  return Math.round(bases[id] * Math.pow(2, currentLevel))
}

// 의뢰 목록 구성은 utils/quest.ts의 공통 생성기를 사용한다.
// ── 방 업그레이드 ──────────────────────────────────────────────────────────
const ROOM_UPGRADE_COSTS: Record<string, readonly [number, number]> = {
  '길드마스터룸': [500, 1200],
  '훈련소':       [150, 350],
  '식당':         [200, 500],
}

const ROOM_EFFECTS: Record<string, { desc: string[]; icon: string }> = {
  '길드마스터룸': { icon: '👑', desc: ['호감도+1/일', '호감도+2/일', '호감도+3/일'] },
  '훈련소':       { icon: '⚔️', desc: ['XP+1/일', 'XP+3/일', 'XP+6/일'] },
  '식당':         { icon: '🍖', desc: ['음식 판매', '판매+도착+1명', '판매+도착+2명'] },
}

// Room-level derived helpers
const trainingCapacity  = (lv: number) => [2, 4, 6][Math.min(lv - 1, 2)]
const trainingXPPerDay  = (lv: number) => [1, 3, 6][Math.min(lv - 1, 2)]
const masterCapacity    = (lv: number) => [1, 2, 3][Math.min(lv - 1, 2)]
const masterFavBonus    = (lv: number) => [1, 2, 3][Math.min(lv - 1, 2)]
const maxHireCap        = (lv: number) => [6, 9, 12][Math.min(lv - 1, 2)]
const diningSalesCapacity = (lv: number) => [2, 3, 4][Math.min(lv - 1, 2)]
const diningArrivalBonus = (lv: number) => [0, 1, 2][Math.min(lv - 1, 2)]
const diningTavernBonus  = (lv: number) => [0, 1, 2][Math.min(lv - 1, 2)]
const reviveCost = (merc: Mercenary) => Math.round(merc.deathCost * Math.pow(1.65, merc.reviveCount ?? 0))
const reviveChance = (merc: Mercenary) => Math.max(25, 90 - (merc.reviveCount ?? 0) * 15)
const calcDiningSalesIncome = (lv: number, staff: Mercenary[], morale: number) => {
  const activeStaff = staff.slice(0, diningSalesCapacity(lv))
  if (activeStaff.length === 0) return 0
  const base = [25, 55, 95][Math.min(lv - 1, 2)]
  const staffBonus = activeStaff.reduce((sum, m) => sum + Math.round(10 + effPower(m) * 0.08), 0)
  const moraleRate = 0.7 + Math.max(0, Math.min(100, morale)) / 220
  return Math.max(0, Math.round((base + staffBonus) * moraleRate))
}

// Building effects

const arrivalCount    = (barracksLv: number) => [3, 4, 5, 6][barracksLv - 1] ?? 3
const arrivalRecruitLevel = (barracksLv: number) => [1, 2, 3, 4][Math.min(Math.max(barracksLv - 1, 0), 3)]
const recruitTrainingLevelBonus = (trainingLv: number) => trainingLv >= 4 ? 2 : trainingLv >= 3 ? 1 : 0
const recruitLevelRange = (buildings: GuildBuildings) => {
  const base = arrivalRecruitLevel(buildings.barracks)
  const bonus = recruitTrainingLevelBonus(buildings.training)
  return { min: base + bonus, max: base + bonus + (buildings.tavern >= 3 ? 1 : 0) }
}
const rollRecruitLevel = (buildings: GuildBuildings) => {
  const range = recruitLevelRange(buildings)
  return range.min + Math.floor(Math.random() * (range.max - range.min + 1))
}
const xpMultiplier    = (trainLv: number)    => [1.0, 1.3, 1.7, 2.2][trainLv - 1] ?? 1.0

// ── Real-time quest duration ───────────────────────────────────────────────
// duration 1→5분, 2→15분, 3→30분, 4→60분, 5→90분, 6→120분, 7→180분, 8→240분
const QUEST_BASE_TIMES_MIN = [5, 15, 30, 60, 90, 120, 180, 240] as const

function calcQuestDurationMs(quest: Quest, assignedMercs: Mercenary[]): number {
  const baseMins = QUEST_BASE_TIMES_MIN[Math.min(quest.duration - 1, 7)]
  const totalEff = assignedMercs.reduce((s, m) => s + effPower(m), 0)
  const powerRatio = totalEff / quest.difficulty
  // 연속 보간: ratio 1.0 이하 → mult 1.0, 3.0 이상 → mult 0.30 (최대 70% 단축)
  const mult = powerRatio <= 1.0
    ? 1.0
    : Math.max(0.30, 1.0 - (Math.min(powerRatio, 3.0) - 1.0) / 2.0 * 0.70)
  return Math.max(5, Math.round(baseMins * mult)) * 60 * 1000
}

// ── Guild Level system ─────────────────────────────────────────────────────
// fame 0→Lv1, 30→Lv2, 80→Lv3, 180→Lv4, 350→Lv5
const GUILD_LEVEL_FAME = [0, 30, 80, 180, 350] as const
const GUILD_RANKS = [
  { name: '신생 길드', fame: 0, icon: 'I', perk: '기본 의뢰와 방문자를 관리합니다.' },
  { name: '지역 길드', fame: 30, icon: 'II', perk: '더 많은 의뢰와 안정적인 방문자가 열립니다.' },
  { name: '공인 길드', fame: 80, icon: 'III', perk: '상위 난이도 의뢰와 고레벨 방문자가 등장합니다.' },
  { name: '왕국 길드', fame: 180, icon: 'IV', perk: '고급 장비와 정예 방문자의 비중이 증가합니다.' },
  { name: '전설 길드', fame: 350, icon: 'V', perk: '최상위 의뢰와 영웅급 방문자를 노릴 수 있습니다.' },
] as const

function computeGuildLevel(fame: number): number {
  for (let i = GUILD_LEVEL_FAME.length - 1; i >= 0; i--) {
    if (fame >= GUILD_LEVEL_FAME[i]) return i + 1
  }
  return 1
}

function getGuildRank(fame: number) {
  const level = computeGuildLevel(fame)
  const rank = GUILD_RANKS[level - 1] ?? GUILD_RANKS[0]
  const next = GUILD_RANKS[level] ?? null
  return { level, rank, next }
}

function questRiskLabel(successRate: number, deathRisk: number) {
  if (successRate >= 75 && deathRisk <= 0.12) return { label: '안전', color: '#86efac', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.28)' }
  if (successRate >= 55 && deathRisk <= 0.22) return { label: '주의', color: '#fcd34d', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.28)' }
  if (successRate >= 35) return { label: '위험', color: '#fb923c', bg: 'rgba(249,115,22,0.13)', border: 'rgba(249,115,22,0.3)' }
  return { label: '무모', color: '#fca5a5', bg: 'rgba(239,68,68,0.13)', border: 'rgba(239,68,68,0.32)' }
}

// 길드마스터룸 최대 업그레이드 레벨 = min(3, guildLevel)
function masterRoomMaxLevel(fame: number): number {
  return Math.min(3, computeGuildLevel(fame))
}

// ── Mini Components ───────────────────────────────────────────────────────

function MercCard({
  merc, onClick, selected, inParty, showDetail,
  isDraggable, onDragStart, onDragEnd, isDragging, matchElement, onEquipClick
}: {
  merc: Mercenary
  onClick: () => void
  selected?: boolean
  inParty?: boolean
  showDetail?: boolean
  isDraggable?: boolean
  onDragStart?: (e: React.DragEvent) => void
  onDragEnd?: () => void
  isDragging?: boolean
  matchElement?: boolean
  onEquipClick?: () => void
}) {
  const isDeployed = merc.status === '파견중'
  const isInjured = merc.status === '부상'

  let bg = 'rgba(255,255,255,0.04)'
  let border = 'rgba(255,255,255,0.08)'
  if (isDeployed)  { bg = 'rgba(14,165,233,0.12)'; border = 'rgba(14,165,233,0.5)' }
  else if (selected) { bg = 'rgba(251,191,36,0.15)'; border = 'rgba(251,191,36,0.6)' }
  else if (inParty)  { bg = 'rgba(99,102,241,0.15)'; border = 'rgba(99,102,241,0.5)' }
  else if (isInjured){ bg = 'rgba(239,68,68,0.1)';  border = 'rgba(239,68,68,0.35)' }
  else if (matchElement) { bg = ELEMENT_BG[merc.element]; border = 'rgba(250,204,21,0.5)' }

  return (
    <div
      onClick={onClick}
      draggable={isDraggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onClick()}
      className="gm-merc-card w-full rounded-xl text-left transition-all select-none"
      style={{ padding: '8px 10px', cursor: isDraggable ? 'grab' : 'pointer', opacity: isDragging ? 0.4 : 1, background: bg, border: `1px solid ${border}` }}
    >
      <div className="flex items-center gap-2">
        <div className="relative flex-shrink-0">
          <MercAvatar m={merc} size={44} />
          {isDeployed && <span className="absolute -top-1 -right-1 text-sm">⚔</span>}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 flex-wrap">
            <span className="gm-merc-name text-sm font-bold text-white">{merc.name}</span>
            <span className={`text-sm font-bold px-1 rounded ${gradeBg(merc.grade)} text-white`}>{GRADE_STARS[merc.grade]}</span>
            <span className="text-sm text-slate-500">Lv{merc.level}</span>
            <span className={`text-sm font-bold ${ELEMENT_COLOR[merc.element]}`}>{ELEMENT_ICON[merc.element]}</span>
            {matchElement && <span className="text-sm text-yellow-300 font-bold">✦일치</span>}
          </div>
          <div className="text-sm mt-0.5 flex flex-wrap items-center gap-2" style={{ color: 'rgba(150,140,100,0.8)' }}>
            <span>⚔<span className="text-slate-300 font-semibold">{combatPower(merc)}</span></span>
            <span>💚<span className={merc.hp >= 70 ? 'text-emerald-400' : merc.hp >= 40 ? 'text-amber-400' : 'text-red-400'} style={{ fontWeight: 600 }}>{merc.hp}</span></span>
            {canTrap(merc) && merc.trap_disarm > 0 && (
              <span className="text-purple-300">🔧<span className="font-semibold">{merc.trap_disarm}</span></span>
            )}
          </div>
          {showDetail && <div className="mt-1 space-y-0.5">{condBar(merc.condition)}{moraleBar(merc.morale ?? 70)}</div>}
          {showDetail && onEquipClick && (
            <button
              className="text-xs mt-1 px-2 py-0.5 rounded"
              style={{ background: 'rgba(139,92,246,0.2)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.3)' }}
              onClick={e => { e.stopPropagation(); onEquipClick() }}
            >
              장비
            </button>
          )}
        </div>
        <div className="flex-shrink-0 text-right flex flex-col items-end gap-0.5">
          {isDeployed
            ? <div className="text-sm font-bold rounded px-1.5 py-0.5 text-white" style={{ background: 'rgba(14,165,233,0.4)', border: '1px solid rgba(14,165,233,0.6)' }}>⚔ 파견중</div>
            : isInjured
              ? <div className="text-sm font-bold rounded px-1.5 py-0.5 text-white" style={{ background: 'rgba(239,68,68,0.4)', border: '1px solid rgba(239,68,68,0.6)' }}>🤕 부상</div>
              : <div className="text-sm font-bold text-amber-300"><ResourceAmount kind="gold" amount={MISSION_PAY_PER_DAY[merc.grade] ?? 4} iconSize={14} /><span className="text-slate-600">/일</span></div>
          }
          {merc.condition < 10 && <div className="text-xs font-bold rounded px-1 py-0.5" style={{ background: 'rgba(239,68,68,0.4)', color: '#fca5a5' }}>⛔파견불가</div>}
          {merc.age >= 30 && <div className="text-xs" style={{ color: 'rgba(180,140,80,0.7)' }}>{merc.age}세</div>}
        </div>
      </div>
    </div>
  )
}

/** 나이가 많을수록 레벨업 시 능력치 상승 감소 (age 20: 100%, age 50: 64%, age 70: 40%) */
function ageLevelFactor(age: number): number {
  return Math.max(0.4, 1 - Math.max(0, age - 20) * 0.012)
}

const GRADE_ORDER: Mercenary['grade'][] = ['D', 'C', 'B', 'A', 'S']

/** 레벨업 후 등급 상승 처리. S급 시작 캐릭터는 등급 상승 없음. */
function applyGradeUp(m: Mercenary, newLevel: number, logLines: string[]): Mercenary {
  if (m.startingGrade === 'S') return m
  if (m.grade === 'S') return m
  if (newLevel % 10 !== 0) return m
  const nextGradeIdx = GRADE_ORDER.indexOf(m.grade) + 1
  if (nextGradeIdx >= GRADE_ORDER.length) return m
  const newGrade = GRADE_ORDER[nextGradeIdx]
  const newPassive = pickRandomPassive(m.passives)
  const newPassives = newPassive ? [...m.passives, newPassive] : m.passives
  const p = newPassive ? findPassive(newPassive) : null
  logLines.push(`⬆ ${m.name} 등급 ${m.grade}→${newGrade} 승급! 패시브 해금: ${p?.name ?? '없음'}`)
  return { ...m, grade: newGrade, passives: newPassives }
}

// ── Quest Calculations (pure, module-level) ───────────────────────────────

function calcSuccessRate(quest: Quest, assignedIds: string[], allMercs: Mercenary[]): number {
  const assigned = assignedIds.filter(Boolean).map(id => allMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
  if (assigned.length === 0) return 0
  const totalEff = assigned.reduce((s, m) => s + effPowerVs(m, quest.element), 0)
  const powerRatio = totalEff / quest.difficulty
  // base: 0 power=10%, 1x=85%, capped 95%
  let rate = Math.round(Math.min(95, powerRatio * 75 + 10))
  // Class bonuses
  const classes = assigned.map(m => m.class)
  if (classes.includes('성직자')) rate = Math.min(95, rate + 8)
  if (classes.includes('전사'))   rate = Math.min(95, rate + 3)
  if (classes.includes('도적') && (quest.trapFocus || quest.conditionDrain >= 20)) rate = Math.min(95, rate + 10)
  rate += calcTraitSuccessBonus(quest, assigned)
  // 속성 상성 효과 (상성 이득 → 성공률 보정)
  for (const m of assigned) {
    const rel = elementRelation(m.element, quest.element)
    if (rel === 'advantage') rate = Math.min(95, rate + 10)
    else if (rel === 'disadvantage') rate = Math.max(5, rate - 5)
  }
  // 암흑 속성 + 함정 집중 퀘스트: 추가 보너스
  if (quest.trapFocus && quest.element === '암흑') {
    const darkMatch = assigned.filter(m => m.element === '암흑').length
    rate = Math.min(95, rate + darkMatch * 6)
  }
  // 함정 퀘스트: 도적·궁수의 함정해제 합산이 높으면 보너스
  if (quest.trapFocus) {
    const totalTrap = assigned.filter(m => canTrap(m)).reduce((s, m) => s + m.trap_disarm + eqTrap(m), 0)
    if (totalTrap >= 80) rate = Math.min(95, rate + 10)
    else if (totalTrap >= 50) rate = Math.min(95, rate + 5)
  }
  // Fill ratio penalty
  const fillRatio = assigned.length / quest.slots
  if (fillRatio < 0.5)       rate = Math.max(5, rate - 15)
  else if (fillRatio < 0.75) rate = Math.max(5, rate - 5)
  // 심각한 컨디션 페널티 (개별 적용)
  for (const m of assigned) {
    if (m.condition < 20)      rate = Math.max(5, rate - 35)
    else if (m.condition < 35) rate = Math.max(5, rate - 20)
    else if (m.condition < 50) rate = Math.max(5, rate - 10)
  }
  // 케미 점수 보정
  const chem = calcChemistryScore(assigned)
  if      (chem >= 80) rate = Math.min(95, rate + 12)
  else if (chem < 40)  rate = Math.max(5,  rate - 18)
  else if (chem < 60)  rate = Math.max(5,  rate - 8)
  // 같은 종족 시너지: 파티 내 동일 종족 2명 이상 시 보너스
  const raceCounts = assigned.reduce<Record<string, number>>((acc, m) => {
    acc[m.race] = (acc[m.race] ?? 0) + 1; return acc
  }, {})
  for (const count of Object.values(raceCounts)) {
    if (count >= 2) rate = Math.min(95, rate + (count - 1) * 5)
  }
  // 사기 낮으면 성공률 패널티
  for (const m of assigned) {
    const mor = m.morale ?? 70
    if      (mor < 30) rate = Math.max(5, rate - 15)
    else if (mor < 50) rate = Math.max(5, rate - 8)
  }
  return Math.max(5, Math.min(95, rate))
}

// calcMercDeathRisk — 사망률은 등급이 아닌 퀘스트 종류·파티 구성·능력치 조합으로 결정
// party: 이 퀘스트에 배치된 전체 용병 배열
function calcMercDeathRisk(quest: Quest, merc: Mercenary, party: Mercenary[]): number {
  let risk = quest.deathRisk
  const partySize = party.length

  // ── 0. 파티 전력 vs 요구 전력 — 전력 부족 시 사망률 급증 ──
  const totalPartyEff = party.reduce((s, m) => s + effPowerVs(m, quest.element), 0)
  const powerRatio = totalPartyEff / quest.difficulty
  if      (powerRatio < 0.4) risk *= 5.0   // 심각한 전력 부족: 학살 수준
  else if (powerRatio < 0.6) risk *= 3.0   // 전력 크게 부족
  else if (powerRatio < 0.8) risk *= 1.8   // 전력 부족
  else if (powerRatio < 0.95) risk *= 1.2  // 약간 부족
  else if (powerRatio >= 1.5) risk *= 0.6  // 압도적 전력: 위험 감소

  // ── 1. 퀘스트 종류별 요구 능력치 ──────────────────
  // 함정 퀘스트: 도적·궁수 대폭 생존율 향상
  if (quest.trapFocus && canTrap(merc)) {
    risk *= Math.max(0.2, 1.8 - (merc.trap_disarm + eqTrap(merc)) / 25)
  } else if (quest.conditionDrain >= 20 && canTrap(merc)) {
    risk *= Math.max(0.45, 1.5 - (merc.trap_disarm + eqTrap(merc)) / 40)
  }
  // 전투형 (deathRisk ≥ 0.12): 공격력이 낮으면 적에게 압도됨
  if (quest.deathRisk >= 0.12) {
    const atkFactor = Math.max(0.55, 1.45 - (merc.stats.공격력 + eqAtk(merc)) / 55)
    risk *= atkFactor
  }
  // 장기 원정형 (duration ≥ 4): 생존율이 시간에 따라 복리로 중요해짐
  if (quest.duration >= 4) {
    const durFactor = Math.max(0.5, 1.35 - (merc.stats.생존율 + eqSurv(merc)) / 75)
    risk *= durFactor
  }

  // ── 2. 개인 생존율 스탯 (항상 적용) ──────────────
  risk *= Math.max(0.28, 1 - (merc.stats.생존율 + eqSurv(merc)) / 120)
  // ── 2b. 심각한 컨디션 패널티 ─────────────────────
  if      (merc.condition < 20) risk *= 4.0
  else if (merc.condition < 35) risk *= 2.5
  else if (merc.condition < 50) risk *= 1.5

  // ── 3. 파티 구성 시너지 ────────────────────────────
  const partyClasses = party.map(m => m.class)
  const hasHealer  = partyClasses.includes('성직자')
  const hasRogue   = partyClasses.includes('도적')

  // 성직자: 파티 전원 회복 → 사망률 대폭 감소
  if (hasHealer) risk *= 0.85
  // 도적/궁수: 함정 퀘스트에서 파티 전원 보호
  if (quest.trapFocus && (hasRogue || partyClasses.includes('궁수'))) risk *= 0.70

  // ── 4. 소규모 파티 페널티 — 등급 무관, 스탯 기반 ─
  if (partySize < 3) {
    // 지원 부재 시 개인 생존율에 따라 패널티가 달라짐
    // 생존율 100이면 패널티 없음, 0이면 최대 2.0배
    const survNorm = merc.stats.생존율 / 100  // 0~1
    const backupPenalty = 1.0 + (1 - partySize / 3) * (1.2 - survNorm * 0.9)
    risk *= backupPenalty
  }

  // ── 5. 파티 평균 협조성 — 높을수록 유기적 전술 가능 ──
  const avgCoop = party.reduce((s, m) => s + m.traits.cooperation, 0) / partySize
  const coopFactor = Math.max(0.72, 1.25 - avgCoop / 65)
  risk *= coopFactor

  // ── 6. 직업별 고유 사망률 특성 ──────────────────────
  risk *= CLASS_TRAITS[merc.class].deathRiskMultiplier
  risk *= calcTraitDeathRiskMultiplier(quest, merc, party)

  // ── 7. 파티 내 상대 전력 — 가장 약한 유닛이 먼저 쓰러짐 ──
  // 파티 평균 실효 전력 대비 이 유닛이 얼마나 약한가를 사망률에 반영
  // relStrength < 1 → 평균보다 약함 → 사망률 급증
  // relStrength > 1 → 평균보다 강함 → 사망률 완만 감소
  if (partySize >= 2) {
    const partyAvgEff = party.reduce((s, m) => s + effPowerVs(m, quest.element), 0) / partySize
    const mercEff = effPowerVs(merc, quest.element)
    const relStrength = mercEff / Math.max(1, partyAvgEff)
    // pow(1/rel, 0.75): rel=1.0 → ×1.0, rel=0.5 → ×1.68, rel=0.3 → ×2.4, rel=1.5 → ×0.74
    const relFactor = Math.max(0.65, Math.min(2.4, Math.pow(1 / Math.max(0.1, relStrength), 0.75)))
    risk *= relFactor
  }

  // ── 7b. 케미 점수 보정 ──────────────────────────────
  const chem = calcChemistryScore(party)
  if      (chem >= 80) risk *= 0.78
  else if (chem < 40)  risk *= 1.30
  else if (chem < 60)  risk *= 1.12

  // ── 8. 속성 일치/상성 사망률 보정 ──────────────────────
  const elemRel = elementRelation(merc.element, quest.element)
  if (elemRel === 'match')             risk *= 0.50
  else if (elemRel === 'advantage')    risk *= 0.85
  else if (elemRel === 'disadvantage') risk *= 1.15
  // ── 9. 패시브 사망률 보정 ──────────────────────────────
  risk *= passiveDeathMod(merc)

  return Math.min(0.98, Math.max(0.01, risk))
}

function getLiveDispatchRisk(quest: Quest, party: Mercenary[]): { success: number; maxDeath: number; highestRiskNames: string[] } {
  const success = calcSuccessRate(quest, party.map(m => m.id), party)
  const deaths = party.map(m => calcMercDeathRisk(quest, m, party))
  if (deaths.length === 0 || !deaths.every(Number.isFinite)) return { success, maxDeath: NaN, highestRiskNames: [] }
  const maxDeath = Math.max(...deaths)
  return { success, maxDeath, highestRiskNames: party.filter((_, i) => deaths[i] === maxDeath).map(m => m.name) }
}

// ── Save System ────────────────────────────────────────────────────────────

// ── Main App ───────────────────────────────────────────────────────────────

function App({ initialSaveSlots }: { initialSaveSlots: (SaveSlotData | null)[] }) {
  // ── Toast ─────────────────────────────────────────
  const { toasts, showToast, removeToast } = useToast()

  // ── State ────────────────────────────────────────
  const [mercs, setMercs] = useState<Mercenary[]>(initialMercenaries)
  const [activeQuests, setActiveQuests] = useState<ActiveQuest[]>([])
  const [gateArrivals, setGateArrivals] = useState<Mercenary[]>(() =>
    Array.from({ length: 4 }, () => generateMercenary(0))
  )
  const ARRIVAL_INTERVAL_MS = 8 * 60 * 60 * 1000  // 8시간
  const MORALE_DROP_INTERVAL_MS = 12 * 60 * 60 * 1000  // 12시간
  const [nextArrivalTime, setNextArrivalTime] = useState(() => Date.now() + ARRIVAL_INTERVAL_MS)
  const [nextMoraleDropAt, setNextMoraleDropAt] = useState(() => Date.now() + MORALE_DROP_INTERVAL_MS)
  const [buildings, setBuildings] = useState<GuildBuildings>({
    hall: 1, barracks: 1, training: 1, tavern: 0, infirmary: 0
  })
  const [state, setState] = useState<CampaignState>({
    day: 1, gold: 380, fame: 5, morale: 80, crystals: 5,
    lastDayDate: new Date().toISOString().slice(0, 10),
  })
  const [questLog, setQuestLog] = useState<string[]>(['길드가 설립되었습니다. 계약을 수행해 명성을 쌓으세요.'])

  // UI state
  const [selectedMercId, setSelectedMercId] = useState<string | null>(null)
  const [pendingAssign, setPendingAssign] = useState<Record<string, string[]>>({}) // questId → mercIds[]
  const [selectedMercDetail, setSelectedMercDetail] = useState<Mercenary | null>(null)
  const [activeTab, setActiveTab] = useState<'quests' | 'buildings'>('quests')
  const [showTutorial, setShowTutorial] = useState(true)
  const [learningProgress, setLearningProgress] = useState(createLearningProgress)
  const [contractFollowup, setContractFollowup] = useState(() => createContractFollowup())
  const followupRef = useRef(contractFollowup)
  followupRef.current = contractFollowup
  const telemetryRef = useRef<ReturnType<typeof createGuildTelemetry> | null>(null)
  if (!telemetryRef.current) telemetryRef.current = createGuildTelemetry(ALL_QUESTS.map(q => q.id), Object.keys(BUILDING_INFO))
  useEffect(() => { telemetryRef.current!.flush() }, [activeQuests, state, buildings])
  const claimedCompletions = useRef(new Set<string>())
  const updateContractFollowup = (next: ContractFollowupState) => {
    followupRef.current = next
    setContractFollowup(next)
  }
  const claimCompletion = (aq: ActiveQuest) => {
    const key = completionToken(aq)
    if (claimedCompletions.current.has(key)) return false
    claimedCompletions.current.add(key)
    if (claimedCompletions.current.size > 128) claimedCompletions.current.delete(claimedCompletions.current.values().next().value!)
    return true
  }
  const [activeHint, setActiveHint] = useState<typeof HINT_STEPS[0] | null>(null)
  const shownHintsRef = useRef<Set<string>>(loadShownHints())
  const [draggingMercId, setDraggingMercId] = useState<string | null>(null)
  const [selectedRoomId, setSelectedRoomId] = useState<RoomId | null>(null)
  const [dropTargetRoom, setDropTargetRoom] = useState<RoomId | null>(null)
  const [sceneFocusId, setSceneFocusId] = useState<SceneFocusId | null>(null)
  const [manualSceneCamera, setManualSceneCamera] = useState<{ scale: number; origin: string } | null>(null)
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [showQuestModal, setShowQuestModal] = useState(false)
  const [showMercModal, setShowMercModal] = useState(false)
  const [showLogModal, setShowLogModal] = useState(false)
  const [showSoulOverflowModal, setShowSoulOverflowModal] = useState(false)
  const [battleResults, setBattleResults] = useState<Array<{ questName: string; success: boolean; lines: string[] }>>([])
  const [battleResultPage, setBattleResultPage] = useState(0)
  const [journeyCue, setJourneyCue] = useState<JourneyCue | null>(null)
  const journeySeq = useRef(0)
  const startJourney = (cue: Omit<JourneyCue, 'id'>) => setJourneyCue({ ...cue, id: ++journeySeq.current })
  const showReturn = (r: ReturnPresentation) => startJourney({ kind: 'return', tone: r.tone, participants: r.participants })
  const clearJourney = useCallback((id: number) => setJourneyCue(c => (c && c.id === id ? null : c)), [])
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>([])
  const [showStoryModal, setShowStoryModal] = useState(false)
  const [storyContent, setStoryContent] = useState<{ questName: string; chainName: string; title: string; lines: string[] } | null>(null)
  const [saveSlots, setSaveSlots] = useState<(SaveSlotData | null)[]>(initialSaveSlots)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const saveInFlight = useRef(false)
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  const scale = 1 // UI stays readable; scene camera zoom is independent.
  const [zoomDelta, setZoomDelta] = useState(0)
  const uiZoom = Math.max(0.75, Math.min(1.5, scale + zoomDelta))
  const [previewArrival, setPreviewArrival] = useState<Mercenary | null>(null)
  const [roomMercPreview, setRoomMercPreview] = useState<Mercenary | null>(null)
  const sceneTouchRef = useRef<{ distance: number; centerX: number; centerY: number } | null>(null)
  const sceneViewportRef = useRef<HTMLDivElement | null>(null)
  const [scenePan, setScenePan] = useState({ x: 0, y: 0 })
  const [isScenePanning, setIsScenePanning] = useState(false)
  const scenePanDrag = useRef<{ id: number; x: number; y: number; start: { x: number; y: number }; moved: boolean } | null>(null)
  const suppressSceneClick = useRef(false)
  const [sceneSize, setSceneSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = sceneViewportRef.current
    if (!el) return
    const update = () => setSceneSize(prev => prev.width === el.clientWidth && prev.height === el.clientHeight ? prev : { width: el.clientWidth, height: el.clientHeight })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    update()
    return () => observer.disconnect()
  }, [])
  const sceneFit = useMemo(() => fitSceneToViewport(sceneSize.width, sceneSize.height), [sceneSize.width, sceneSize.height])

  useEffect(() => {
    const update = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>('.gm-game-shell')
    const hud = shell?.querySelector<HTMLElement>('.gm-hud')
    const toolbar = shell?.querySelector<HTMLElement>('.gm-toolbar')
    if (!shell || !hud || !toolbar) return
    const update = () => shell.style.setProperty('--gm-content-top', `${hud.offsetHeight + toolbar.offsetHeight}px`)
    const observer = new ResizeObserver(update)
    observer.observe(hud)
    observer.observe(toolbar)
    update()
    return () => observer.disconnect()
  }, [])
  const [questPool, setQuestPool] = useState<string[]>(() => drawQuestPool(1, [], 5))
  const [roomLevels, setRoomLevels] = useState<Record<string, number>>({ 길드마스터룸: 1, 훈련소: 1, 식당: 1 })
  // Equipment / Merchant / Dungeon state
  const [guildInventory, setGuildInventory] = useState<Equipment[]>([])
  const [merchantState, setMerchantState] = useState<MerchantState | null>(null)
  const [activeDungeon, setActiveDungeon] = useState<ActiveDungeon | null>(null)
  const [activeExpedition, setActiveExpedition] = useState<ActiveExpedition | null>(null)
  const [expeditionNextAt, setExpeditionNextAt] = useState(0)
  const [showEquipModal, setShowEquipModal] = useState<string | null>(null)
  const [showMerchant, setShowMerchant] = useState(false)
  const [showDungeon, setShowDungeon] = useState(false)
  const [showExpedition, setShowExpedition] = useState(false)
  const [pendingDrop, setPendingDrop] = useState<Equipment | null>(null)
  const [pendingBonusOffers, setPendingBonusOffers] = useState<SpecialBonusOffer[]>([])
  const [questMaterials, setQuestMaterials] = useState<QuestMaterialStock>({ ...EMPTY_QUEST_MATERIALS })
  const [questItems, setQuestItems] = useState<QuestItem[]>([])
  const [showLootWarehouse, setShowLootWarehouse] = useState(false)
  const [manualBonusMercId, setManualBonusMercId] = useState<string | null>(null)
  const [questsCompletedToday, setQuestsCompletedToday] = useState(0)
  const [deathsToday, setDeathsToday] = useState(0)
  const [goalsClaimed, setGoalsClaimed] = useState<Set<string>>(new Set())
  const lastGuildRankRef = useRef(computeGuildLevel(state.fame))
  // Town smithy + automatic-combat contract (src/utils/townBattle.ts). Separate from legacy activeQuests.
  const [townState, setTownState] = useState<TownState>(createTownState)
  const townRef = useRef(townState)
  townRef.current = townState
  const settledTownIds = useRef(new Set<string>())
  // Town transactions read/advance this synchronously so rapid repeat clicks never spend the same gold/ore twice.
  const townWalletRef = useRef<TownWallet>({ gold: state.gold, ore: questMaterials.ore ?? 0 })
  townWalletRef.current = { gold: state.gold, ore: questMaterials.ore ?? 0 }
  const [showTown, setShowTown] = useState(false)
  const [townViewer, setTownViewer] = useState<'live' | 'replay' | null>(null)
  const [townNow, setTownNow] = useState(() => Date.now())

  // ── Derived ──────────────────────────────────────
  const deployedMercIds = useMemo(
    () => new Set([
      ...activeQuests.flatMap(aq => aq.assignedMercIds),
      ...(activeExpedition && !activeExpedition.result ? activeExpedition.assignedMercIds : []),
      ...townPartyIds(townState),
    ]),
    [activeQuests, activeExpedition, townState]
  )
  const pendingMercIds = useMemo(
    () => new Set(Object.values(pendingAssign).flat()),
    [pendingAssign]
  )
  const activeMercCount = useMemo(
    () => mercs.filter(m => m.status !== '영혼').length,
    [mercs]
  )
  const roomOperations = useMemo(() => {
    const diningLv = roomLevels['식당'] ?? 1
    return ROOM_NAMES.map(room => {
      const roomLv = roomLevels[room] ?? 1
      const occupants = mercs.filter(m => m.room === room && m.status === '대기중' && !pendingMercIds.has(m.id))
      const cap = room === '길드마스터룸'
        ? masterCapacity(roomLv)
        : room === '훈련소'
        ? trainingCapacity(roomLv)
        : maxHireCap(diningLv)
      const nextCost = ROOM_UPGRADE_COSTS[room]?.[roomLv - 1] ?? 0
      const canUpgrade = room === '길드마스터룸'
        ? roomLv < 3 && roomLv < masterRoomMaxLevel(state.fame)
        : roomLv < 3 && roomLv < (roomLevels['길드마스터룸'] ?? 1)
      const blocked = room === '길드마스터룸'
        ? roomLv >= masterRoomMaxLevel(state.fame) && roomLv < 3
        : roomLv >= (roomLevels['길드마스터룸'] ?? 1) && roomLv < 3
      const status = occupants.length === 0
        ? '비어 있음'
        : occupants.length >= cap
        ? '가득 참'
        : '운영 중'
      const badge = room === '길드마스터룸'
        ? occupants.length > 0 ? '호감도 관리 중' : '핵심 용병 배치'
        : room === '훈련소'
        ? occupants.length > 0 ? '훈련 중' : '훈련 대기'
        : occupants.length > 0 ? '음식 판매 중' : '판매 인력 필요'
      const dailyIncome = room === '식당' ? calcDiningSalesIncome(roomLv, occupants, state.morale) : null
      const action = room === '길드마스터룸'
        ? `배치 효과: ${ROOM_EFFECTS[room].desc[roomLv - 1]}`
        : room === '훈련소'
        ? `오늘 훈련 가능: ${Math.min(occupants.length, cap)}/${cap}명`
        : '음식 판매 예상'
      const subAction = room === '식당'
        ? `판매 담당 ${Math.min(occupants.length, diningSalesCapacity(roomLv))}/${diningSalesCapacity(roomLv)}명 · 고용 한도 ${activeMercCount}/${cap}명`
        : ''
      const nextEffect = roomLv < 3 ? ROOM_EFFECTS[room].desc[roomLv] : '최대 레벨'
      const recommendation = room === '길드마스터룸'
        ? '주력 용병을 배치해 호감도와 실효 전력을 키우세요.'
        : room === '훈련소'
        ? '저레벨 용병을 배치하면 매일 경험치를 얻습니다.'
        : occupants.length < diningSalesCapacity(roomLv)
        ? `판매 담당을 ${diningSalesCapacity(roomLv) - occupants.length}명 더 배치하면 일일 수익이 오릅니다.`
        : '판매 인력이 충분합니다. 남는 용병은 훈련소나 퀘스트에 보내세요.'
      return { room, roomLv, occupants, cap, nextCost, canUpgrade, blocked, status, badge, action, dailyIncome, subAction, nextEffect, recommendation }
    })
  }, [activeMercCount, mercs, pendingMercIds, roomLevels, state.fame, state.morale])
  const selectedRoomOperation = useMemo(
    () => roomOperations.find(r => r.room === selectedRoomId) ?? null,
    [roomOperations, selectedRoomId]
  )
  const sceneFocus = sceneFocusId
    ? { ...SCENE_FOCUS[sceneFocusId], origin: focusOriginFor(sceneFit, sceneFocusId === '외부' ? EXTERIOR_ZONE : ROOM_ZONES[sceneFocusId], sceneSize.width || 1, sceneSize.height || 1) }
    : null
  const roomAgents = useMemo(
    () => {
      const agents = deriveRoomAgents(mercs, pendingMercIds)
      return agents.map(agent => ({ ...agent, roam: roomRoamRange(agent.merc.room, agent.slot, agents.filter(a => a.merc.room === agent.merc.room).map(a => a.slot)) }))
    },
    [mercs, pendingMercIds]
  )
  const guildRank = useMemo(() => getGuildRank(state.fame), [state.fame])
  const currentLearningQuest = getLearningQuest(learningProgress)
  useEffect(() => {
    if (Object.values(pendingAssign).some(slots => slots.some(Boolean))) {
      setLearningProgress(prev => advanceLearningProgress(prev, { type: 'partyPrepared' }))
    }
  }, [pendingAssign])
  useEffect(() => {
    const inspected = selectedMercDetail ?? roomMercPreview
    if (!inspected || showTutorial) return
    setLearningProgress(prev => {
      const viewed = advanceLearningProgress(prev, { type: 'rosterViewed' })
      return inspected.status !== '파견중' ? advanceLearningProgress(viewed, { type: 'conditionReviewed' }) : viewed
    })
  }, [selectedMercDetail?.id, roomMercPreview?.id, showTutorial])
  // Opening a real roster/contract surface replaces the welcome so actual detail clicks count.
  useEffect(() => {
    if (showMercModal || showQuestModal) setShowTutorial(false)
  }, [showMercModal, showQuestModal])

  // Navigation only: each target closes the other learning surfaces so roster/contract/result never stack.
  const handleLearningAction = (action: string) => {
    if (action === 'openRoster') {
      setShowQuestModal(false)
      setShowLogModal(false)
      setSelectedMercDetail(null)
      setRoomMercPreview(null)
      setShowMercModal(true)
    } else if (action === 'openResult' && learningProgress.result) {
      const snapshot = learningProgress.result
      const index = battleResults.findIndex(page => page.questName === snapshot.questName && page.success === snapshot.success && JSON.stringify(page.lines) === JSON.stringify(snapshot.lines))
      if (index < 0) setBattleResults(prev => [...prev, { questName: snapshot.questName, success: snapshot.success, lines: [...snapshot.lines] }])
      setBattleResultPage(index < 0 ? battleResults.length : index)
      setShowMercModal(false)
      setShowQuestModal(false)
      setShowLogModal(true)
    } else {
      setShowMercModal(false)
      setShowLogModal(false)
      setShowQuestModal(true)
    }
  }
  const sceneCamera = manualSceneCamera
    ? { ...manualSceneCamera, label: '사용자 확대' }
    : sceneFocus
      ? sceneFocus
      : { scale: 1, origin: 'center center', label: '' }
  const sceneCameraRef = useRef(sceneCamera)
  sceneCameraRef.current = sceneCamera
  const isSceneZoomed = sceneCamera.scale > SCENE_RESET_ZOOM || Math.abs(scenePan.x) > 1 || Math.abs(scenePan.y) > 1
  useEffect(() => {
    setScenePan(prev => {
      const next = clampScenePan(prev, sceneFit, sceneSize, sceneCamera)
      return Math.abs(next.x - prev.x) < 0.001 && Math.abs(next.y - prev.y) < 0.001 ? prev : next
    })
  }, [sceneFit, sceneSize, sceneCamera.scale, sceneCamera.origin])
  const handleScenePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    suppressSceneClick.current = false
    if (!e.isPrimary || e.button !== 0 || showTutorial || showQuestModal || showMercModal || showSaveModal || showLogModal || previewArrival || roomMercPreview) return
    if ((e.target as Element).closest('button:not(.gm-exterior-zone), [role="button"], input, select, textarea, a, summary, .gm-room-control')) return
    scenePanDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: scenePan, moved: false }
  }
  const handleScenePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = scenePanDrag.current
    if (!drag || drag.id !== e.pointerId) return
    if (e.pointerType !== 'touch' && (e.buttons & 1) === 0) {
      scenePanDrag.current = null; setIsScenePanning(false); return
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    if (!drag.moved) { drag.moved = true; e.currentTarget.setPointerCapture(e.pointerId); setIsScenePanning(true) }
    suppressSceneClick.current = true
    e.preventDefault()
    const next = clampScenePan({ x: drag.start.x + dx, y: drag.start.y + dy }, sceneFit, sceneSize, sceneCamera)
    setScenePan(prev => next.x === prev.x && next.y === prev.y ? prev : next)
  }
  const handleScenePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    // Touch implicit capture transfers from a room surface to the viewport on the first move.
    if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return
    if (scenePanDrag.current?.id !== e.pointerId) return
    scenePanDrag.current = null; setIsScenePanning(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    if (e.type === 'pointercancel' || e.type === 'lostpointercapture') suppressSceneClick.current = false
  }
  const focusRoom = (room: RoomId) => {
    setScenePan({ x: 0, y: 0 })
    setSelectedRoomId(room)
    setManualSceneCamera(null)
    setSceneFocusId(room)
  }
  const resetSceneCamera = () => {
    setScenePan({ x: 0, y: 0 })
    setManualSceneCamera(null)
    setSceneFocusId(null)
  }
  const zoomSceneAt = useCallback((clientX: number, clientY: number, delta: number) => {
    const target = document.querySelector('[data-scene-viewport="true"]') as HTMLElement | null
    if (!target) return
    const rect = target.getBoundingClientRect()
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100))
    const currentScale = sceneCameraRef.current.scale
    const nextScale = Math.max(SCENE_MIN_ZOOM, Math.min(SCENE_MAX_ZOOM, currentScale + delta))
    if (nextScale <= SCENE_RESET_ZOOM) {
      sceneCameraRef.current = { scale: 1, origin: 'center center', label: '' }
      resetSceneCamera()
      return
    }
    setSceneFocusId(null)
    sceneCameraRef.current = { scale: nextScale, origin: `${x.toFixed(1)}% ${y.toFixed(1)}%`, label: '사용자 확대' }
    setManualSceneCamera({ scale: nextScale, origin: `${x.toFixed(1)}% ${y.toFixed(1)}%` })
  }, [manualSceneCamera?.scale, sceneFocus?.scale])
  const handleSceneWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.gm-room-control')) return
    if (showQuestModal || showMercModal || previewArrival || roomMercPreview || showSaveModal || showLogModal || showTutorial) return
    e.preventDefault()
    const sensitivity = e.ctrlKey ? 0.006 : 0.0018
    zoomSceneAt(e.clientX, e.clientY, -e.deltaY * sensitivity)
  }, [previewArrival, roomMercPreview, showLogModal, showMercModal, showQuestModal, showSaveModal, showTutorial, zoomSceneAt])
  const getTouchCameraPoint = (touches: React.TouchList) => {
    const a = touches[0]
    const b = touches[1]
    const centerX = (a.clientX + b.clientX) / 2
    const centerY = (a.clientY + b.clientY) / 2
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    return { centerX, centerY, distance }
  }
  const handleSceneTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length > 1) { scenePanDrag.current = null; setIsScenePanning(false) }
    if (e.touches.length !== 2) {
      sceneTouchRef.current = null
      return
    }
    sceneTouchRef.current = getTouchCameraPoint(e.touches)
  }, [])
  const handleSceneTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 2 || !sceneTouchRef.current) return
    e.preventDefault()
    const next = getTouchCameraPoint(e.touches)
    const prev = sceneTouchRef.current
    const pinchDelta = (next.distance - prev.distance) / 180
    const verticalDragDelta = (prev.centerY - next.centerY) / 520
    zoomSceneAt(next.centerX, next.centerY, pinchDelta + verticalDragDelta)
    sceneTouchRef.current = next
  }, [zoomSceneAt])
  const handleSceneTouchEnd = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) sceneTouchRef.current = null
  }, [])
  // ── Game logic ───────────────────────────────────

  const log = (msg: string) => setQuestLog(prev => [...prev, msg].slice(-20))

  useEffect(() => {
    const nextLevel = computeGuildLevel(state.fame)
    if (nextLevel > lastGuildRankRef.current) {
      const nextRank = GUILD_RANKS[nextLevel - 1]
      log(`🏅 길드 랭크 상승: ${nextRank.name}! ${nextRank.perk}`)
    }
    lastGuildRankRef.current = nextLevel
  }, [state.fame])

  // ── Equipment / Merchant / Dungeon hooks ─────────────────────────────────
  const { buyFromMerchant } = useMerchant({
    merchantState,
    setMerchantState,
    guildLevel: computeGuildLevel(state.fame),
    log,
  })

  const { onFloorCleared, onFloorFailed, abandonDungeon } = useDungeon({
    activeDungeon,
    setActiveDungeon,
    guildInventory,
    setGuildInventory,
    log,
    onReward: (gold, fame) => {
      setState(prev => ({ ...prev, gold: prev.gold + gold, fame: prev.fame + fame }))
    },
  })

  const showHint = useCallback((id: string) => {
    if (shownHintsRef.current.has(id)) return
    const hint = HINT_STEPS.find(h => h.id === id)
    if (!hint) return
    shownHintsRef.current.add(id)
    persistShownHints(shownHintsRef.current)
    setActiveHint(hint)
  }, [])

  // 용병 고용 힌트: 인트로 닫힌 후 첫 도착 용병 확인 시
  useEffect(() => {
    if (!showTutorial && !currentLearningQuest && gateArrivals.length > 0) showHint('hire')
  }, [showTutorial, !!currentLearningQuest, gateArrivals.length, showHint])

  // 퀘스트 힌트: 계약 관리 패널 처음 열 때
  useEffect(() => {
    if (showQuestModal && !currentLearningQuest) showHint('quest')
  }, [showQuestModal, !!currentLearningQuest, showHint])

  // 자원 관리 힌트: Day 2로 넘어갈 때
  useEffect(() => {
    if (state.day >= 2 && !currentLearningQuest) showHint('economy')
  }, [state.day, !!currentLearningQuest, showHint])

  // 성장 힌트: 첫 퀘스트 성공 후
  useEffect(() => {
    if (!currentLearningQuest && questLog.some(l => l.startsWith('✅'))) showHint('growth')
  }, [questLog, !!currentLearningQuest, showHint])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) resetSceneCamera()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const hireMerc = (merc: Mercenary) => {
    if (state.gold < merc.cost) { log(`금화 부족: ${merc.name} 고용 불가 (${merc.cost}G 필요)`); return }
    const hireCap = maxHireCap(roomLevels['식당'] ?? 1)
    if (mercs.length >= hireCap) { log(`고용 한도 초과! 식당을 업그레이드하세요. (최대 ${hireCap}명)`); return }
    setState(prev => ({ ...prev, gold: prev.gold - merc.cost }))
    setMercs(prev => [...prev, { ...merc, status: '대기중', room: '식당' }])
    setGateArrivals(prev => prev.filter(m => m.id !== merc.id))
    log(`${merc.name}(${merc.grade}급 ${merc.class}) 고용! -${merc.cost}G`)
  }

  const refreshArrivals = () => {
    if (state.gold < ARRIVAL_REFRESH_COST) { log(`금화 부족: 새로고침 불가 (${ARRIVAL_REFRESH_COST}G)`); return }
    setState(prev => ({ ...prev, gold: prev.gold - ARRIVAL_REFRESH_COST }))
    const diningLv = roomLevels['식당'] ?? 1
    const cnt = arrivalCount(buildings.barracks) + diningArrivalBonus(diningLv)
    const recruitLevel = rollRecruitLevel(buildings)
    setGateArrivals(Array.from({ length: cnt }, () => generateMercenary(buildings.tavern + diningTavernBonus(diningLv), false, { level: recruitLevel })))
    log(`🔄 도착 목록 새로고침 (-${ARRIVAL_REFRESH_COST}G) · 신병 Lv${recruitLevel}`)
  }

  const premiumRefreshArrivals = () => {
    const crystals = state.crystals ?? 0
    if (crystals < PREMIUM_REFRESH_COST) { log(`수정 부족: 고급 새로고침 불가 (💎${PREMIUM_REFRESH_COST} 필요)`); return }
    setState(prev => ({ ...prev, crystals: (prev.crystals ?? 0) - PREMIUM_REFRESH_COST }))
    const diningLv = roomLevels['식당'] ?? 1
    const cnt = arrivalCount(buildings.barracks) + diningArrivalBonus(diningLv)
    const recruitLevel = rollRecruitLevel(buildings)
    setGateArrivals(Array.from({ length: cnt }, () => generateMercenary(buildings.tavern + diningTavernBonus(diningLv), true, { level: recruitLevel })))
    log(`💎 고급 새로고침! B급 이상 보장 · 신병 Lv${recruitLevel} (-${PREMIUM_REFRESH_COST}💎)`)
  }

  const dismissArrival = (mercId: string) => {
    setGateArrivals(prev => prev.filter(m => m.id !== mercId))
  }

  const DEPARTURE_NOTICE_MS = 7 * 24 * 60 * 60 * 1000  // 7 real days

  const dismissMerc = (merc: Mercenary) => {
    if (merc.status === '파견중') { log(`${merc.name}은 파견 중이라 해고할 수 없습니다.`); return }
    if (merc.leavingAt) { log(`${merc.name}은 이미 퇴단 예고 중입니다.`); return }
    const leavingAt = Date.now() + DEPARTURE_NOTICE_MS
    setMercs(prev => prev.map(m => m.id === merc.id ? { ...m, leavingAt } : m))
    setSelectedMercDetail(null)
    setRoomMercPreview(null)
    log(`📜 ${merc.name}이(가) 퇴단을 예고했습니다. 7일 후 길드를 떠납니다.`)
  }

  /** Roll for quest drop and dungeon trigger */
  const rollQuestExtras = (
    quest: Quest,
    success: boolean,
    existingDungeon: ActiveDungeon | null,
  ): { drop: Equipment | null; dungeon: ActiveDungeon | null } => {
    if (!success) return { drop: null, dungeon: null }
    const drop = rollQuestDrop(quest.difficulty)
    let dungeon: ActiveDungeon | null = null
    if (!existingDungeon) {
      const tier = questTier(quest.difficulty)
      if (Math.random() < DUNGEON_TRIGGER_CHANCE[tier]) {
        dungeon = createDungeon(quest.difficulty, tier)
      }
    }
    return { drop, dungeon }
  }

  const equipItem = (mercId: string, slot: EquipSlot, itemId: string | null) => {
    setMercs(prev => prev.map(m => {
      if (m.id !== mercId) return m
      const oldId = m.equipment[slot]
      let newInventory = [...guildInventory]
      if (itemId) newInventory = newInventory.filter(e => e.id !== itemId)
      if (oldId) {
        const oldItem = findEquip(oldId)
        if (oldItem) newInventory = [...newInventory, oldItem]
      }
      setGuildInventory(() => newInventory)
      return { ...m, equipment: { ...m.equipment, [slot]: itemId } }
    }))
    if (itemId) {
      showToast('장비 장착 완료!')
    } else {
      showToast('장비 해제 완료!')
    }
  }

  const acceptDrop = (item: Equipment) => {
    if (guildInventory.length >= 40) {
      log('인벤토리 가득 참 — 전리품 획득 불가')
      setPendingDrop(null)
      return
    }
    setGuildInventory(prev => [...prev, item])
    log(`[${item.icon} ${item.name} ${item.grade}등급] 길드 인벤토리에 추가!`)
    setPendingDrop(null)
  }

  const rejectDrop = (item: Equipment) => {
    const candidates = mercs.filter(m => m.status !== '영혼' && m.status !== '파견중')
    const target = candidates.find(m => {
      const currentId = m.equipment[item.slot]
      if (!currentId) return true
      const current = findEquip(currentId)
      return current ? powerScore(item) > powerScore(current) : true
    })
    if (target && Math.random() < 0.7) {
      equipItem(target.id, item.slot, item.id)
      log(`${target.name} 새 장비 [${item.name}] 착용`)
      setMercs(prev => prev.map(m => m.id === target.id ? { ...m, morale: Math.min(100, (m.morale ?? 70) + 8) } : m))
    } else {
      log(`[${item.name}] 소멸`)
    }
    setPendingDrop(null)
  }

  const resolveSpecialBonus = (paid: boolean) => {
    const offer = pendingBonusOffers[0]
    if (!offer) return
    if (paid && state.gold < offer.cost) {
      showToast(`골드가 부족합니다. 특별보수 ${offer.cost}G 필요`)
      return
    }

    const applyDecision = (merc: Mercenary): Mercenary => {
      if (!offer.participantIds.includes(merc.id) || merc.status === '영혼') return merc
      return { ...merc, ...applySpecialBonusStats(merc, offer, paid) }
    }
    setMercs(prev => prev.map(applyDecision))
    setSelectedMercDetail(prev => prev ? applyDecision(prev) : prev)
    if (paid) {
      setState(prev => ({ ...prev, gold: Math.max(0, prev.gold - offer.cost) }))
      log(`🎁 [${offer.questName}] 특별보수 ${offer.cost}G 지급 — 생존자 충성·사기·컨디션 상승`)
      showToast(`특별보수 지급! 충성 +${offer.loyaltyGain}`)
    } else {
      log(`💢 [${offer.questName}] 특별보수 미지급 — 생존자 충성·사기·컨디션 하락`)
      showToast('특별보수를 지급하지 않았습니다.')
    }
    setPendingBonusOffers(prev => prev.slice(1))
  }

  const grantManualBonus = (tier: typeof MANUAL_BONUS_TIERS[number]) => {
    const target = mercs.find(m => m.id === manualBonusMercId)
    if (!target || target.status === '영혼') return
    if (state.gold < tier.cost) { showToast(`${tier.label} 지급에 ${tier.cost}G가 필요합니다.`); return }
    const update = (m: Mercenary): Mercenary => m.id !== target.id ? m : ({ ...m,
      loyalty: Math.min(100, (m.loyalty ?? 50) + tier.loyalty),
      morale: Math.min(100, (m.morale ?? 70) + tier.morale),
      condition: Math.min(100, m.condition + tier.condition),
    })
    setState(prev => ({ ...prev, gold: prev.gold - tier.cost }))
    setMercs(prev => prev.map(update))
    setSelectedMercDetail(prev => prev ? update(prev) : prev)
    log(`🎁 ${target.name}에게 ${tier.label} ${tier.cost}G 지급 — 충성 +${tier.loyalty}, 사기 +${tier.morale}, 컨디션 +${tier.condition}`)
    setManualBonusMercId(null)
  }

  const assignMerc = (questId: string, slotIdx: number) => {
    if (!selectedMercId) return
    const quest = ALL_QUESTS.find(q => q.id === questId)
    if (!quest) return
    setPendingAssign(prev => {
      const current = prev[questId] ?? Array(quest.slots).fill(null) as (string|null)[]
      const next = [...current] as (string|null)[]
      // Remove this merc from any other slot first
      for (let i = 0; i < next.length; i++) if (next[i] === selectedMercId) next[i] = null
      next[slotIdx] = selectedMercId
      return { ...prev, [questId]: next as string[] }
    })
    setSelectedMercId(null)
  }

  const recommendQuestParty = (quest: Quest) => {
    const alreadyPending = new Set(Object.entries(pendingAssign)
      .filter(([qid]) => qid !== quest.id)
      .flatMap(([, slots]) => slots.filter(Boolean)))
    const candidates = mercs
      .filter(m => m.status === '대기중' && !deployedMercIds.has(m.id) && !alreadyPending.has(m.id) && m.condition - getRepeatDispatchDrain(m, state.day) >= 10)
      .map(m => {
        const elementScore = m.element === quest.element ? 35 : elementRelation(m.element, quest.element) === 'advantage' ? 24 : elementRelation(m.element, quest.element) === 'disadvantage' ? -12 : 0
        const trapScore = quest.trapFocus && canTrap(m) ? 28 + Math.round((m.trap_disarm + eqTrap(m)) * 0.15) : 0
        const conditionScore = Math.round(m.condition * 0.18)
        return { m, score: effPowerVs(m, quest.element) + elementScore + trapScore + conditionScore }
      })
      .sort((a, b) => b.score - a.score)
    const picked = candidates.slice(0, quest.slots).map(x => x.m.id)
    if (picked.length === 0) {
      log('추천 편성 가능한 대기 용병이 없습니다.')
      return
    }
    setPendingAssign(prev => {
      const cleaned: Record<string, string[]> = Object.fromEntries(
        Object.entries(prev).map(([qid, slots]) => [qid, slots.map(s => picked.includes(s) ? null : s) as string[]])
      )
      return { ...cleaned, [quest.id]: [...picked, ...Array(Math.max(0, quest.slots - picked.length)).fill(null)] as string[] }
    })
    const rate = calcSuccessRate(quest, picked, mercs)
    log(`✨ [${quest.name}] 추천 편성 완료: 성공률 ${rate}%`)
  }

  const unassignMerc = (questId: string, slotIdx: number) => {
    setPendingAssign(prev => {
      const current = [...(prev[questId] ?? [])] as (string|null)[]
      current[slotIdx] = null
      return { ...prev, [questId]: current as string[] }
    })
  }

  const launchQuest = (questId: string) => {
    const quest = ALL_QUESTS.find(q => q.id === questId)!
    const slots = (pendingAssign[questId] ?? []).filter(Boolean)
    if (slots.length < 1) {
      log('용병을 최소 1명 배치해야 파견할 수 있습니다.')
      return
    }

    const assignedMercs = slots.map(id => mercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
    // 컨디션 10 미만 → 파견 불가
    const tooTired = assignedMercs.filter(m => m.condition - getRepeatDispatchDrain(m, state.day) < 10)
    if (tooTired.length > 0) {
      log(`⛔ ${tooTired.map(m => m.name).join(', ')} — 연속 파견 소모 적용 후 컨디션 10 미만. 교대하거나 회복시키세요.`)
      return
    }
    const durationMs = calcQuestDurationMs(quest, assignedMercs)
    const completesAt = Date.now() + durationMs
    const mins = Math.round(durationMs / 60000)
    const timeStr = mins >= 60 ? `${Math.floor(mins / 60)}시간 ${mins % 60}분` : `${mins}분`
    const dispatchId = crypto.randomUUID()
    const newAQ: ActiveQuest = { questId, assignedMercIds: slots, completesAt, durationMs, dispatchId }
    updateContractFollowup(commitContractFollowup(followupRef.current, questId, dispatchId))
    setLearningProgress(prev => advanceLearningProgress(prev, { type: 'dispatched', questId, participantIds: slots, partySnapshot: snapshotLearningParty(assignedMercs) }))
    guildAudio.play('dispatch')
    setActiveQuests(prev => [...prev, newAQ])
    telemetryRef.current!.dispatch(newAQ)
    startJourney({ kind: 'depart', tone: 'safe', participants: departureParticipants(assignedMercs) })
    setShowQuestModal(false)
    const repeatDispatches = assignedMercs.filter(m => getRepeatDispatchDrain(m, state.day) > 0)
    setMercs(prev => prev.map(m => slots.includes(m.id)
      ? { ...m, status: '파견중', condition: m.condition - getRepeatDispatchDrain(m, state.day), lastContractDay: state.day }
      : m))
    if (repeatDispatches.length > 0) log(`연속 파견 · ${repeatDispatches.map(m => m.name).join(', ')} 컨디션 -${REPEAT_DISPATCH_DRAIN}`)
    setPendingAssign(prev => { const n = { ...prev }; delete n[questId]; return n })
    setNextMoraleDropAt(Date.now() + MORALE_DROP_INTERVAL_MS)
    log(`[${quest.name}] 파견 출발! (${timeStr} 소요, ${slots.length}명)`)

    // 풀의 모든 퀘스트가 파견됐으면 즉시 재충전
    const afterActiveIds = [...activeQuests.map(aq => aq.questId), questId]
    if (questPool.every(id => afterActiveIds.includes(id))) {
      setQuestPool(drawQuestPool(buildings.hall, afterActiveIds, state.fame, completedQuestIds))
      log('📋 모든 계약 수주 완료! 새 계약이 갱신되었습니다.')
    }
  }

  const cancelPending = (questId: string) => {
    setPendingAssign(prev => { const n = { ...prev }; delete n[questId]; return n })
  }

  const reviveMerc = (mercId: string) => {
    const merc = mercs.find(m => m.id === mercId)
    if (!merc || merc.status !== '영혼') return
    const cost = reviveCost(merc)
    const chance = reviveChance(merc)
    if (state.gold < cost) { log(`금화 부족 — 부활 불가 (${cost}G 필요)`); return }
    setState(prev => ({ ...prev, gold: prev.gold - cost }))
    if (Math.random() * 100 >= chance) {
      log(`💀 ${merc.name} 소생 실패... (-${cost}G, 성공률 ${chance}%) 영혼은 아직 길드에 남아있습니다.`)
      return
    }
    setMercs(prev => prev.map(m => m.id === mercId
      ? { ...m, status: REVIVE_RESULT.status, hp: REVIVE_RESULT.hp, condition: REVIVE_RESULT.condition, favorability: Math.max(0, m.favorability - REVIVE_RESULT.favorabilityLoss), reviveCount: (m.reviveCount ?? 0) + 1 }
      : m))
    log(`✨ ${merc.name} 부활! (-${cost}G, 성공률 ${chance}%) — 다음 소생은 더 어렵고 비싸집니다.`)
  }

  // ── 정기 원정 ─────────────────────────────────────────────────────────────
  const EXPEDITION_DURATION_MS = 6 * 60 * 60 * 1000   // 6시간
  const EXPEDITION_COOLDOWN_MS = 12 * 60 * 60 * 1000  // 12시간 쿨다운

  const launchExpedition = (mercIds: string[]) => {
    if (mercIds.length === 0) { log('원정에 보낼 용병을 선택하세요'); return }
    if (activeExpedition && !activeExpedition.result) { log('이미 원정 중입니다'); return }
    if (expeditionNextAt > Date.now()) { log('원정 쿨다운 중입니다'); return }
    const assigned = mercIds.map(id => mercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
    const partyPower = assigned.reduce((s, m) => s + effPower(m), 0)
    // 경쟁자 전력 생성 (플레이어 전력 기준 ±40%)
    const spread = partyPower * 0.4
    const npcCount = 5 + Math.floor(Math.random() * 4)  // 6~9팀
    const npcScores = Array.from({ length: npcCount }, () =>
      Math.round(partyPower * 0.6 + Math.random() * spread * 2)
    )
    const now = Date.now()
    const expedition: ActiveExpedition = {
      id: `exp-${now}`,
      assignedMercIds: mercIds,
      startedAt: now,
      completesAt: now + EXPEDITION_DURATION_MS,
      npcScores,
      nextAvailableAt: now + EXPEDITION_DURATION_MS + EXPEDITION_COOLDOWN_MS,
    }
    setActiveExpedition(expedition)
    setMercs(prev => prev.map(m => mercIds.includes(m.id) ? { ...m, status: '파견중' } : m))
    setShowExpedition(true)
    log(`⚔ 원정 출발! ${assigned.map(m => m.name).join(', ')} — 6시간 후 귀환`)
  }

  const claimExpedition = () => {
    if (!activeExpedition?.result) return
    const { result } = activeExpedition
    setState(prev => ({
      ...prev,
      gold: prev.gold + result.goldReward,
      fame: prev.fame + result.fameReward,
      crystals: (prev.crystals ?? 0) + (result.crystalReward ?? 0),
    }))
    if (result.equipReward) {
      setGuildInventory(prev => [...prev, result.equipReward!])
    }
    const xpEach = result.xpReward
    setMercs(prev => prev.map(m => {
      if (!activeExpedition.assignedMercIds.includes(m.id)) return m
      const { xpMod } = getMercPassiveStats(m.passives ?? [])
      const xpGain = Math.round(xpEach * (1 + xpMod))
      let exp = m.experience + xpGain, level = m.level, expToNext = m.expToNext
      const logLines: string[] = []
      let updated = m
      while (exp >= expToNext && level < 50) {
        exp -= expToNext; level++; expToNext = EXP_TO_NEXT(level)
        updated = applyGradeUp(updated, level, logLines)
      }
      const sb = level - m.level
      const af = ageLevelFactor(m.age)
      logLines.forEach(l => log(l))
      return { ...updated, status: '대기중', level, experience: exp, expToNext,
        power: m.power + Math.round(sb * 4 * af),
        trap_disarm: m.trap_disarm + Math.round(sb * 2 * af),
        stats: { 공격력: m.stats.공격력 + Math.round(sb * 2 * af), 함정해제: m.stats.함정해제 + Math.round(sb * 2 * af),
                 생존율: m.stats.생존율 + Math.round(sb * 2 * af), 협조성: m.stats.협조성 + Math.round(sb * af) } }
    }))
    setExpeditionNextAt(activeExpedition.nextAvailableAt)
    setActiveExpedition(null)
    setShowExpedition(false)
    const equipMsg = result.equipReward ? `, 장비 [${result.equipReward.name}]` : ''
    log(`💰 원정 보상: ${result.goldReward}G, 명성 +${result.fameReward}, 💎 ${result.crystalReward ?? 0}, 경험치 +${result.xpReward}${equipMsg}`)
  }

  const freezeMercAge = (mercId: string) => {
    const merc = mercs.find(m => m.id === mercId)
    if (!merc) return
    if ((state.crystals ?? 0) < 3) { log('💎 수정 3개 필요 — 나이 동결 불가'); return }
    const freezeMs = 7 * 24 * 60 * 60 * 1000  // 실제 7일
    setState(prev => ({ ...prev, crystals: (prev.crystals ?? 0) - 3 }))
    setMercs(prev => prev.map(m => m.id === mercId ? { ...m, ageLockedUntil: Date.now() + freezeMs } : m))
    log(`✨ ${merc.name}의 나이를 30일간 동결했습니다 (-3💎)`)
  }

  const ascendMerc = (mercId: string) => {
    const merc = mercs.find(m => m.id === mercId)
    if (!merc || merc.status !== '영혼') return
    setState(prev => ({ ...prev, crystals: (prev.crystals ?? 0) + 1 }))
    setMercs(prev => prev.filter(m => m.id !== mercId))
    log(`🕊 ${merc.name} 성불. 수정 +1 (추모)`)
  }

  const instantCompleteQuest = (questId: string) => {
    const aq = activeQuests.find(a => a.questId === questId)
    if (!aq) return
    if (state.crystals < 1) { log('💎 수정 부족 — 즉시 완료 불가'); return }
    if (!claimCompletion(aq)) return
    const quest = ALL_QUESTS.find(q => q.id === questId)!
    let g = state.gold, fame = state.fame, morale = state.morale
    let nextMercs = [...mercs]
    const questLines: string[] = []
    questLines.push(`👹 몬스터 편성: ${getMonsterEncounter(quest).label}`)
    let questSuccessCount = 0
    let questDeaths = 0

    nextMercs = nextMercs.map(m => {
      if (!aq.assignedMercIds.includes(m.id)) return m
      const drain = calcTraitConditionDrain(quest, m)
      return { ...m, condition: Math.max(0, m.condition - drain) }
    })
    const assignedMercs = aq.assignedMercIds.map(id => nextMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
    const success = Math.random() < calcSuccessRate(quest, aq.assignedMercIds, nextMercs) / 100
    const support = settleContractFollowup(followupRef.current, questId, aq.dispatchId, success)
    const consequence = resolveContractFollowup(support.state, questId, success)
    updateContractFollowup(consequence.state)
    g += support.bonusGold
    questLines.push(...support.lines, ...consequence.lines)

    if (success) {
      questSuccessCount++
      fame += quest.reward.fame
      morale = Math.min(100, morale + 5)
      const totalWages = assignedMercs.reduce((s, m) => s + (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration, 0)
      const rewardGold = quest.reward.gold
      const guildGold = Math.max(0, rewardGold - totalWages)
      g += guildGold
      const wageFullyPaid = rewardGold >= totalWages
      if (wageFullyPaid) {
        questLines.push(`💰 길드 수입 +${guildGold}G  명성 +${quest.reward.fame}`)
        if (totalWages > 0) questLines.push(`💼 급여 전액 지급 (${totalWages}G)`)
      } else {
        questLines.push(`🌟 명성 +${quest.reward.fame}`)
        questLines.push(`⚠ 보상(${rewardGold}G) < 급여(${totalWages}G): 길드 수입 없음`)
      }
      const baseXpGain = Math.round(quest.reward.exp * xpMultiplier(buildings.training))
      nextMercs = nextMercs.map(m => {
        if (!aq.assignedMercIds.includes(m.id)) return m
        const { xpMod } = getMercPassiveStats(m.passives ?? [])
        const xpGain = Math.round(baseXpGain * (1 + xpMod))
        let exp = m.experience + xpGain, level = m.level, expToNext = m.expToNext
        let updated = m
        while (exp >= expToNext && level < 50) {
          exp -= expToNext; level++; expToNext = EXP_TO_NEXT(level)
          questLines.push(`⬆ ${updated.name} Lv${level - 1}→Lv${level} 레벨업!`)
          updated = applyGradeUp(updated, level, questLines)
        }
        const sb = level - m.level
        const af = ageLevelFactor(m.age)
        return { ...updated, level, experience: exp, expToNext,
          favorability: Math.min(100, m.favorability + 5),
          morale: Math.min(100, (m.morale ?? 70) + 10),
          power: m.power + Math.round(sb * 4 * af),
          trap_disarm: m.trap_disarm + Math.round(sb * 2 * af),
          stats: { 공격력: m.stats.공격력 + Math.round(sb * 2 * af), 함정해제: m.stats.함정해제 + Math.round(sb * 2 * af),
                   생존율: m.stats.생존율 + Math.round(sb * 2 * af), 협조성: m.stats.협조성 + Math.round(sb * af) } }
      })
      if (!wageFullyPaid && totalWages > 0) {
        nextMercs = nextMercs.map(m => {
          if (!aq.assignedMercIds.includes(m.id)) return m
          const expectedWage = (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration
          const actualWage = Math.floor(rewardGold * expectedWage / totalWages)
          const deficit = expectedWage - actualWage
          const favPenalty = Math.max(1, Math.ceil((deficit / expectedWage) * 20))
          questLines.push(`😒 ${m.name} 급여 미달(${actualWage}/${expectedWage}G) 호감도 -${favPenalty}`)
          return { ...m, favorability: Math.max(0, m.favorability - favPenalty) }
        })
      }
      const successParty = aq.assignedMercIds.map(id => nextMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
      const successRiskEntries = successParty.map(merc => ({ id: merc.id, deathRisk: calcMercDeathRisk(quest, merc, successParty) }))
      const rolledSuccessDeadIds = successRiskEntries
        .filter(entry => Math.random() < entry.deathRisk * 0.35)
        .map(entry => entry.id)
      const instSuccessDeadIds = limitSuccessfulQuestDeaths(successRiskEntries, rolledSuccessDeadIds)
      for (const mid of instSuccessDeadIds) {
        const merc = nextMercs.find(m => m.id === mid); if (!merc) continue
        nextMercs = nextMercs.map(m => m.id === mid ? { ...m, status: '영혼' as const, room: '길드마스터룸' as const, hp: 0, condition: 0 } : m)
        questDeaths++
        questLines.push(`💀 ${merc.name} 전사 — 임무 중 목숨을 잃었습니다. 영혼이 길드에 남아있습니다. 💎+1`)
      }
      if (instSuccessDeadIds.length > 0) {
        morale = Math.max(0, morale - instSuccessDeadIds.length * 5)
        questLines.push(`😔 동료를 잃은 생존자들의 사기와 컨디션이 저하됩니다.`)
        const deadRaces = instSuccessDeadIds.map(did => nextMercs.find(d => d.id === did)?.race).filter(Boolean) as string[]
        nextMercs = nextMercs.map(m => {
          if (m.status === '영혼' || instSuccessDeadIds.includes(m.id)) return m
          const sameRaceCount = deadRaces.filter(r => r === m.race).length
          const normalCount = instSuccessDeadIds.length - sameRaceCount
          const moralePenalty = normalCount * 10 + sameRaceCount * 20
          const condPenalty = aq.assignedMercIds.includes(m.id) ? 15 * instSuccessDeadIds.length : 0
          const favPenalty = aq.assignedMercIds.includes(m.id) ? 5 : 0
          return { ...m,
            condition: Math.max(0, m.condition - condPenalty),
            favorability: Math.max(0, m.favorability - favPenalty),
            morale: Math.max(0, (m.morale ?? 70) - moralePenalty),
          }
        })
      }
    } else {
      const failureFamePenalty = calcQuestFailureFamePenalty(quest.difficulty)
      fame = Math.max(0, fame - failureFamePenalty)
      morale = Math.max(0, morale - 8)
      questLines.push(`📉 의뢰 실패로 길드 평판 -${failureFamePenalty}`)
      questLines.push(`🔙 부대가 귀환했습니다.`)
      const failTotalWages = assignedMercs.reduce((s, m) => s + (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration, 0)
      const expectedFailWage = Math.round(failTotalWages * 0.5)
      if (expectedFailWage > 0) questLines.push(`💼 급여 미지급 (예정 ${expectedFailWage}G, 보상 없음)`)
      nextMercs = nextMercs.map(m => {
        if (!aq.assignedMercIds.includes(m.id)) return m
        const expectedWage = Math.round((MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration * 0.5)
        const wagePenalty = expectedWage > 0 ? Math.min(10, Math.max(2, Math.ceil(expectedWage / 15))) : 2
        return { ...m, favorability: Math.max(0, m.favorability - 5 - wagePenalty), morale: Math.max(0, (m.morale ?? 70) - 8) }
      })
      const failParty = aq.assignedMercIds.map(id => nextMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
      const deadIds: string[] = []
      for (const mid of aq.assignedMercIds) {
        const merc = nextMercs.find(m => m.id === mid); if (!merc) continue
        if (Math.random() < calcMercDeathRisk(quest, merc, failParty)) {
          nextMercs = nextMercs.map(m => m.id === mid ? { ...m, status: '영혼' as const, room: '길드마스터룸' as const, hp: 0, condition: 0 } : m)
          deadIds.push(mid); fame = Math.max(0, fame - 2); questDeaths++
          questLines.push(`💀 ${merc.name} 전사 — 임무 중 목숨을 잃었습니다. 영혼이 길드에 남아있습니다. 💎+1`)
        } else {
          nextMercs = nextMercs.map(m => m.id === mid ? { ...m, status: '부상', hp: Math.max(0, m.hp - 30) } : m)
          questLines.push(`🤕 ${merc.name} 부상 — HP -30, 회복 전 파견 제한`)
        }
      }
      if (deadIds.length > 0) {
        morale = Math.max(0, morale - deadIds.length * 5)
        questLines.push(`😔 동료를 잃은 생존자들의 사기와 컨디션이 저하됩니다.`)
        const deadRacesInstFail = deadIds.map(did => nextMercs.find(d => d.id === did)?.race).filter(Boolean) as string[]
        nextMercs = nextMercs.map(m => {
          if (m.status === '영혼' || deadIds.includes(m.id)) return m
          const sameRaceCount = deadRacesInstFail.filter(r => r === m.race).length
          const normalCount = deadIds.length - sameRaceCount
          const moralePenalty = normalCount * 10 + sameRaceCount * 20
          const condPenalty = aq.assignedMercIds.includes(m.id) ? 20 * deadIds.length : 0
          const favPenalty = aq.assignedMercIds.includes(m.id) ? 3 : 0
          return { ...m,
            condition: Math.max(0, m.condition - condPenalty),
            favorability: Math.max(0, m.favorability - favPenalty),
            morale: Math.max(0, (m.morale ?? 70) - moralePenalty),
          }
        })
      } else {
        nextMercs = nextMercs.map(m => {
          if (!aq.assignedMercIds.includes(m.id) || m.status === '영혼') return m
          return { ...m, condition: Math.max(0, m.condition - 5) }
        })
      }
    }
    nextMercs = nextMercs.map(m =>
      aq.assignedMercIds.includes(m.id) && m.status === '파견중' ? { ...m, status: '대기중' } : m)

    // Quest drop + dungeon trigger
    const { drop, dungeon: newDungeon } = rollQuestExtras(quest, success, activeDungeon)
    if (drop) setPendingDrop(drop)
    if (newDungeon) {
      setActiveDungeon(newDungeon)
      questLines.push(`던전 발견! [${newDungeon.name}] ${newDungeon.maxFloor}층 — 건물 패널에서 파견하세요.`)
    }

    const newPage = { questName: quest.name, success, lines: questLines }
    const newPageIdx = battleResults.length
    const loot = rollQuestLoot(quest, success, Math.random, assignedMercs)
    if (loot.strongerMonster) {
      const extraDrain = Math.max(1, Math.ceil(quest.conditionDrain * (loot.monsterThreatMultiplier - 1) * 0.35))
      nextMercs = nextMercs.map(m => aq.assignedMercIds.includes(m.id) && m.status !== '영혼'
        ? { ...m, condition: Math.max(0, m.condition - extraDrain) } : m)
      questLines.push(`강적 대응으로 생존자 컨디션 추가 -${extraDrain}`)
    }
    setQuestMaterials(prev => addQuestLoot(prev, loot))
    if (loot.specialItem) setQuestItems(prev => [loot.specialItem!, ...prev])
    if (loot.materials.length) questLines.push(`🎒 부산물: ${loot.materials.map(x => `${x.name} ×${x.quantity}`).join(', ')}`)
    if (loot.specialItem) questLines.push(`🏺 특별 아이템: ${loot.specialItem.name} (${loot.specialItem.rarity})`)
    if (loot.strongerMonster) questLines.push(`⚠ 예상보다 강한 몬스터 출현 — 위협도 ×${loot.monsterThreatMultiplier}`)
    if (loot.notableReasons.length > 0) setPendingBonusOffers(prev => [...prev, createSpecialBonusOffer({
      questId: quest.id, questName: quest.name, rewardGold: quest.reward.gold, conditionDrain: quest.conditionDrain,
      participantIds: aq.assignedMercIds, notableReasons: loot.notableReasons,
    })])
    setMercs(nextMercs)
    setState(prev => ({ ...prev, gold: Math.max(0, g), fame: Math.max(0, fame), morale, crystals: prev.crystals - 1 + questDeaths }))
    setActiveQuests(prev => prev.filter(a => a.questId !== questId))
    telemetryRef.current!.resolve(aq, 'instant', success, Math.max(0, g) - state.gold, questDeaths)
    setQuestLog(prev => [...prev, success ? `✅ [${quest.name}] 즉시완료 성공!` : `❌ [${quest.name}] 즉시완료 실패!`, ...questLines].slice(-20))
    const instantReturn = getReturnPresentation(mercs, nextMercs, aq.assignedMercIds, success)
    guildAudio.play(newPage.success && instantReturn?.tone === 'safe' ? 'success' : 'failure')
    if (instantReturn) { rememberReturn(newPage, instantReturn); showReturn(instantReturn) }
    setBattleResults(prev => [...prev, newPage])
    setLearningProgress(prev => advanceLearningProgress(prev, { type: 'questFinished', result: { questId, questName: quest.name, success, lines: questLines } }))
    setBattleResultPage(newPageIdx)
    setShowLogModal(true)
    if (questSuccessCount > 0) setQuestsCompletedToday(prev => prev + questSuccessCount)
    if (questDeaths > 0) setDeathsToday(prev => prev + questDeaths)
    if (success) {
      setCompletedQuestIds(prev => [...new Set([...prev, questId])])
      if (quest.storyAfter) {
        setStoryContent({ questName: quest.name, chainName: quest.chainName ?? '', title: quest.storyAfter.title, lines: quest.storyAfter.lines })
        setShowStoryModal(true)
      }
    }
  }

  const saveGame = async (slotIdx: number) => {
    if (saveInFlight.current) return
    saveInFlight.current = true
    setSaving(true)
    setSaveError(null)
    const data: SaveSlotData = {
      name: `Day ${state.day}`,
      day: state.day,
      timestamp: Date.now(),
      mercs, activeQuests, buildings,
      campaignState: state,
      questLog, gateArrivals, nextArrivalTime, nextMoraleDropAt,
      questPool, roomLevels, completedQuestIds,
      guildInventory, questMaterials, questItems, merchantState, activeDungeon,
      activeExpedition, expeditionNextAt, pendingBonusOffers, learningProgress, contractFollowup,
      town: townState,
    }
    try {
      const next = [...saveSlots]
      next[slotIdx] = data
      let storage: Storage | undefined
      try { storage = window.localStorage } catch { /* Desktop persistence does not require localStorage. */ }
      await persistSaveSlots(next, window.gmDesktopSaves, storage)
      setSaveSlots(next)
      log(`슬롯 ${slotIdx + 1}에 저장 완료! (Day ${state.day})`)
      showToast(`슬롯 ${slotIdx + 1} 저장 완료`)
    } catch {
      const message = '저장 실패 — 저장 공간과 접근 권한을 확인하고 다시 시도하세요.'
      setSaveError(message)
      showToast(message, 'error')
    } finally {
      saveInFlight.current = false
      setSaving(false)
    }
  }

  const loadGame = (slotIdx: number) => {
    if (saveInFlight.current) return
    const data = saveSlots[slotIdx]
    if (!data) return
    setSaveError(null)
    const loadedTown = normalizeTownState(data.town, Date.now())
    // A rejected (corrupt) town dispatch must not leave its party stuck as 파견중 when no other dispatch owns them.
    const otherOwners = new Set([...data.activeQuests.flatMap(aq => aq.assignedMercIds ?? []), ...(data.activeExpedition && !data.activeExpedition.result ? data.activeExpedition.assignedMercIds : [])])
    setMercs(data.mercs.map(m => {
      const migrated = (m.room === '대장간' as string || m.room === '숙소' as string) ? { ...m, room: '식당' as const } : m
      const legacy = migrated as any
      const migratedEquip = legacy.equipment ?? { weapon: null, head: null, body: null, accessory: null }
      const released = migrated.status === '파견중' && loadedTown.droppedMercIds.includes(m.id) && !otherOwners.has(m.id)
      return { ...migrated, loyalty: legacy.loyalty ?? 50, equipment: migratedEquip, ...(released ? { status: '대기중' as const } : {}) }
    }))
    townRef.current = loadedTown.town
    setTownState(loadedTown.town)
    settledTownIds.current.clear()
    setTownViewer(null)
    setActiveQuests(data.activeQuests.map((aq: any) => {
      if (typeof aq.completesAt === 'number') return aq as ActiveQuest
      const turns = Math.max(1, aq.turnsLeft ?? 1)
      const dur = turns * 5 * 60 * 1000
      return { questId: aq.questId, assignedMercIds: aq.assignedMercIds, completesAt: Date.now() + dur, durationMs: dur } as ActiveQuest
    }))
    setBuildings(data.buildings)
    setState({ ...data.campaignState, crystals: data.campaignState.crystals ?? 5, lastDayDate: data.campaignState.lastDayDate ?? new Date().toISOString().slice(0, 10) })
    setQuestLog(data.questLog)
    setGateArrivals(data.gateArrivals)
    setNextArrivalTime(data.nextArrivalTime ?? (Date.now() + ARRIVAL_INTERVAL_MS))
    setNextMoraleDropAt(data.nextMoraleDropAt ?? (Date.now() + MORALE_DROP_INTERVAL_MS))
    const loadedCompleted = data.completedQuestIds ?? []
    setQuestPool(data.questPool ?? drawQuestPool(data.buildings.hall, data.activeQuests.map(aq => aq.questId), data.campaignState.fame, loadedCompleted))
    setRoomLevels(data.roomLevels ?? { 길드마스터룸: 1, 훈련소: 1, 식당: 1 })
    setCompletedQuestIds(loadedCompleted)
    setGuildInventory(data.guildInventory ?? [])
    setQuestMaterials({ ...EMPTY_QUEST_MATERIALS, ...(data.questMaterials ?? {}) })
    setQuestItems(data.questItems ?? [])
    setMerchantState(data.merchantState ?? null)
    setActiveDungeon(data.activeDungeon ?? null)
    setActiveExpedition(data.activeExpedition ?? null)
    setExpeditionNextAt(data.expeditionNextAt ?? 0)
    setPendingBonusOffers(restorePendingBonusOffers(data.pendingBonusOffers))
    setLearningProgress(restoreLearningProgress(data.learningProgress))
    updateContractFollowup(restoreContractFollowup(data.contractFollowup, loadedCompleted))
    claimedCompletions.current.clear()
    telemetryRef.current!.reset()
    setSelectedMercDetail(null)
    setManualBonusMercId(null)
    setBattleResults([])
    setJourneyCue(null)
    setShowLogModal(false)
    setPendingAssign({})
    setSelectedMercId(null)
    setShowSaveModal(false)
    log(`슬롯 ${slotIdx + 1} 불러오기 완료! (Day ${data.day})`)
  }

  const upgradeRoom = (room: string) => {
    const costs = ROOM_UPGRADE_COSTS[room]
    if (!costs) return
    const currentLv = roomLevels[room] ?? 1
    if (currentLv >= 3) return
    if (room === '길드마스터룸') {
      const maxLv = masterRoomMaxLevel(state.fame)
      if (currentLv >= maxLv) {
        const neededFame = GUILD_LEVEL_FAME[currentLv] ?? 999
        log(`명성 ${neededFame} 필요 (현재 ${state.fame}). 퀘스트를 완료해 명성을 쌓으세요.`)
        return
      }
    } else {
      if (currentLv >= (roomLevels['길드마스터룸'] ?? 1)) {
        log(`길드마스터룸 Lv${currentLv + 1}이 필요합니다. 먼저 길드마스터룸을 업그레이드하세요.`)
        return
      }
    }
    const cost = costs[currentLv - 1]
    if (state.gold < cost) { log(`금화 부족: ${room} 업그레이드 불가 (${cost}G 필요)`); return }
    setState(prev => ({ ...prev, gold: prev.gold - cost }))
    setRoomLevels(prev => ({ ...prev, [room]: currentLv + 1 }))
    log(`🏗 ${room} Lv${currentLv}→Lv${currentLv + 1} 업그레이드! -${cost}G`)
  }

  const updateMercRoom = (mercId: string, room: Mercenary['room']) => {
    setMercs(prev => prev.map(m => m.id === mercId ? { ...m, room } : m))
    focusRoom(room)
    setDropTargetRoom(null)
  }

  const upgradeBuilding = (id: keyof GuildBuildings) => {
    const currentLv = buildings[id]
    const maxLv = BUILDING_INFO[id].maxLevel
    if (currentLv >= maxLv) return
    const cost = currentLv === 0
      ? BUILDING_INFO[id].buildCost
      : upgradeCost(id, currentLv)
    if (state.gold < cost) { log(`금화 부족: ${BUILDING_INFO[id].name} 건설 불가 (${cost}G 필요)`); return }
    setState(prev => ({ ...prev, gold: prev.gold - cost }))
    setBuildings(prev => ({ ...prev, [id]: prev[id] + 1 }))
    telemetryRef.current!.upgrade(id, cost, currentLv + 1)
    const isNew = currentLv === 0
    log(`${BUILDING_INFO[id].name} ${isNew ? '건설' : `Lv${currentLv}→Lv${currentLv + 1} 업그레이드`}! -${cost}G`)
  }

  // ── Real-calendar day advance ────────────────────────────────────────────
  const advanceDay = () => {
    let g = state.gold
    let morale = state.morale
    let fame = state.fame
    const nextDay = state.day + 1
    let nextMercs = mercs.map(m => ({ ...m }))
    const logs: string[] = []

    // ── 0. 일일 목표: 용병 사망 없음 ─────────────────────────────────────
    if (deathsToday === 0 && !goalsClaimed.has('g3')) {
      g += 300; fame += 10
      logs.push('🎯 일일 목표 달성! [오늘 사망 없음] +300G +10명성 +2💎')
      setGoalsClaimed(prev => new Set([...prev, 'g3']))
      setState(prev => ({ ...prev, crystals: (prev.crystals ?? 0) + 2 }))
    }
    setQuestsCompletedToday(0)
    setDeathsToday(0)
    setGoalsClaimed(new Set())

    // ── 1. Daily gold cost for active quests ──────────────────────────────
    for (const aq of activeQuests) {
      const quest = ALL_QUESTS.find(q => q.id === aq.questId)!
      g -= quest.dailyGoldCost
    }

    // ── 2. Condition recovery ─────────────────────────────────────────────
    const COND_NATURAL_FLOOR = 65
    const recovery = condRecovery(buildings.infirmary)
    const baseRecov = 5
    nextMercs = nextMercs.map(m => {
      if (m.status === '파견중') return m
      const roomFloor = m.status === '대기중' ? COND_NATURAL_FLOOR : 0
      const recov = m.status === '부상' ? Math.max(1, recovery - 2) : recovery + baseRecov
      const rawCond = Math.min(100, m.condition + recov)
      const newCond = Math.max(roomFloor, rawCond)
      const newStatus = m.status === '부상' && newCond >= INJURY_RECOVERY_THRESHOLD ? '대기중' : m.status
      const hpRecov = m.status === '부상' ? (5 + buildings.infirmary * 5) : (m.hp < 100 ? 2 : 0)
      const newHp = Math.min(100, m.hp + hpRecov)
      return { ...m, condition: newCond, status: newStatus, hp: newHp }
    })

    // ── 3. 방 효과 ────────────────────────────────────────────────────────
    const trainLv = roomLevels['훈련소'] ?? 1
    const trainCap = trainingCapacity(trainLv)
    const trainXP = trainingXPPerDay(trainLv)
    const trainMercs = nextMercs.filter(m => m.status === '대기중' && m.room === '훈련소').slice(0, trainCap)
    const avgTrainPower = trainMercs.length > 0
      ? trainMercs.reduce((s, m) => s + m.power, 0) / trainMercs.length : 0
    const masterLv = roomLevels['길드마스터룸'] ?? 1
    const masterCap = masterCapacity(masterLv)
    const masterFav = masterFavBonus(masterLv)
    const masterMercIds = new Set(
      nextMercs.filter(m => m.status === '대기중' && m.room === '길드마스터룸').slice(0, masterCap).map(m => m.id)
    )
    nextMercs = nextMercs.map(m => {
      if (m.status !== '대기중') return m
      let upd: Partial<Mercenary> = {}
      if (m.room === '훈련소' && trainMercs.some(t => t.id === m.id) && trainXP > 0) {
        const weakFactor = avgTrainPower > 0 ? Math.max(1, 2 - m.power / avgTrainPower) : 1
        const { xpMod } = getMercPassiveStats(m.passives ?? [])
        let exp = m.experience + Math.round(trainXP * weakFactor * (1 + xpMod)), level = m.level, expToNext = m.expToNext
        let trainUpd = m
        while (exp >= expToNext && level < 50) {
          exp -= expToNext; level++; expToNext = EXP_TO_NEXT(level)
          logs.push(`⬆ ${trainUpd.name} 훈련으로 Lv${level - 1}→Lv${level}!`)
          trainUpd = applyGradeUp(trainUpd, level, logs)
        }
        const sb = level - m.level
        const af = ageLevelFactor(m.age)
        upd = { ...upd, startingGrade: trainUpd.startingGrade, grade: trainUpd.grade, passives: trainUpd.passives,
          experience: exp, level, expToNext,
          power: m.power + Math.round(sb * 4 * af), trap_disarm: m.trap_disarm + Math.round(sb * 2 * af),
          stats: { 공격력: m.stats.공격력 + Math.round(sb * 2 * af), 함정해제: m.stats.함정해제 + Math.round(sb * 2 * af),
                   생존율: m.stats.생존율 + Math.round(sb * 2 * af), 협조성: m.stats.협조성 + Math.round(sb * af) } }
      }
      if (masterMercIds.has(m.id)) upd.favorability = Math.min(100, m.favorability + masterFav)
      return Object.keys(upd).length > 0 ? { ...m, ...upd } : m
    })

    // ── 3a. 식당 음식 판매 수익 ─────────────────────────────────────────
    const diningLv = roomLevels['식당'] ?? 1
    const diningStaff = nextMercs
      .filter(m => m.status === '대기중' && m.room === '식당')
      .slice(0, diningSalesCapacity(diningLv))
    const diningIncome = calcDiningSalesIncome(diningLv, diningStaff, morale)
    if (diningIncome > 0) {
      g += diningIncome
      logs.push(`🍖 식당 음식 판매 수익 +${diningIncome}G (${diningStaff.length}/${diningSalesCapacity(diningLv)}명 판매 담당)`)
    }

    // ── 3b. 나이 증가 (30일마다) ─────────────────────────────────────────
    if (nextDay % 30 === 0) {
      const now = Date.now()
      nextMercs = nextMercs.map(m => {
        if (m.ageLockedUntil && m.ageLockedUntil > now) return m
        const newAge = m.age + 1
        if (newAge % 10 === 0) logs.push(`🕰 ${m.name} ${newAge}세`)
        return { ...m, age: newAge }
      })
    }

    // ── 4. Morale natural recovery ────────────────────────────────────────
    if (g > 0) morale = Math.min(100, morale + 1)

    // ── 5. 퀘스트 풀 갱신 ────────────────────────────────────────────────
    const newQuestPool = drawQuestPool(buildings.hall, activeQuests.map(aq => aq.questId), fame, completedQuestIds)

    setMercs(nextMercs)
    setQuestPool(newQuestPool)
    setState(prev => ({ ...prev, day: nextDay, gold: Math.max(0, g), fame: Math.max(0, fame), morale, lastDayDate: new Date().toISOString().slice(0, 10) }))
    setQuestLog(prev => [...prev, ...logs].slice(-20))
  }

  // ── 8시간마다 용병 도착 ────────────────────────────────────────────────────
  const arrivalDataRef = useRef({ buildings, roomLevels, nextArrivalTime })
  arrivalDataRef.current = { buildings, roomLevels, nextArrivalTime }
  useEffect(() => {
    const check = () => {
      const { buildings, roomLevels, nextArrivalTime } = arrivalDataRef.current
      if (Date.now() < nextArrivalTime) return
      const diningLv = roomLevels['식당'] ?? 1
      const count = arrivalCount(buildings.barracks) + diningArrivalBonus(diningLv)
      const recruitLevel = rollRecruitLevel(buildings)
      const arrivals = Array.from({ length: count }, () => generateMercenary(buildings.tavern + diningTavernBonus(diningLv), false, { level: recruitLevel }))
      setGateArrivals(arrivals)
      setNextArrivalTime(Date.now() + ARRIVAL_INTERVAL_MS)
      const grades = arrivals.map(a => a.grade).join(', ')
      const levels = recruitLevelRange(buildings)
      setQuestLog(prev => [...prev, `🚶 새 용병 ${count}명 도착! (${grades}급 · Lv${levels.min}${levels.max > levels.min ? `~${levels.max}` : ''})`].slice(-20))
    }
    const timer = setInterval(check, 30_000) // 30초마다 체크
    return () => clearInterval(timer)
  }, [])

  // ── 12시간 미파견 → 사기 하락 ─────────────────────────────────────────────
  const moraleDataRef = useRef({ nextMoraleDropAt, morale: state.morale })
  moraleDataRef.current = { nextMoraleDropAt, morale: state.morale }
  useEffect(() => {
    const check = () => {
      const { nextMoraleDropAt } = moraleDataRef.current
      if (Date.now() < nextMoraleDropAt) return
      setState(prev => ({ ...prev, morale: Math.max(0, prev.morale - 10) }))
      setNextMoraleDropAt(Date.now() + MORALE_DROP_INTERVAL_MS)
      setQuestLog(prev => [...prev, '😔 오래 쉬었더니 사기가 떨어졌습니다. 파견을 보내세요!'].slice(-20))
    }
    const timer = setInterval(check, 60_000) // 1분마다 체크
    return () => clearInterval(timer)
  }, [])

  // ── Real-time quest completion ────────────────────────────────────────────
  const completionDataRef = useRef({ mercs, state, questLog, buildings, roomLevels, activeQuests, gateArrivals, nextArrivalTime, nextMoraleDropAt, battleResults, completedQuestIds, activeDungeon, activeExpedition })
  completionDataRef.current = { mercs, state, questLog, buildings, roomLevels, activeQuests, gateArrivals, nextArrivalTime, nextMoraleDropAt, battleResults, completedQuestIds, activeDungeon, activeExpedition }

  const processCompletions = useCallback(() => {
    const now = Date.now()
    const { mercs, state, questLog: _log, buildings, activeQuests, battleResults, activeDungeon: currentDungeon, activeExpedition: currentExpedition } = completionDataRef.current

    // ── 원정 완료 처리 ─────────────────────────────────────
    if (currentExpedition && !currentExpedition.result && currentExpedition.completesAt <= now) {
      const assigned = currentExpedition.assignedMercIds.map(id => mercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
      const partyPower = assigned.reduce((s, m) => s + effPower(m), 0)
      const all = [...currentExpedition.npcScores, partyPower].sort((a, b) => b - a)
      const rank = all.indexOf(partyPower) + 1
      const total = all.length
      const EXPEDITION_REWARDS = [
        { gold: 600, fame: 60, xp: 500, crystals: 15, dropDiff: 120 },
        { gold: 400, fame: 40, xp: 350, crystals: 10, dropDiff: 80  },
        { gold: 250, fame: 25, xp: 250, crystals: 6,  dropDiff: 50  },
        { gold: 150, fame: 15, xp: 150, crystals: 3,  dropDiff: 0   },
        { gold: 80,  fame: 8,  xp: 100, crystals: 1,  dropDiff: 0   },
      ]
      const tier = Math.min(rank - 1, EXPEDITION_REWARDS.length - 1)
      const reward = EXPEDITION_REWARDS[tier]
      const equipReward = reward.dropDiff > 0 ? rollQuestDrop(reward.dropDiff) : null
      const result: ExpeditionResult = { rank, total, goldReward: reward.gold, fameReward: reward.fame, xpReward: reward.xp, crystalReward: reward.crystals, equipReward }
      setActiveExpedition({ ...currentExpedition, result })
      setShowExpedition(true)
      log(`⚔ 원정 완료! ${rank}위/${total}팀 — 보상 준비 완료`)
    }

    const completed = activeQuests.filter(aq => aq.completesAt <= now && !claimedCompletions.current.has(completionToken(aq)))
    if (completed.length === 0) return

    let g = state.gold, fame = state.fame, morale = state.morale
    let nextMercs = [...mercs]
    const logs: string[] = []
    const perQuestPages: Array<{ questName: string; success: boolean; lines: string[] }> = []
    const batchBonusOffers: SpecialBonusOffer[] = []
    const batchReturns: ReturnPresentation[] = []
    let questSuccessCount = 0
    let batchDeaths = 0

    for (const aq of completed) {
      if (!claimCompletion(aq)) continue
      const quest = ALL_QUESTS.find(q => q.id === aq.questId)!
      const goldBeforeQuest = Math.max(0, g), deathsBeforeQuest = batchDeaths
      const questLines: string[] = []
      questLines.push(`👹 몬스터 편성: ${getMonsterEncounter(quest).label}`)

      nextMercs = nextMercs.map(m => {
        if (!aq.assignedMercIds.includes(m.id)) return m
        const drain = calcTraitConditionDrain(quest, m)
        return { ...m, condition: Math.max(0, m.condition - drain) }
      })
      const assignedMercs = aq.assignedMercIds.map(id => nextMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
      const success = Math.random() < calcSuccessRate(quest, aq.assignedMercIds, nextMercs) / 100
      const support = settleContractFollowup(followupRef.current, aq.questId, aq.dispatchId, success)
      const consequence = resolveContractFollowup(support.state, aq.questId, success)
      updateContractFollowup(consequence.state)
      g += support.bonusGold
      questLines.push(...support.lines, ...consequence.lines)

      if (success) {
        questSuccessCount++
        fame += quest.reward.fame
        morale = Math.min(100, morale + 5)
        const totalWages = assignedMercs.reduce((s, m) => s + (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration, 0)
        const rewardGold = quest.reward.gold
        const guildGold = Math.max(0, rewardGold - totalWages)
        g += guildGold
        const wageFullyPaid = rewardGold >= totalWages
        if (wageFullyPaid) {
          questLines.push(`💰 길드 수입 +${guildGold}G  명성 +${quest.reward.fame}`)
          if (totalWages > 0) questLines.push(`💼 급여 전액 지급 (${totalWages}G)`)
        } else {
          questLines.push(`🌟 명성 +${quest.reward.fame}`)
          questLines.push(`⚠ 보상(${rewardGold}G) < 급여(${totalWages}G): 길드 수입 없음`)
        }
        const baseXpGain2 = Math.round(quest.reward.exp * xpMultiplier(buildings.training))
        nextMercs = nextMercs.map(m => {
          if (!aq.assignedMercIds.includes(m.id)) return m
          const { xpMod } = getMercPassiveStats(m.passives ?? [])
          const xpGain = Math.round(baseXpGain2 * (1 + xpMod))
          let exp = m.experience + xpGain, level = m.level, expToNext = m.expToNext
          let updated = m
          while (exp >= expToNext && level < 50) {
            exp -= expToNext; level++; expToNext = EXP_TO_NEXT(level)
            questLines.push(`⬆ ${updated.name} Lv${level - 1}→Lv${level} 레벨업!`)
            updated = applyGradeUp(updated, level, questLines)
          }
          const sb = level - m.level
          const af = ageLevelFactor(m.age)
          return { ...updated, level, experience: exp, expToNext,
            favorability: Math.min(100, m.favorability + 5),
            morale: Math.min(100, (m.morale ?? 70) + 10),
            power: m.power + Math.round(sb * 4 * af),
            trap_disarm: m.trap_disarm + Math.round(sb * 2 * af),
            stats: { 공격력: m.stats.공격력 + Math.round(sb * 2 * af), 함정해제: m.stats.함정해제 + Math.round(sb * 2 * af), 생존율: m.stats.생존율 + Math.round(sb * 2 * af), 협조성: m.stats.협조성 + Math.round(sb * af) } }
        })
        if (!wageFullyPaid && totalWages > 0) {
          nextMercs = nextMercs.map(m => {
            if (!aq.assignedMercIds.includes(m.id)) return m
            const expectedWage = (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration
            const actualWage = Math.floor(rewardGold * expectedWage / totalWages)
            const deficit = expectedWage - actualWage
            const favPenalty = Math.max(1, Math.ceil((deficit / expectedWage) * 20))
            questLines.push(`😒 ${m.name} 급여 미달(${actualWage}/${expectedWage}G) 호감도 -${favPenalty}`)
            return { ...m, favorability: Math.max(0, m.favorability - favPenalty) }
          })
        }
        const successParty = aq.assignedMercIds.map(id => nextMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
        const successRiskEntries = successParty.map(merc => ({ id: merc.id, deathRisk: calcMercDeathRisk(quest, merc, successParty) }))
        const rolledSuccessDeadIds = successRiskEntries
          .filter(entry => Math.random() < entry.deathRisk * 0.35)
          .map(entry => entry.id)
        const successDeadIds = limitSuccessfulQuestDeaths(successRiskEntries, rolledSuccessDeadIds)
        for (const mid of successDeadIds) {
          const merc = nextMercs.find(m => m.id === mid); if (!merc) continue
          nextMercs = nextMercs.map(m => m.id === mid ? { ...m, status: '영혼' as const, room: '길드마스터룸' as const, hp: 0, condition: 0 } : m)
          batchDeaths++
          questLines.push(`💀 ${merc.name} 전사 — 임무 중 목숨을 잃었습니다. 영혼이 길드에 남아있습니다. 💎+1`)
        }
        if (successDeadIds.length > 0) {
          morale = Math.max(0, morale - successDeadIds.length * 5)
          questLines.push(`😔 동료를 잃은 생존자들의 사기와 컨디션이 저하됩니다.`)
          const deadRacesSucc = successDeadIds.map(did => nextMercs.find(d => d.id === did)?.race).filter(Boolean) as string[]
          nextMercs = nextMercs.map(m => {
            if (m.status === '영혼' || successDeadIds.includes(m.id)) return m
            const sameRaceCount = deadRacesSucc.filter(r => r === m.race).length
            const normalCount = successDeadIds.length - sameRaceCount
            const moralePenalty = normalCount * 10 + sameRaceCount * 20
            const condPenalty = aq.assignedMercIds.includes(m.id) ? 15 * successDeadIds.length : 0
            const favPenalty = aq.assignedMercIds.includes(m.id) ? 5 : 0
            return { ...m,
              condition: Math.max(0, m.condition - condPenalty),
              favorability: Math.max(0, m.favorability - favPenalty),
              morale: Math.max(0, (m.morale ?? 70) - moralePenalty),
            }
          })
        }
      } else {
        const failureFamePenalty = calcQuestFailureFamePenalty(quest.difficulty)
        fame = Math.max(0, fame - failureFamePenalty)
        morale = Math.max(0, morale - 8)
        questLines.push(`📉 의뢰 실패로 길드 평판 -${failureFamePenalty}`)
        questLines.push(`🔙 부대가 귀환했습니다.`)
        const failTotalWages = assignedMercs.reduce((s, m) => s + (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration, 0)
        const expectedFailWage = Math.round(failTotalWages * 0.5)
        if (expectedFailWage > 0) questLines.push(`💼 급여 미지급 (예정 ${expectedFailWage}G, 보상 없음)`)
        nextMercs = nextMercs.map(m => {
          if (!aq.assignedMercIds.includes(m.id)) return m
          const expectedWage = Math.round((MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration * 0.5)
          const wagePenalty = expectedWage > 0 ? Math.min(10, Math.max(2, Math.ceil(expectedWage / 15))) : 2
          return { ...m, favorability: Math.max(0, m.favorability - 5 - wagePenalty), morale: Math.max(0, (m.morale ?? 70) - 8) }
        })
        const failParty = aq.assignedMercIds.map(id => nextMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
        const deadIds: string[] = []
        for (const mid of aq.assignedMercIds) {
          const merc = nextMercs.find(m => m.id === mid); if (!merc) continue
          if (Math.random() < calcMercDeathRisk(quest, merc, failParty)) {
            nextMercs = nextMercs.map(m => m.id === mid ? { ...m, status: '영혼' as const, room: '길드마스터룸' as const, hp: 0, condition: 0 } : m)
            deadIds.push(mid); fame = Math.max(0, fame - 2); batchDeaths++
            questLines.push(`💀 ${merc.name} 전사 — 임무 중 목숨을 잃었습니다. 영혼이 길드에 남아있습니다. 💎+1`)
          } else {
            nextMercs = nextMercs.map(m => m.id === mid ? { ...m, status: '부상', hp: Math.max(0, m.hp - 30) } : m)
            questLines.push(`🤕 ${merc.name} 부상 — HP -30, 회복 전 파견 제한`)
          }
        }
        if (deadIds.length > 0) {
          morale = Math.max(0, morale - deadIds.length * 5)
          questLines.push(`😔 동료를 잃은 생존자들의 사기와 컨디션이 저하됩니다.`)
          const deadRacesFail = deadIds.map(did => nextMercs.find(d => d.id === did)?.race).filter(Boolean) as string[]
          nextMercs = nextMercs.map(m => {
            if (m.status === '영혼' || deadIds.includes(m.id)) return m
            const sameRaceCount = deadRacesFail.filter(r => r === m.race).length
            const normalCount = deadIds.length - sameRaceCount
            const moralePenalty = normalCount * 10 + sameRaceCount * 20
            const condPenalty = aq.assignedMercIds.includes(m.id) ? 20 * deadIds.length : 0
            const favPenalty = aq.assignedMercIds.includes(m.id) ? 3 : 0
            return { ...m,
              condition: Math.max(0, m.condition - condPenalty),
              favorability: Math.max(0, m.favorability - favPenalty),
              morale: Math.max(0, (m.morale ?? 70) - moralePenalty),
            }
          })
        } else {
          // 사망 없이 실패 — 컨디션 소폭 감소
          nextMercs = nextMercs.map(m => {
            if (!aq.assignedMercIds.includes(m.id) || m.status === '영혼') return m
            return { ...m, condition: Math.max(0, m.condition - 5) }
          })
        }
      }
      nextMercs = nextMercs.map(m =>
        aq.assignedMercIds.includes(m.id) && m.status === '파견중' ? { ...m, status: '대기중' } : m)

      const { drop: timedDrop, dungeon: timedDungeon } = rollQuestExtras(quest, success, currentDungeon)
      if (timedDrop) setPendingDrop(timedDrop)
      if (timedDungeon) {
        setActiveDungeon(timedDungeon)
        questLines.push(`던전 발견! [${timedDungeon.name}] ${timedDungeon.maxFloor}층 — 건물 패널에서 파견하세요.`)
      }

      const loot = rollQuestLoot(quest, success, Math.random, assignedMercs)
      if (loot.strongerMonster) {
        const extraDrain = Math.max(1, Math.ceil(quest.conditionDrain * (loot.monsterThreatMultiplier - 1) * 0.35))
        nextMercs = nextMercs.map(m => aq.assignedMercIds.includes(m.id) && m.status !== '영혼'
          ? { ...m, condition: Math.max(0, m.condition - extraDrain) } : m)
        questLines.push(`강적 대응으로 생존자 컨디션 추가 -${extraDrain}`)
      }
      setQuestMaterials(prev => addQuestLoot(prev, loot))
      if (loot.specialItem) setQuestItems(prev => [loot.specialItem!, ...prev])
      if (loot.materials.length) questLines.push(`🎒 부산물: ${loot.materials.map(x => `${x.name} ×${x.quantity}`).join(', ')}`)
      if (loot.specialItem) questLines.push(`🏺 특별 아이템: ${loot.specialItem.name} (${loot.specialItem.rarity})`)
      if (loot.strongerMonster) questLines.push(`⚠ 예상보다 강한 몬스터 출현 — 위협도 ×${loot.monsterThreatMultiplier}`)
      if (loot.notableReasons.length > 0) batchBonusOffers.push(createSpecialBonusOffer({
        questId: quest.id, questName: quest.name, rewardGold: quest.reward.gold, conditionDrain: quest.conditionDrain,
        participantIds: aq.assignedMercIds, notableReasons: loot.notableReasons,
      }))
      logs.push(success ? `✅ [${quest.name}] 성공!` : `❌ [${quest.name}] 실패!`, ...questLines)
      const completedPage = { questName: quest.name, success, lines: questLines }
      perQuestPages.push(completedPage)
      const completedReturn = getReturnPresentation(mercs, nextMercs, aq.assignedMercIds, success)
      if (completedReturn) { rememberReturn(completedPage, completedReturn); batchReturns.push(completedReturn) }
      telemetryRef.current!.resolve(aq, 'timed', success, Math.max(0, g) - goldBeforeQuest, batchDeaths - deathsBeforeQuest)
    }

    if (questSuccessCount > 0) {
      const { buildings } = completionDataRef.current
      const guildLv = computeGuildLevel(fame)
      const arrivalChance = [0.08, 0.14, 0.20, 0.25][Math.min(guildLv - 1, 3)]
      for (let i = 0; i < questSuccessCount; i++) {
        if (Math.random() < arrivalChance) {
          const newcomer = generateMercenary(buildings.tavern, false, { level: rollRecruitLevel(buildings) })
          setGateArrivals(prev => [...prev, newcomer])
          logs.push(`🚶 ${newcomer.name}(Lv${newcomer.level} ${newcomer.grade}급) — 소문을 듣고 찾아왔습니다!`)
          break
        }
      }
    }

    const firstNewPage = battleResults.length
    // 완료된 퀘스트 기록 + 스토리 트리거
    const newlyCompletedIds = completed.filter(aq => {
      const q = ALL_QUESTS.find(x => x.id === aq.questId)
      return !!q?.storyAfter
    })
    setMercs(nextMercs)
    setState(prev => ({ ...prev, day: state.day, gold: Math.max(0, g), fame: Math.max(0, fame), morale, crystals: (prev.crystals ?? 0) + batchDeaths }))
    setActiveQuests(prev => prev.filter(aq => aq.completesAt > now))
    setQuestLog(prev => [...prev, ...logs].slice(-20))
    if (perQuestPages.length) guildAudio.play(perQuestPages.every(p => p.success && getReturnSnapshot(p)?.tone === 'safe') ? 'success' : 'failure')
    if (batchReturns.length) showReturn(batchReturns[0])
    setBattleResults(prev => [...prev, ...perQuestPages])
    setLearningProgress(prev => completed.reduce((progress, aq) => {
      const quest = ALL_QUESTS.find(q => q.id === aq.questId)
      const page = quest && perQuestPages.find(p => p.questName === quest.name)
      return page ? advanceLearningProgress(progress, { type: 'questFinished', result: { questId: aq.questId, ...page } }) : progress
    }, prev))
    setPendingBonusOffers(prev => [...prev, ...batchBonusOffers])
    setBattleResultPage(firstNewPage)
    setShowLogModal(true)
    if (questSuccessCount > 0) setQuestsCompletedToday(prev => prev + questSuccessCount)
    if (batchDeaths > 0) setDeathsToday(prev => prev + batchDeaths)
    const successfulCompletedIds = completed.filter(aq => perQuestPages.some(p => p.questName === ALL_QUESTS.find(q => q.id === aq.questId)?.name && p.success)).map(aq => aq.questId)
    setCompletedQuestIds(prev => [...new Set([...prev, ...successfulCompletedIds])])
    // 스토리 퀘스트 완료 시 — 성공한 것만 스토리 표시
    for (const aq of newlyCompletedIds) {
      const q = ALL_QUESTS.find(x => x.id === aq.questId)
      if (q?.storyAfter && perQuestPages.find(p => p.questName === q.name && p.success)) {
        setStoryContent({ questName: q.name, chainName: q.chainName ?? '', title: q.storyAfter.title, lines: q.storyAfter.lines })
        setShowStoryModal(true)
        break
      }
    }

    // ── 퇴단 예고 만료 체크 ─────────────────────────────────
    const leavers = mercs.filter(m => m.leavingAt && m.leavingAt <= now)
    if (leavers.length > 0) {
      setMercs(prev => prev.filter(m => !leavers.some(l => l.id === m.id)))
      for (const m of leavers) log(`👋 ${m.name}이(가) 길드를 떠났습니다.`)
    }
  }, []) // empty deps - always reads from ref

  // 10초마다 퀘스트 완료 체크
  useEffect(() => {
    const timer = setInterval(processCompletions, 10_000)
    return () => clearInterval(timer)
  }, [processCompletions])

  // ── 마을: 대장간 + 자동 전투 순찰 계약 ──────────────────────────────────
  // Single settlement path for both natural expiry and the crystal action. Reads refs, so no stale closures.
  const settleTown = useCallback((instant: boolean) => {
    const town = townRef.current
    const d = town.dispatch
    if (!d || settledTownIds.current.has(d.dispatchId)) return
    const before = completionDataRef.current.mercs
    const s = settleTownDispatch(town, before, Date.now(), instant)
    if (!s) return
    settledTownIds.current.add(d.dispatchId)
    townRef.current = s.town
    setTownState(s.town)
    setMercs(prev => applyMercSettlement(prev, s.mercUpdates))
    setState(prev => ({ ...prev, gold: Math.max(0, prev.gold + s.goldDelta), fame: Math.max(0, prev.fame + s.fameDelta), crystals: instant ? Math.max(0, (prev.crystals ?? 0) - 1) : prev.crystals }))
    if (s.oreDelta > 0) setQuestMaterials(prev => ({ ...prev, ore: (prev.ore ?? 0) + s.oreDelta }))
    setQuestLog(prev => [...prev, ...s.receipt.lines].slice(-20))
    const win = s.receipt.outcome === 'win'
    const page = { questName: TOWN_CONTRACT_NAME, success: win, lines: s.receipt.lines }
    const ids = s.mercUpdates.map(u => u.id)
    const ret = getReturnPresentation(before, applyMercSettlement(before, s.mercUpdates), ids, win)
    if (ret) { rememberReturn(page, ret); showReturn(ret) }
    guildAudio.play(win ? 'success' : 'failure')
    setBattleResults(prev => [...prev, page])
    showToast(win ? `${TOWN_CONTRACT_NAME} 성공 — 마을에서 귀환 보고 확인` : `${TOWN_CONTRACT_NAME} 실패 — 순찰대 귀환`)
  }, [])

  useEffect(() => {
    const tick = () => {
      const now = Date.now()
      const town = townRef.current
      const refreshed = refreshTown(town, now)
      if (refreshed !== town) { townRef.current = refreshed; setTownState(refreshed) }
      if (isTownDispatchDue(townRef.current, now)) settleTown(false)
      if (town.dispatch || town.smithy.status === 'building' || town.job) setTownNow(now)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [settleTown])

  // Single guarded transaction bridge for every town action: reads the latest town + wallet refs, rejects anything that
  // would go negative, then advances both refs synchronously before React state so a double click cannot pay/refund twice.
  const runTownAction = (act: (town: TownState, wallet: TownWallet, now: number) => TownActionResult) => {
    const wallet = townWalletRef.current
    const r = act(townRef.current, wallet, Date.now())
    if (!r.ok) { showToast(r.message, 'error'); return }
    if (wallet.gold + r.goldDelta < 0 || wallet.ore + r.oreDelta < 0) { showToast('자원이 부족합니다.', 'error'); return }
    townRef.current = r.town
    townWalletRef.current = { gold: wallet.gold + r.goldDelta, ore: wallet.ore + r.oreDelta }
    setTownState(r.town)
    if (r.goldDelta) setState(prev => ({ ...prev, gold: Math.max(0, prev.gold + r.goldDelta) }))
    if (r.oreDelta) setQuestMaterials(prev => ({ ...prev, ore: Math.max(0, (prev.ore ?? 0) + r.oreDelta) }))
    if (r.goldDelta || r.oreDelta) log(`🏘 ${r.message}`)
    setTownNow(Date.now())
  }
  const launchTownPatrol = (ids: string[]) => {
    const now = Date.now()
    const r = launchTownContract(townRef.current, mercs, ids, deployedMercIds, now, Math.floor(Math.random() * 0x100000000), crypto.randomUUID())
    if (!r.ok) { showToast(r.message, 'error'); return }
    townRef.current = r.town
    setTownState(r.town)
    setMercs(prev => prev.map(m => ids.includes(m.id) ? { ...m, status: '파견중' as const } : m))
    setPendingAssign(prev => Object.fromEntries(Object.entries(prev).map(([qid, slots]) => [qid, slots.map(s => ids.includes(s) ? null : s) as string[]])))
    guildAudio.play('dispatch')
    startJourney({ kind: 'depart', tone: 'safe', participants: departureParticipants(mercs.filter(m => ids.includes(m.id))) })
    setNextMoraleDropAt(now + MORALE_DROP_INTERVAL_MS)
    log(`🏘 [${TOWN_CONTRACT_NAME}] 출정 — 5분 후 귀환`)
    setTownNow(now)
  }
  const instantTownPatrol = () => {
    if ((state.crystals ?? 0) < 1) { showToast('💎 수정 부족 — 즉시 완료 불가', 'error'); return }
    settleTown(true)
  }

  // 일일 목표 자동 달성 체크
  const DAILY_GOALS = [
    { id: 'g1', text: '퀘스트 1건 완료', target: 1, reward: { gold: 100, fame: 0, crystals: 1 } },
    { id: 'g2', text: '퀘스트 3건 완료', target: 3, reward: { gold: 200, fame: 5, crystals: 2 } },
  ] as const
  useEffect(() => {
    for (const goal of DAILY_GOALS) {
      if (questsCompletedToday >= goal.target && !goalsClaimed.has(goal.id)) {
        setState(prev => ({ ...prev, gold: prev.gold + goal.reward.gold, fame: prev.fame + goal.reward.fame, crystals: (prev.crystals ?? 0) + goal.reward.crystals }))
        setQuestLog(prev => [...prev, `🎯 일일 목표 달성! [${goal.text}] +${goal.reward.gold}G${goal.reward.fame > 0 ? ` +${goal.reward.fame}명성` : ''} +${goal.reward.crystals}💎`].slice(-20))
        setGoalsClaimed(prev => new Set([...prev, goal.id]))
      }
    }
  }, [questsCompletedToday]) // eslint-disable-line react-hooks/exhaustive-deps

  // 실제 캘린더 날짜가 바뀌면 하루 경과 처리
  const advanceDayRef = useRef(advanceDay)
  advanceDayRef.current = advanceDay
  const lastDayDateRef = useRef(state.lastDayDate ?? new Date().toISOString().slice(0, 10))
  lastDayDateRef.current = state.lastDayDate ?? new Date().toISOString().slice(0, 10)
  useEffect(() => {
    // 앱 마운트 시 날짜 변경 즉시 체크
    const today = new Date().toISOString().slice(0, 10)
    if (lastDayDateRef.current && today > lastDayDateRef.current) {
      advanceDayRef.current()
    }
    // 1분마다 자정 체크
    const timer = setInterval(() => {
      const now = new Date().toISOString().slice(0, 10)
      if (now > lastDayDateRef.current) {
        advanceDayRef.current()
      }
    }, 60 * 1000)
    return () => clearInterval(timer)
  }, [])

  // 영혼 수용 한계 초과 감지
  useEffect(() => {
    const souls = mercs.filter(m => m.status === '영혼')
    const cap = roomLevels['길드마스터룸'] ?? 1
    setShowSoulOverflowModal(souls.length > cap)
  }, [mercs, roomLevels])

  // 30초마다 타이머 표시 갱신
  const [tickTime, setTickTime] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setTickTime(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [])

  const formatTimeLeft = (completesAt: number): string => {
    const ms = completesAt - tickTime
    if (ms <= 0) return '완료 처리 중...'
    const totalSecs = Math.ceil(ms / 1000)
    const totalMins = Math.floor(totalSecs / 60)
    if (totalMins >= 60) return `${Math.floor(totalMins / 60)}시간 ${totalMins % 60}분`
    const secs = totalSecs % 60
    return `${totalMins}분 ${secs}초`
  }

  const formatArrivalCountdown = (arrivalAt: number, now: number): string => {
    const ms = arrivalAt - now
    if (ms <= 0) return '곧 도착...'
    const totalMins = Math.floor(ms / 60000)
    if (totalMins >= 60) return `${Math.floor(totalMins / 60)}시간 ${totalMins % 60}분 후`
    return `${totalMins}분 후`
  }

  // ── Stable stars for scene ─────────────────────
  const stars = useMemo(() =>
    Array.from({ length: 20 }, (_, i) => ({
      left: (i * 41 + 7) % 96, top: (i * 19 + 5) % 44,
      size: i % 5 === 0 ? 2 : 1, opacity: 0.25 + (i % 5) * 0.1
    })), []
  )

  // ── JSX ─────────────────────────────────────────

  return (
    <div className="gm-game-viewport">
    <div className="gm-game-shell text-slate-100 flex flex-col" style={{ width: viewport.width / uiZoom, height: viewport.height / uiZoom, transform: `scale(${uiZoom})`, transformOrigin: 'top left', '--gm-width': `${viewport.width / uiZoom}px`, '--gm-height': `${viewport.height / uiZoom}px` } as React.CSSProperties}>

      {/* Save/Load Modal */}
      {showSaveModal && (
        <div className="gm-dialog-backdrop fixed inset-0 flex items-center justify-center bg-black/85 p-4" style={{ zIndex: 80 }}
          onClick={() => setShowSaveModal(false)}>
          <div className="w-full max-w-md rounded-2xl p-6" style={{ background: '#13131f', border: '1px solid rgba(251,191,36,0.25)' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-white">💾 저장 / 불러오기</h2>
              <button onClick={() => setShowSaveModal(false)} className="text-slate-400 hover:text-white text-lg">×</button>
            </div>
            {saveError && <p role="alert" className="text-sm text-red-300 mb-3 break-words">{saveError}</p>}
            <div className="space-y-3">
              {saveSlots.map((slot, idx) => (
                <div key={idx} className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div>
                      <p className="text-sm font-bold text-white">슬롯 {idx + 1}</p>
                      {slot ? (
                        <p className="text-sm text-slate-400 mt-0.5">
                          {slot.name} · {slot.mercs.length}명 · {new Date(slot.timestamp).toLocaleDateString('ko-KR')} {new Date(slot.timestamp).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      ) : (
                        <p className="text-sm text-slate-600 mt-0.5">빈 슬롯</p>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => void saveGame(idx)} disabled={saving}
                        className="rounded-lg px-3 py-1.5 text-sm font-bold text-white transition hover:brightness-110"
                        style={{ background: 'linear-gradient(135deg,#b45309,#d97706)' }}>
                        저장
                      </button>
                      {slot && (
                        <button
                          onClick={() => loadGame(idx)} disabled={saving}
                          className="rounded-lg px-3 py-1.5 text-sm font-bold text-white transition hover:brightness-110"
                          style={{ background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)' }}>
                          불러오기
                        </button>
                      )}
                    </div>
                  </div>
                  {slot && (
                    <div className="flex flex-wrap gap-2 text-sm text-slate-500">
                      <span>🏅 명성 {slot.campaignState.fame}</span>
                      <ResourceAmount kind="gold" amount={slot.campaignState.gold} />
                      <span>⚔️ 파견 {slot.activeQuests.length}건</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── 오프닝: 접수 담당 NPC 환영 + 실전 시작 (세계관·목표는 선택 펼침) ── */}
      {showTutorial && (() => {
        const welcomeQuest = currentLearningQuest
        const fresh = learningCompletedCount(learningProgress) === 0
        const speech = getReceptionSpeech(learningProgress)
        return (
          <div role="dialog" aria-modal="false" aria-labelledby="gm-welcome-title" className="gm-intro fixed z-50 p-0" style={{ left: 8, top: 100, width: 300 }}>
            <div className="gm-float-card w-full overflow-hidden flex flex-col"
              style={{ border: '1px solid rgba(155,121,66,0.5)', borderRadius: 4, maxHeight: 'calc(var(--gm-height) - 72px)' }}>
              <div className="gm-panel-titlebar flex items-center justify-between gap-2 px-3 py-2 flex-shrink-0">
                <h2 id="gm-welcome-title" className="text-sm font-bold text-amber-100">{fresh ? '아이언홀드 길드 접수처' : '접수 담당 안내'}</h2>
                <button onClick={() => setShowTutorial(false)} aria-label="안내 닫기"
                  className="text-amber-200 text-lg leading-none px-2 flex-shrink-0">×</button>
              </div>
              <div className="px-3 py-3 overflow-y-auto flex-1 space-y-3 text-sm">
                <ReceptionSpeech mood={speech.mood}
                  line={fresh ? '어서 오세요, 길드장님! 이 낡은 건물이 이제 당신의 용병단이에요. 긴 설명보다 직접 해 보는 게 빨라요. 먼저 용병 한 명을 같이 살펴봐요.' : `다시 오셨군요. ${speech.line}`}
                  next={speech.next} />
                <details className="border-t border-stone-600/40 pt-2">
                  <summary className="cursor-pointer text-xs text-stone-300 py-1">세계관과 운영 목표 (선택)</summary>
                  <div className="mt-2 space-y-3">
                    {INTRO_STEPS.map(step => (
                      <section key={step.tag} aria-label={step.tag} className="space-y-1.5">
                        <h3 className="text-sm font-bold text-amber-100"><span aria-hidden="true">{step.icon}</span> {step.title}</h3>
                        {step.body.map((line, i) => <p key={i} className="text-xs leading-relaxed text-stone-300">{line}</p>)}
                        {step.tips.map((tip, i) => <p key={`t${i}`} className="text-xs text-stone-300">› {tip}</p>)}
                      </section>
                    ))}
                  </div>
                </details>
              </div>
              <div className="flex flex-wrap gap-2 px-3 py-3 flex-shrink-0" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <button onClick={() => setShowTutorial(false)} className="gm-button-muted px-3 py-2 text-sm text-stone-300">나중에 할게요</button>
                <div className="flex-1" />
                {welcomeQuest
                  ? <button onClick={() => { setShowTutorial(false); handleLearningAction(welcomeQuest.action) }} className="gm-button-chrome px-4 py-2 text-sm font-bold text-amber-100">{welcomeQuest.cta}</button>
                  : <button onClick={() => setShowTutorial(false)} className="gm-button-chrome px-4 py-2 text-sm font-bold text-amber-100">길드 운영 계속</button>}
              </div>
            </div>
          </div>
        )
      })()}

      {/* Floating guide yields to inline coaching while a roster/contract/result surface is open. */}
      {!showTutorial && <LearningQuestPanel progress={learningProgress} onAction={handleLearningAction} suppressed={showMercModal || showQuestModal || showLogModal} />}

      {/* ── 플레이 힌트 카드 (우하단 플로팅) ── */}
      {activeHint && (
        <div className="fixed bottom-6 right-6 z-40 w-72 rounded-2xl overflow-hidden shadow-2xl gm-float-card">
          <div className="gm-panel-titlebar flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-lg leading-none">{activeHint.icon}</span>
              <span className="text-sm font-bold" style={{ color: '#c4b5fd' }}>{activeHint.tag}</span>
            </div>
            <button onClick={() => setActiveHint(null)} className="text-slate-600 hover:text-slate-400 text-base leading-none">×</button>
          </div>
          <div className="px-4 py-3 space-y-2">
            <p className="text-sm font-bold text-white">{activeHint.title}</p>
            <p className="text-sm leading-relaxed" style={{ color: 'rgba(180,170,150,0.85)' }}>{activeHint.body}</p>
            <div className="space-y-1 pt-1">
              {activeHint.tips.map((tip, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <span className="text-purple-400 font-bold text-sm flex-shrink-0 mt-0.5">›</span>
                  <p className="text-sm" style={{ color: 'rgba(160,150,200,0.8)' }}>{tip}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="px-4 pb-3">
            <button onClick={() => setActiveHint(null)}
              className="w-full rounded-lg py-1.5 text-sm font-bold text-white transition hover:brightness-110"
              style={{ background: 'linear-gradient(135deg,#5b21b6,#7c3aed)' }}>
              알겠어요 ✓
            </button>
          </div>
        </div>
      )}

      {/* ── Header ───────────────────────────────────── */}
      <header className="gm-hud sticky top-0 z-40 flex items-center gap-3 px-4 border-b backdrop-blur-xl"
        style={{ background: 'rgba(14,9,4,0.97)', borderColor: 'rgba(180,130,50,0.25)', height: 48 }}>
        {/* 타이틀 */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-lg">🏰</span>
          <div>
            <img src="/assets/brand/title-logo.png" alt="GUILD MASTER" className="h-6 w-auto max-w-[144px] object-contain object-left" draggable={false} />
            <p className="text-xs tracking-widest uppercase mt-0.5" style={{ color: 'rgba(150,110,50,0.6)' }}>{guildRank.rank.icon} · {guildRank.rank.name}</p>
          </div>
        </div>

        {/* 길드 레벨 (타이틀 옆) */}
        {(() => {
          const gLv = computeGuildLevel(state.fame)
          const nextFame = GUILD_LEVEL_FAME[gLv] ?? null
          const pct = nextFame ? Math.round(state.fame / nextFame * 100) : 100
          return (
            <div className="flex items-center gap-1.5 rounded-lg px-2 py-1 flex-shrink-0"
              style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}>
              <span className="text-sm font-extrabold text-amber-300">Lv{gLv}</span>
              <span className="text-xs font-bold text-amber-100">{guildRank.rank.name}</span>
              {nextFame !== null ? (
                <>
                  <div className="w-14 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#b45309,#f59e0b)' }} />
                  </div>
                  <span className="text-xs" style={{ color: 'rgba(180,140,60,0.65)' }}>{state.fame}/{nextFame}</span>
                </>
              ) : <span className="text-xs text-amber-500 font-bold">MAX</span>}
            </div>
          )
        })()}

        {/* 자원 스탯 그룹 — 우측 정렬 */}
        <div className="ml-auto flex items-center gap-1">
          {[
            { id: 'day', iconSrc: UI_ICONS.timer, v: `Day ${state.day}`, label: `Day ${state.day}`, c: 'text-cyan-300', bg: 'rgba(34,211,238,0.08)', border: 'rgba(34,211,238,0.15)' },
            { id: 'gold', iconSrc: UI_ICONS.gold, v: `${state.gold}`, label: `금화 ${state.gold}`, c: 'text-amber-300', bg: 'rgba(251,191,36,0.08)', border: 'rgba(251,191,36,0.18)' },
            { id: 'fame', iconSrc: UI_ICONS.fame, v: `${state.fame}`, label: `명성 ${state.fame}`, c: 'text-fuchsia-300', bg: 'rgba(217,70,239,0.08)', border: 'rgba(217,70,239,0.15)' },
            { id: 'crystal', iconSrc: UI_ICONS.crystal, v: `${state.crystals ?? 0}`, label: `수정 ${state.crystals ?? 0}`, c: 'text-violet-300', bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.25)' },
            { id: 'mercs', icon: '👥', v: `${activeMercCount}/${maxHireCap(roomLevels['식당'] ?? 1)}`, label: `용병 ${activeMercCount}/${maxHireCap(roomLevels['식당'] ?? 1)}`, c: activeMercCount >= maxHireCap(roomLevels['식당'] ?? 1) ? 'text-red-400' : 'text-slate-300', bg: 'rgba(255,255,255,0.04)', border: activeMercCount >= maxHireCap(roomLevels['식당'] ?? 1) ? 'rgba(239,68,68,0.3)' : 'rgba(255,255,255,0.08)' },
          ].map(({ id, icon, iconSrc, v, label, c, bg, border }) => (
            <div key={id} className="gm-resource-pill flex items-center gap-1 rounded-md px-1.5 py-1"
              style={{ borderColor: border, backgroundColor: bg }} aria-label={label}>
              {iconSrc
                ? <img src={iconSrc} alt="" className="h-4 w-4 object-contain" draggable={false} />
                : <span className="text-sm leading-none">{icon}</span>}
              <span className={`text-xs font-bold ${c}`}>{v}</span>
            </div>
          ))}
        </div>

        {/* 우측 유틸 버튼 */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <div className="flex items-center rounded-md overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
            <button onClick={() => setZoomDelta(d => Math.max(-0.25, d - 0.1))}
              className="px-1.5 py-1 text-sm font-bold transition hover:brightness-125"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(160,160,160,0.8)', borderRight: '1px solid rgba(255,255,255,0.06)' }}>
              −
            </button>
            <span className="px-1.5 text-xs" style={{ color: 'rgba(140,140,140,0.6)' }}>{Math.round(uiZoom * 100)}%</span>
            <button onClick={() => setZoomDelta(d => Math.min(0.5, d + 0.1))}
              className="px-1.5 py-1 text-sm font-bold transition hover:brightness-125"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(160,160,160,0.8)', borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
              +
            </button>
          </div>
          <button onClick={() => setShowTutorial(true)}
            className="rounded-md px-2 py-1 text-xs transition hover:text-white"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', color: 'rgba(120,120,120,0.7)' }}>
            ?
          </button>
          <button onClick={() => setShowSaveModal(true)}
            className="rounded-md px-2 py-1 text-xs transition hover:brightness-110"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(160,160,160,0.8)' }}>
            💾
          </button>
        </div>
      </header>

        {/* ── Top-left buttons ── */}
        <div className="gm-toolbar absolute flex gap-1.5 rounded-2xl px-2 py-2 gm-float-card" style={{ left: 10, top: 8, zIndex: 42 }}>
          <button onClick={() => setShowQuestModal(true)}
            className="gm-button-chrome rounded-lg px-3 py-1.5 text-sm font-bold text-white transition-all relative">
            📜 계약 관리
            {(activeQuests.length > 0 || Object.keys(pendingAssign).some(k => (pendingAssign[k] ?? []).some(Boolean))) && (
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full text-xs font-extrabold flex items-center justify-center text-white"
                style={{ background: 'linear-gradient(135deg,#dc2626,#ef4444)' }}>
                {activeQuests.length + Object.keys(pendingAssign).filter(k => (pendingAssign[k] ?? []).some(Boolean)).length}
              </span>
            )}
          </button>
          <button onClick={() => setShowMercModal(true)}
            className="gm-button-chrome rounded-lg px-3 py-1.5 text-sm font-bold text-white transition-all">
            👥 용병 목록
          </button>
          <button onClick={() => { setTownNow(Date.now()); setShowTown(true) }} data-testid="open-town"
            className="gm-button-chrome rounded-lg px-3 py-1.5 text-sm font-bold text-white transition-all relative">
            🏘 마을
            {townState.dispatch && (
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full text-xs font-extrabold flex items-center justify-center text-white"
                style={{ background: 'linear-gradient(135deg,#b45309,#d97706)' }}>1</span>
            )}
          </button>
          <button onClick={() => setShowLootWarehouse(true)}
            className="gm-button-muted rounded-lg px-3 py-1.5 text-sm font-semibold transition-all"
            style={{ color: 'rgba(134,239,172,0.9)' }}>
            🎒 전리품
          </button>
          <button onClick={() => { setBattleResultPage(Math.max(0, battleResults.length - 1)); setShowLogModal(true) }}
            className="gm-button-muted rounded-lg px-3 py-1.5 text-sm font-semibold transition-all"
            style={{ color: 'rgba(230,205,160,0.95)' }}>
            📋 결과{battleResults.length > 0 && <span className="ml-1 text-xs opacity-60">{battleResults.length}</span>}
          </button>
          <button onClick={refreshArrivals}
            className="gm-button-muted inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all"
            style={{
              color: state.gold >= ARRIVAL_REFRESH_COST ? 'rgba(255,210,80,0.9)' : 'rgba(100,75,25,0.4)',
            }}>
            <span>🔄 용병</span>
            <ResourceAmount kind="gold" amount={ARRIVAL_REFRESH_COST} iconSize={14} />
          </button>
          <button onClick={premiumRefreshArrivals}
            className="gm-button-muted inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all"
            style={{
              color: (state.crystals ?? 0) >= PREMIUM_REFRESH_COST ? 'rgba(196,181,253,0.95)' : 'rgba(80,60,120,0.4)',
            }}>
            <span>고급</span>
            <ResourceAmount kind="crystal" amount={PREMIUM_REFRESH_COST} iconSize={14} />
          </button>
      {/* ── 일일 목표 카드 (우측 플로팅) ── */}
      {(() => {
        const allGoals = [
          { id: 'g1', text: '퀘스트 1건 완료', progress: questsCompletedToday, target: 1, reward: { gold: 100, fame: 0, crystals: 1 } },
          { id: 'g2', text: '퀘스트 3건 완료', progress: questsCompletedToday, target: 3, reward: { gold: 200, fame: 5, crystals: 2 } },
          { id: 'g3', text: '오늘 사망 없음', progress: deathsToday === 0 ? 1 : 0, target: 1, reward: { gold: 300, fame: 10, crystals: 2 } },
        ]
        return (
          <details className="gm-daily-goals rounded-xl gm-float-card">
            <summary className="px-2.5 py-1.5 text-sm font-bold text-amber-200 cursor-pointer">🎯 일일 목표</summary>
            <div className="px-2.5 py-1.5 space-y-1.5">
              {allGoals.map(goal => {
                const done = goalsClaimed.has(goal.id) || (goal.id === 'g3' ? deathsToday === 0 && goalsClaimed.has('g3') : questsCompletedToday >= goal.target && goalsClaimed.has(goal.id))
                const pct = Math.min(100, goal.id === 'g3' ? (deathsToday === 0 ? 100 : 0) : Math.round(goal.progress / goal.target * 100))
                return (
                  <div key={goal.id}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs" style={{ color: done ? 'rgba(134,239,172,0.9)' : 'rgba(180,170,150,0.7)' }}>{done ? '✓ ' : ''}{goal.text}</span>
                    </div>
                    <div className="h-1 rounded-full overflow-hidden mb-0.5" style={{ background: 'rgba(255,255,255,0.06)' }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: done ? '#22c55e' : 'rgba(251,191,36,0.6)' }} />
                    </div>
                    <p className="flex flex-wrap items-center gap-1 text-xs" style={{ color: 'rgba(251,191,36,0.55)' }}>
                      <ResourceAmount kind="gold" amount={goal.reward.gold} prefix="+" iconSize={13} />
                      {goal.reward.fame > 0 && <span>+{goal.reward.fame}명성</span>}
                      <ResourceAmount kind="crystal" amount={goal.reward.crystals} prefix="+" iconSize={13} />
                    </p>
                  </div>
                )
              })}
            </div>
          </details>
        )
      })()}

        </div>


      {/* ── Scene: every world layer uses the same image coordinates ── */}
      <div ref={sceneViewportRef} className="gm-scene-viewport relative flex-1" data-scene-viewport="true"
        data-panning={isScenePanning}
        onPointerDown={handleScenePointerDown} onPointerMove={handleScenePointerMove}
        onPointerUp={handleScenePointerEnd} onPointerCancel={handleScenePointerEnd} onLostPointerCapture={handleScenePointerEnd}
        onClickCapture={e => { if (suppressSceneClick.current) { suppressSceneClick.current = false; e.preventDefault(); e.stopPropagation() } }}
        onWheel={handleSceneWheel} onTouchStart={handleSceneTouchStart} onTouchMove={handleSceneTouchMove}
        onTouchEnd={handleSceneTouchEnd} onTouchCancel={handleSceneTouchEnd}
        style={{ minHeight: 0, touchAction: 'none', backgroundImage: `url(${bgBase})` }}>
        <div className="absolute inset-0 gm-scene-camera" style={{ transform: `translate(${scenePan.x}px, ${scenePan.y}px) scale(${sceneCamera.scale})`, transformOrigin: sceneCamera.origin, transition: isScenePanning ? 'none' : undefined }}>
          <div className="gm-scene-world" data-scene-world="true" style={{ width: SCENE_REF.width, height: SCENE_REF.height, transform: `translate(${sceneFit.x}px, ${sceneFit.y}px) scale(${sceneFit.scale})` }}>
            <img className="gm-world-background" src={bgBase} alt="중세 길드의 세 층과 외부 진입로" draggable={false} />
            <button className="gm-exterior-zone" title="외부 진입로 확대" aria-label="외부 진입로 확대" onClick={() => { setScenePan({ x: 0, y: 0 }); setManualSceneCamera(null); setSceneFocusId('외부') }}
              style={{ left: EXTERIOR_ZONE.x, top: EXTERIOR_ZONE.y, width: EXTERIOR_ZONE.w, height: EXTERIOR_ZONE.h }} />
            {roomOperations.map(op => {
              const zone = ROOM_ZONES[op.room]
              return <div key={op.room} data-room-zone={op.room} className={`gm-world-room gm-room-surface ${selectedRoomId === op.room ? 'gm-room-selected' : ''} ${dropTargetRoom === op.room ? 'gm-room-drop-target' : ''}`}
                style={{ left: zone.x, top: zone.y, width: zone.w, height: zone.h }}
                onClick={() => focusRoom(op.room)} onDragOver={e => e.preventDefault()}
                onDragEnter={() => draggingMercId && setDropTargetRoom(op.room)} onDragLeave={() => setDropTargetRoom(null)}
                onDrop={e => { e.preventDefault(); e.stopPropagation(); const id = e.dataTransfer.getData('roomMercId') || e.dataTransfer.getData('mercId'); if (id) updateMercRoom(id, op.room) }}>
                <button className="gm-world-room-title" style={{ fontSize: Math.max(24, 12 / (sceneFit.scale || 1)) }} onClick={e => { e.stopPropagation(); setSelectedRoomId(op.room) }}>
                  <span>{ROOM_EFFECTS[op.room].icon} {op.room} Lv{op.roomLv}</span><span>{op.badge} · {op.occupants.length}/{op.cap}{op.room === '길드마스터룸' && mercs.some(m => m.status === '영혼') ? ` · 👻${mercs.filter(m => m.status === '영혼').length}` : ''}</span>
                </button>
              </div>
            })}
            {(['back', 'front'] as const).map(depth => <div key={depth} className={`gm-world-actors gm-world-actors-${depth} gm-room-agent-layer`} data-depth={depth}>
              {roomAgents.filter(a => a.slot.depth === depth).map(({merc,slot,delay,zIndex,facing,roam}) => <button key={merc.id} type="button" draggable
                data-roam-anchor={slot.x} data-roam-min={roam.min} data-roam-max={roam.max}
                data-roam-paused={Boolean(draggingMercId || selectedMercId === merc.id || roomMercPreview?.id === merc.id || showQuestModal || showMercModal || showSaveModal || showLogModal || showTutorial)}
                data-merc-id={merc.id} data-room={merc.room} className={`gm-room-agent ${slot.wander} ${selectedMercId === merc.id ? 'gm-room-agent-selected' : ''}`}
                title={`${merc.name} - ${getRoomActionLabel(slot)}`} aria-label={`${merc.name} · ${merc.room} · 상태 보기`}
                style={{ left: slot.x, top: slot.y, zIndex, '--agent-scale': 1, '--agent-delay': `${delay}s`, '--agent-facing': facing } as React.CSSProperties}
                onClick={e => { e.stopPropagation(); setSelectedMercId(selectedMercId === merc.id ? null : merc.id); setRoomMercPreview(merc) }}
                onDragStart={e => { e.dataTransfer.setData('roomMercId', merc.id); e.dataTransfer.setData('mercId', merc.id); setDraggingMercId(merc.id); setSelectedMercId(merc.id) }}
                onDragEnd={() => { setDraggingMercId(null); setDropTargetRoom(null) }}>
                <span className="gm-room-agent-label">{merc.name} · {getRoomActionLabel(slot)}</span>
                <span className="gm-room-agent-shadow" />
                <span className={`gm-room-agent-body ${slot.animation}`} style={{ animationDelay: `${delay}s` }}>
                  {getSprite(merc.race, merc.traits.gender, merc.class) ? <img src={getSprite(merc.race, merc.traits.gender, merc.class)!} alt="" className="gm-room-agent-sprite" draggable={false} /> : <MercAvatar m={merc} size={100} />}
                </span>
              </button>)}
            </div>)}
            <img className="gm-world-foreground" src={sceneFrontProps} alt="" aria-hidden="true" draggable={false} />
            <GuildJourneyCue cue={journeyCue} onDone={clearJourney} />
            <div className="gm-world-arrivals" aria-label="입단 희망자 대기열">
              {gateArrivals.map(m => <button key={m.id} className="gm-world-arrival" aria-label={`${m.name} · ${m.class} · 고용 금화 ${m.cost}`} onClick={() => setPreviewArrival(m)}>
                <img src={getSprite(m.race, m.traits.gender, m.class) ?? ''} alt="" draggable={false} />
              </button>)}
            </div>
          </div>
        </div>
        <details className="gm-arrivals-menu gm-float-card">
          <summary>입단 희망자 {gateArrivals.length}명</summary>
          <div className="gm-arrivals-list">{gateArrivals.map(m => <button key={m.id} className="gm-button-muted text-sm px-2 py-1" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); setPreviewArrival(m) }}>{m.name} · {m.class} · {m.cost === 0 ? '무료' : <ResourceAmount kind="gold" amount={m.cost} iconSize={13} />}</button>)}
            {gateArrivals.length === 0 && <p className="text-xs p-2">다음 도착 {formatArrivalCountdown(nextArrivalTime, tickTime)}</p>}
          </div>
        </details>
        {selectedRoomOperation && (
          <div className="gm-room-control absolute rounded-xl p-3 gm-panel-shell"
            style={{ right: 12, top: 56, width: 270, backdropFilter: 'blur(10px)' }}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold tracking-widest uppercase" style={{ color: 'rgba(220,170,90,0.7)' }}>Room Control</p>
                <h3 className="text-base font-extrabold text-white mt-0.5">
                  {ROOM_EFFECTS[selectedRoomOperation.room].icon} {selectedRoomOperation.room}
                  <span className="text-xs ml-1.5 text-slate-400">Lv{selectedRoomOperation.roomLv}</span>
                  <span className="gm-room-badge ml-2 align-middle">{selectedRoomOperation.badge}</span>
                </h3>
              </div>
              <button onClick={() => setSelectedRoomId(null)} className="text-slate-500 hover:text-white text-lg leading-none px-1">×</button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mt-3">
              <div className="rounded-lg px-2 py-1.5" style={{ background: 'rgba(255,255,255,0.045)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <p className="text-[10px] text-slate-500">인원</p>
                <p className="text-sm font-bold text-white">{selectedRoomOperation.occupants.length}/{selectedRoomOperation.cap}</p>
              </div>
              <div className="rounded-lg px-2 py-1.5" style={{ background: 'rgba(255,255,255,0.045)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <p className="text-[10px] text-slate-500">상태</p>
                <p className={selectedRoomOperation.occupants.length === 0 ? 'text-sm font-bold text-slate-400' : selectedRoomOperation.occupants.length >= selectedRoomOperation.cap ? 'text-sm font-bold text-amber-300' : 'text-sm font-bold text-emerald-300'}>{selectedRoomOperation.status}</p>
              </div>
              <div className="rounded-lg px-2 py-1.5" style={{ background: 'rgba(255,255,255,0.045)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <p className="text-[10px] text-slate-500">효과</p>
                <p className="text-sm font-bold text-cyan-200">{ROOM_EFFECTS[selectedRoomOperation.room].desc[selectedRoomOperation.roomLv - 1]}</p>
              </div>
            </div>
            <p className="text-xs mt-3" style={{ color: 'rgba(200,210,220,0.76)' }}>
              {selectedRoomOperation.dailyIncome === null
                ? selectedRoomOperation.action
                : <span className="inline-flex items-center gap-1">{selectedRoomOperation.action}: <ResourceAmount kind="gold" amount={selectedRoomOperation.dailyIncome} prefix="+" iconSize={13} /><span>/일</span></span>}
            </p>
            {selectedRoomOperation.subAction && (
              <p className="text-xs mt-1" style={{ color: 'rgba(148,163,184,0.72)' }}>{selectedRoomOperation.subAction}</p>
            )}
            <div className="flex items-center gap-2 mt-3">
              {selectedRoomOperation.nextCost > 0 && (
                <button
                  disabled={!selectedRoomOperation.canUpgrade || state.gold < selectedRoomOperation.nextCost}
                  onClick={() => upgradeRoom(selectedRoomOperation.room)}
                  className="gm-button-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold text-white disabled:cursor-not-allowed">
                  <span>업그레이드</span>
                  <ResourceAmount kind="gold" amount={selectedRoomOperation.nextCost} iconSize={14} />
                </button>
              )}
              <span className="text-xs" style={{ color: selectedRoomOperation.blocked ? 'rgba(251,191,36,0.82)' : 'rgba(148,163,184,0.72)' }}>
                {selectedRoomOperation.blocked ? '상위 조건 필요' : draggingMercId ? '방 위에 놓으면 배치' : '용병을 드래그해 배치'}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1" aria-label="방의 용병">
              {selectedRoomOperation.occupants.map(m => <button key={m.id} className="gm-button-muted rounded px-2 py-1 text-xs text-stone-200" onClick={() => { setSelectedMercId(m.id); setRoomMercPreview(m) }}>{m.name}</button>)}
            </div>
            {selectedRoomOperation.room === '길드마스터룸' && mercs.filter(m => m.status === '영혼').map(m => <div key={m.id} className="mt-2 rounded border border-purple-400/30 p-2 text-xs">
              <p className="text-purple-200">👻 {m.name} · {m.class}</p>
              <div className="flex flex-wrap gap-2 mt-1">
                <button disabled={state.gold < reviveCost(m)} className="gm-button-primary inline-flex items-center gap-1 px-2 py-1" onClick={() => reviveMerc(m.id)}><span>소생</span><ResourceAmount kind="gold" amount={reviveCost(m)} iconSize={13} /><span>· {reviveChance(m)}%</span></button>
                <button className="gm-button-muted inline-flex items-center gap-1 px-2 py-1 text-purple-200" onClick={() => ascendMerc(m.id)}><span>성불</span><ResourceAmount kind="crystal" amount={1} prefix="+" iconSize={13} /></button>
              </div>
            </div>)}
          </div>
        )}
        {isSceneZoomed && <div className="gm-scene-zoom-control gm-float-card">
          <span>{sceneCamera.label || '화면 이동'} · {Math.round(sceneCamera.scale * 100)}%</span>
          <button className="gm-button-chrome px-2 py-1" onClick={resetSceneCamera}>전체 보기</button>
        </div>}
      </div>

      {/* ── Arrival Preview Modal ─────────────── */}
      {previewArrival && (() => {
        const m = previewArrival
        const canHire = activeMercCount < maxHireCap(roomLevels['식당'] ?? 1) && state.gold >= m.cost
        return (
          <div className="gm-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75"
            onClick={() => setPreviewArrival(null)}>
            <div className="gm-hire-preview rounded-2xl p-5 flex flex-col gap-3"
              onClick={e => e.stopPropagation()}
              style={{
                background: '#181711',
                border: `2px solid ${m.grade === 'S' ? 'rgba(217,70,239,0.6)' : m.grade === 'A' ? 'rgba(251,191,36,0.55)' : 'rgba(161,135,83,0.55)'}`,
                boxShadow: m.grade === 'S' ? '0 0 30px rgba(217,70,239,0.2)' : m.grade === 'A' ? '0 0 25px rgba(251,191,36,0.15)' : '0 8px 30px rgba(0,0,0,0.6)'
              }}>
              <button onClick={() => setPreviewArrival(null)} aria-label="닫기" className="gm-hire-close text-slate-500 hover:text-white text-xl leading-none">×</button>
              <div className="gm-hire-head">
                {getSprite(m.race, m.traits.gender, m.class)
                  ? <img className="gm-hire-portrait" src={getSprite(m.race, m.traits.gender, m.class)!} alt={`${m.name} 전신`} draggable={false}
                      style={{ '--gm-hire-view-box': getHirePortraitViewBox(m.race, m.traits.gender, m.class) } as CSSProperties} />
                  : <MercAvatar m={m} size={150} />}
                <div className="flex-1">
                  <p className="gm-hire-eyebrow">입단 지원서</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-lg font-bold text-white">{m.name}</span>
                    <span className={`text-sm font-bold px-1.5 py-0.5 rounded text-white ${gradeBg(m.grade)}`}>{GRADE_STARS[m.grade] ?? m.grade}</span>
                    <span className={`text-base font-bold ${ELEMENT_COLOR[m.element]}`}>{ELEMENT_ICON[m.element]}</span>
                  </div>
                  <p className="text-sm mt-0.5" style={{ color: '#d0b988' }}>{CLASS_ICONS[m.class]} {m.class} · {m.race} · {m.age}세</p>
                  <p className="text-xs mt-0.5" style={{ color: '#a8bea2' }}>{RACE_BONUS_DESC[m.race]}</p>
                </div>
              </div>
              <div className="gm-hire-record grid grid-cols-2 gap-1.5 text-sm">
                <p className="gm-hire-record-title col-span-2">능력 · 컨디션</p>
                <div className="gm-hire-stat rounded-lg px-3 py-2">
                  <StatAmount kind="power" amount={m.power} className="gm-hire-stat-value font-bold text-sm" iconSize={17} />
                </div>
                <div className="gm-hire-stat rounded-lg px-3 py-2">
                  <StatAmount kind="trap" amount={m.trap_disarm} className="gm-hire-stat-value font-bold text-sm" iconSize={17} />
                </div>
                <div className="gm-hire-stat rounded-lg px-3 py-2">
                  <StatAmount kind="cooperation" amount={m.traits.cooperation} className="gm-hire-stat-value font-bold text-sm" iconSize={17} />
                </div>
                <div className="gm-hire-stat rounded-lg px-3 py-2">
                  <p className="gm-hire-stat-label mb-0.5">컨디션</p>
                  <p className={`font-bold text-sm ${m.condition >= 70 ? 'text-emerald-800' : m.condition >= 40 ? 'text-amber-800' : 'text-red-800'}`}>💪 {m.condition}%</p>
                </div>
              </div>
              <div className="gm-hire-cost flex justify-between items-center rounded-lg px-3 py-2 text-sm"
                style={{ background: 'rgba(180,140,20,0.08)', border: '1px solid rgba(180,140,20,0.2)' }}>
                <span className="text-amber-300 font-bold inline-flex items-center gap-1">고용비: {m.cost === 0 ? '무료' : <ResourceAmount kind="gold" amount={m.cost} iconSize={15} />}</span>
                <span className="inline-flex items-center gap-1" style={{ color: 'rgba(230,211,174,0.9)' }}>일급 <ResourceAmount kind="gold" amount={MISSION_PAY_PER_DAY[m.grade] ?? 15} iconSize={14} /><span>/일</span></span>
              </div>
              {!canHire && (
                <p className="text-sm text-center text-red-400">
                  {activeMercCount >= maxHireCap(roomLevels['식당'] ?? 1) ? '식당 용량 초과 — 식당을 업그레이드하세요' : <span className="inline-flex items-center gap-1">골드 부족 (보유 <ResourceAmount kind="gold" amount={state.gold} iconSize={14} />)</span>}
                </p>
              )}
              <div className="gm-hire-actions flex gap-2 mt-1">
                <button
                  onClick={() => { dismissArrival(m.id); setPreviewArrival(null) }}
                  className="flex-1 rounded-xl py-2 text-sm font-bold transition hover:brightness-125"
                  style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#efb3a9' }}>
                  ✕ 거절
                </button>
                <button
                  disabled={!canHire}
                  onClick={() => { hireMerc(m); setPreviewArrival(null) }}
                  className="flex-1 rounded-xl py-2 text-sm font-bold text-white transition active:scale-95"
                  style={{
                    background: canHire ? 'linear-gradient(135deg,#b45309,#f59e0b)' : 'rgba(100,80,30,0.3)',
                    border: canHire ? '1px solid rgba(251,191,36,0.5)' : '1px solid rgba(100,80,30,0.2)',
                    opacity: canHire ? 1 : 0.5, cursor: canHire ? 'pointer' : 'not-allowed'
                  }}>
                  ⚔ 고용
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Room Merc Detail Modal ──────────────────────── */}
      {roomMercPreview && (() => {
        const m = roomMercPreview
        const passiveStats = getMercPassiveStats(m.passives ?? [])
        const slotLabel: Record<string, string> = { weapon: '무기', head: '머리', body: '몸통', accessory: '장신구' }
        const activeSynergies = PASSIVE_SYNERGIES.filter(s =>
          s.passiveIds.every(pid => (m.passives ?? []).includes(pid))
        )
        return (
          <div className="gm-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75"
            onClick={() => setRoomMercPreview(null)}>
            <div className="rounded-2xl p-5 flex flex-col gap-3 overflow-y-auto"
              style={{ width: 340, maxHeight: 'calc(var(--gm-height) * 0.85)', background: '#0d0b1a',
                border: `2px solid ${m.grade === 'S' ? 'rgba(217,70,239,0.6)' : m.grade === 'A' ? 'rgba(251,191,36,0.55)' : m.grade === 'B' ? 'rgba(52,211,153,0.5)' : 'rgba(100,70,180,0.4)'}`,
                boxShadow: m.grade === 'S' ? '0 0 30px rgba(217,70,239,0.2)' : m.grade === 'A' ? '0 0 25px rgba(251,191,36,0.15)' : '0 8px 30px rgba(0,0,0,0.6)' }}
              onClick={e => e.stopPropagation()}>
              {/* 헤더 */}
              <div className="flex items-center gap-3">
                <MercAvatar m={m} size={64} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-white">{m.name}</span>
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded text-white ${gradeBg(m.grade)}`}>{GRADE_STARS[m.grade] ?? m.grade}</span>
                    <span className={`text-sm font-bold ${ELEMENT_COLOR[m.element]}`}>{ELEMENT_ICON[m.element]}</span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'rgba(160,120,60,0.85)' }}>Lv{m.level} · {CLASS_ICONS[m.class]} {m.class} · {m.race} · {m.age}세</p>
                  {m.leavingAt ? (
                    <p className="text-xs mt-0.5 font-bold text-red-400">📜 퇴단 예고 — {Math.max(0, Math.ceil((m.leavingAt - Date.now()) / 86400000))}일 후 떠남</p>
                  ) : (
                    <p className="text-xs mt-0.5" style={{ color: 'rgba(120,180,140,0.7)' }}>{RACE_BONUS_DESC[m.race]}</p>
                  )}
                </div>
                <button onClick={() => setRoomMercPreview(null)} className="text-slate-500 hover:text-white text-xl leading-none self-start">×</button>
              </div>
              {/* 상태바 */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs mb-0.5">
                  <span style={{ color: 'rgba(130,130,150,0.7)' }}>컨디션</span>
                  <span className={m.condition >= 70 ? 'text-emerald-400' : m.condition >= 40 ? 'text-amber-400' : 'text-red-400'}>{m.condition}%</span>
                </div>
                {condBar(m.condition)}
                <div className="flex justify-between text-xs mb-0.5 mt-1.5">
                  <span style={{ color: 'rgba(130,130,150,0.7)' }}>사기</span>
                  <span className={(m.morale ?? 70) >= 70 ? 'text-indigo-400' : (m.morale ?? 70) >= 40 ? 'text-amber-400' : 'text-red-400'}>{m.morale ?? 70}%</span>
                </div>
                {moraleBar(m.morale ?? 70)}
                <div className="flex justify-between text-xs mt-1.5">
                  <span style={{ color: 'rgba(130,130,150,0.7)' }}>호감도</span>
                  <span className={m.favorability >= 61 ? 'text-rose-400' : m.favorability >= 41 ? 'text-slate-300' : 'text-slate-500'}>{favEmoji(m.favorability)} {m.favorability}</span>
                </div>
              </div>
              {/* 능력치 그리드 */}
              <div className="grid grid-cols-2 gap-1.5 text-sm">
                {[
                  { l: '실효 전력', v: effPower(m), c: 'text-cyan-300' },
                  { l: '공격력',   v: m.stats.공격력,    c: 'text-red-300' },
                  { l: '함정해제', v: m.trap_disarm,     c: 'text-purple-300' },
                  { l: '생존율',   v: m.stats.생존율,    c: 'text-emerald-300' },
                  { l: 'HP',       v: `${m.hp}/100`,     c: m.hp >= 70 ? 'text-emerald-400' : m.hp >= 40 ? 'text-amber-400' : 'text-red-400' },
                  { l: '협조성',   v: m.traits.cooperation, c: 'text-green-300' },
                ].map(({ l, v, c }) => (
                  <div key={l} className="rounded-lg px-3 py-1.5" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
                    <p className="text-slate-500 mb-0.5" style={{ fontSize: 11 }}>{l}</p>
                    <p className={`font-bold text-sm ${c}`}>{v}</p>
                  </div>
                ))}
              </div>
              {/* 장비 */}
              <div>
                <p className="text-xs font-bold mb-1.5" style={{ color: 'rgba(180,160,220,0.7)' }}>장비</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['weapon', 'head', 'body', 'accessory'] as const).map(slot => {
                    const item = m.equipment[slot] ? findEquip(m.equipment[slot]!) : null
                    return (
                      <div key={slot} className="rounded-lg px-2 py-1.5" style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${item ? 'rgba(180,140,60,0.35)' : 'rgba(255,255,255,0.06)'}` }}>
                        <p className="text-slate-600 mb-0.5" style={{ fontSize: 10 }}>{slotLabel[slot]}</p>
                        {item ? (
                          <p className="text-xs font-bold" style={{ color: item.grade === 'S' ? '#e879f9' : item.grade === 'A' ? '#fbbf24' : item.grade === 'B' ? '#34d399' : item.grade === 'C' ? '#38bdf8' : '#94a3b8' }}>{item.name}</p>
                        ) : (
                          <p className="text-xs text-slate-600">없음</p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
              {/* 패시브 */}
              {(m.passives ?? []).length > 0 && (
                <div>
                  <p className="text-xs font-bold mb-1.5" style={{ color: 'rgba(180,160,220,0.7)' }}>패시브</p>
                  <div className="space-y-1">
                    {(m.passives ?? []).map(pid => {
                      const p = findPassive(pid)
                      if (!p) return null
                      return (
                        <div key={pid} className="rounded-lg px-2 py-1.5" style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)' }}>
                          <p className="text-xs font-bold text-purple-300">{p.name}</p>
                          <p className="text-xs mt-0.5" style={{ color: 'rgba(160,140,200,0.6)' }}>{p.desc}</p>
                        </div>
                      )
                    })}
                  </div>
                  {activeSynergies.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      <p className="text-xs font-bold" style={{ color: 'rgba(250,200,80,0.7)' }}>✦ 시너지</p>
                      {activeSynergies.map((s, i) => (
                        <div key={i} className="rounded-lg px-2 py-1.5" style={{ background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.25)' }}>
                          <p className="text-xs text-amber-300">{s.desc}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {/* XP */}
              <div className="rounded-lg px-3 py-2 flex justify-between items-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span className="text-xs text-slate-500">경험치</span>
                <span className="text-xs text-amber-300 font-bold">{m.experience} / {m.expToNext}</span>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Quest Modal (left-side panel) ─────────────── */}
      {showQuestModal && (
        <div className="gm-contract-panel gm-panel-shell fixed left-2 bottom-2 z-30 flex flex-col overflow-hidden rounded-2xl"
          style={{ top: 56, width: '40%', maxWidth: 620 }}>
          {/* ── 패널 헤더 ── */}
          <div
            className="gm-panel-titlebar flex-shrink-0"
            role="region"
            aria-label="계약 안내와 편성 조작"
            tabIndex={0}
          >
            {/* 타이틀 행 */}
            <div className="flex items-center justify-between px-4 pt-3 pb-2 gap-2">
              <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                <span className="text-lg leading-none flex-shrink-0">📜</span>
                <span className="text-sm font-extrabold text-white tracking-wide flex-shrink-0">계약 관리</span>
                {activeQuests.length > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full font-bold flex-shrink-0"
                    style={{ background: 'rgba(14,165,233,0.15)', color: '#38bdf8', border: '1px solid rgba(14,165,233,0.3)' }}>
                    ⚔{activeQuests.length}건
                  </span>
                )}
              </div>
              <button onClick={() => setShowQuestModal(false)}
                className="gm-button-muted flex-shrink-0 flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold transition-all"
                style={{ color: '#fca5a5' }}>
                ✕ 닫기
              </button>
            </div>
            {/* 탭 행 */}
            {currentLearningQuest && <div className="px-4 pb-3 text-sm text-stone-200 leading-relaxed">
              <p className="font-bold text-amber-100">학습 {currentLearningQuest.index + 1}/6 · {currentLearningQuest.title}</p>
              <ReceptionCueInline cue={getReceptionCue(learningProgress, 'quest')} onAction={handleLearningAction} />
              <details className="mt-1">
                <summary className="cursor-pointer text-xs text-stone-400">자세한 설명</summary>
                <p className="text-xs mt-1">{currentLearningQuest.detail}</p>
              </details>
              {['prepare', 'dispatch', 'redispatch'].includes(currentLearningQuest.id) && <label className="block mt-2 text-xs text-stone-300">
                편성할 용병 선택
                <select aria-label="학습 편성 용병" value={selectedMercId ?? ''} onChange={e => setSelectedMercId(e.target.value || null)} className="block mt-1 w-full p-2 text-sm bg-stone-950 text-stone-100 border border-stone-600">
                  <option value="">용병을 선택하세요</option>
                  {mercs.filter(m => m.status === '대기중' && m.condition >= 10 && !deployedMercIds.has(m.id) && !pendingMercIds.has(m.id)).map(m => <option key={m.id} value={m.id}>{m.name} · {m.class} · {m.element} · 컨디션 {m.condition}</option>)}
                </select>
                {selectedMercId && <span className="block mt-1 break-words">선택: {mercs.find(m => m.id === selectedMercId)?.name}</span>}
              </label>}
            </div>}
            <div className="flex px-4 gap-1">
              {(['quests', 'buildings'] as const).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)}
                  className="px-4 py-1.5 text-sm font-bold transition-all rounded-t-lg"
                  style={activeTab === tab ? {
                    background: tab === 'quests' ? 'rgba(59,130,246,0.18)' : 'rgba(16,185,129,0.18)',
                    color: tab === 'quests' ? '#93c5fd' : '#6ee7b7',
                    borderTop: `1px solid ${tab === 'quests' ? 'rgba(59,130,246,0.4)' : 'rgba(16,185,129,0.4)'}`,
                    borderLeft: `1px solid ${tab === 'quests' ? 'rgba(59,130,246,0.4)' : 'rgba(16,185,129,0.4)'}`,
                    borderRight: `1px solid ${tab === 'quests' ? 'rgba(59,130,246,0.4)' : 'rgba(16,185,129,0.4)'}`,
                    borderBottom: '2px solid rgba(4,4,12,0.98)',
                    marginBottom: '-1px',
                  } : {
                    background: 'transparent',
                    color: 'rgba(130,130,130,0.5)',
                    border: '1px solid transparent',
                    marginBottom: '-1px',
                  }}>
                  {tab === 'quests' ? '📜 계약' : '🏗 건물'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col overflow-hidden flex-1 min-h-0">

            {activeTab === 'quests' && (<>
                {/* ── 진행 중 섹션 (고정) ── */}
                <div className="flex-shrink-0 overflow-y-auto" style={{ maxHeight: activeQuests.length > 0 ? '38%' : 0, borderBottom: activeQuests.length > 0 ? '2px solid rgba(14,165,233,0.2)' : 'none', background: 'rgba(4,10,22,0.95)' }}>
                  {activeQuests.length > 0 && (
                  <div className="p-3">
                    <p className="text-xs font-bold mb-2 px-2 py-1 rounded inline-flex items-center gap-1.5"
                      style={{ color: '#38bdf8', background: 'rgba(14,165,233,0.12)', border: '1px solid rgba(14,165,233,0.25)' }}>
                      ⚔ 파견 중 {activeQuests.length}건
                    </p>
                    <div className="space-y-2">
                      {activeQuests.map(aq => {
                        const quest = ALL_QUESTS.find(q => q.id === aq.questId)!
                        const elapsed = Math.max(0, aq.durationMs - Math.max(0, aq.completesAt - tickTime))
                        const pct = Math.min(100, (elapsed / aq.durationMs) * 100)
                        return (
                          <div key={aq.questId} className="gm-card-chrome rounded-xl overflow-hidden"
                            style={{ background: 'rgba(8,20,35,0.9)', border: '1px solid rgba(14,165,233,0.4)' }}>
                            <div className="h-0.5 w-full" style={{ background: `linear-gradient(90deg, rgba(14,165,233,0.9) ${pct}%, rgba(14,165,233,0.15) ${pct}%)` }} />
                            <div className="px-3 py-2.5">
                              <div className="flex items-center justify-between mb-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-sm ${ELEMENT_COLOR[quest.element]}`}>{ELEMENT_ICON[quest.element]}</span>
                                  <p className="text-sm font-bold text-white">{quest.name}</p>
                                  {quest.trapFocus && <span className="text-xs text-purple-300 font-bold">🔧함정</span>}
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="flex gap-0.5">
                                    {[...Array(5)].map((_, i) => (
                                      <div key={i} className="w-1.5 h-1.5 rounded-full" style={{ background: i < Math.ceil(pct / 20) ? '#0ea5e9' : 'rgba(255,255,255,0.08)' }} />
                                    ))}
                                  </div>
                                  <span className="text-xs font-bold text-sky-300 tabular-nums">⏱ {formatTimeLeft(aq.completesAt)}</span>
                                  <button onClick={() => instantCompleteQuest(aq.questId)}
                                    className="inline-flex items-center gap-1 text-xs rounded px-1.5 py-0.5 font-bold transition hover:brightness-125"
                                    style={{
                                      background: state.crystals >= 1 ? 'rgba(139,92,246,0.2)' : 'rgba(255,255,255,0.04)',
                                      border: `1px solid ${state.crystals >= 1 ? 'rgba(139,92,246,0.5)' : 'rgba(255,255,255,0.08)'}`,
                                      color: state.crystals >= 1 ? '#c4b5fd' : 'rgba(100,100,100,0.5)',
                                      cursor: state.crystals >= 1 ? 'pointer' : 'not-allowed',
                                    }}>
                                    <span>즉시 완료</span><ResourceAmount kind="crystal" amount={1} iconSize={13} />
                                  </button>
                                </div>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden mb-2" style={{ background: 'rgba(255,255,255,0.06)' }}>
                                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#0284c7,#38bdf8)' }} />
                              </div>
                              <div className="flex flex-wrap gap-1">
                                <LiveDispatchPreview key={aq.dispatchId ?? aq.questId} contract={aq} progress={learningProgress} roster={mercs} day={state.day} deployedIds={deployedMercIds} pendingIds={pendingMercIds}
                                  readRisk={party => getLiveDispatchRisk(quest, party)} />
                                {aq.assignedMercIds.map(mid => {
                                  const m = mercs.find(x => x.id === mid)
                                  if (!m) return null
                                  return (
                                    <span key={mid} className="text-xs rounded-full px-2 py-0.5 text-white flex items-center gap-1"
                                      style={{ background: 'rgba(14,165,233,0.2)', border: '1px solid rgba(14,165,233,0.35)' }}>
                                      {RACE_ICONS[m.race]}{m.name}
                                      <span className={ELEMENT_COLOR[m.element]}>{ELEMENT_ICON[m.element]}</span>
                                      <span style={{ color: 'rgba(150,220,255,0.65)' }}>{m.condition}%</span>
                                    </span>
                                  )
                                })}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                </div>

                {/* ── 수주 가능 섹션 (스크롤) ── */}
                <div
                  className="flex-1 overflow-y-auto p-3"
                  role="region"
                  tabIndex={0}
                  aria-label="수주 가능한 계약 목록"
                >
                  <ContractFollowupNotice state={contractFollowup} />
                  <p className="text-sm font-bold mb-2 px-1 py-0.5 rounded"
                    style={{ color: 'rgba(200,160,60,0.9)', background: 'rgba(180,100,20,0.15)', display: 'inline-block' }}>
                    📋 수주 가능 {questPool.filter(id => !activeQuests.some(aq => aq.questId === id)).length}건
                  </p>
                  <p className="mb-2 px-1 text-xs leading-relaxed text-stone-300 break-words">육성은 기본 위험·소모가 낮은 의뢰, 전문 대응은 함정·장기전·전열 판단이 필요한 의뢰입니다. 실제 위험은 현재 편성에 따라 달라지며 성공을 보장하지 않습니다.</p>
                  <div className="space-y-2">
                    {questPool
                      .map(id => ALL_QUESTS.find(q => q.id === id))
                      .filter((q): q is typeof ALL_QUESTS[0] => !!q && !activeQuests.some(aq => aq.questId === q.id))
                      .map(quest => {
                        const assigned = pendingAssign[quest.id] ?? []
                        const filledSlots = assigned.filter(Boolean)
                        const rotationMercs = mercs.filter(m => filledSlots.includes(m.id) && getRepeatDispatchDrain(m, state.day) > 0)
                        const canLaunch = filledSlots.length >= 1 && rotationMercs.every(m => m.condition - REPEAT_DISPATCH_DRAIN >= 10)
                        const projectedMercs = rotationMercs.length === 0 ? mercs : mercs.map(m => filledSlots.includes(m.id)
                          ? { ...m, condition: Math.max(0, m.condition - getRepeatDispatchDrain(m, state.day)) }
                          : m)
                        const successRate = filledSlots.length > 0 ? calcSuccessRate(quest, filledSlots, projectedMercs) : 0
                        const assignedMercs = filledSlots.map(id => projectedMercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
                        const totalAssignedEff = assignedMercs.reduce((total, mercenary) => total + effPowerVs(mercenary, quest.element), 0)
                        const powerRatio = Math.min(1, totalAssignedEff / quest.difficulty)
                        const maxDeathRisk = assignedMercs.length > 0
                          ? Math.max(...assignedMercs.map(m => calcMercDeathRisk(quest, m, assignedMercs)))
                          : quest.deathRisk
                        const risk = questRiskLabel(successRate, maxDeathRisk)
                        const monsterEncounter = getMonsterEncounter(quest)
                        const hasPending = filledSlots.length > 0
                        const readiness = getQuestReadinessComparison(quest, assignedMercs)
                        return (
                          <div key={quest.id} className="gm-card-chrome rounded-xl overflow-hidden"
                            style={{
                              background: hasPending ? 'rgba(251,191,36,0.06)' : 'rgba(8,7,18,0.8)',
                              border: `1px solid ${hasPending ? 'rgba(251,191,36,0.4)' : 'rgba(255,255,255,0.08)'}`,
                              boxShadow: hasPending ? '0 0 16px rgba(251,191,36,0.1)' : 'none',
                            }}
                            onDragOver={e => e.preventDefault()}
                            onDrop={e => {
                              e.preventDefault()
                              const mid = e.dataTransfer.getData('mercId')
                              if (!mid) return
                              setPendingAssign(prev => {
                                const cleaned: Record<string, string[]> = Object.fromEntries(
                                  Object.entries(prev).map(([qid, slots]) => [qid, slots.map(s => s === mid ? null : s) as string[]])
                                )
                                const current = cleaned[quest.id] ?? Array(quest.slots).fill(null)
                                const next = [...current] as (string|null)[]
                                const emptyIdx = next.findIndex(v => !v)
                                if (emptyIdx >= 0) next[emptyIdx] = mid
                                return { ...cleaned, [quest.id]: next as string[] }
                              })
                              setDraggingMercId(null); setSelectedMercId(null)
                            }}>
                            {/* 속성 색상 상단 스트립 */}
                            <div className="h-0.5 w-full" style={{ background: ELEMENT_BG[quest.element].replace('0.2', '0.8').replace('0.25', '0.8') }} />
                            {/* Quest 헤더 */}
                            <div className="px-2 pt-2 pb-1.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
                                  <span className={`text-sm leading-none ${ELEMENT_COLOR[quest.element]}`}>{ELEMENT_ICON[quest.element]}</span>
                                  <p className="text-xs font-bold text-white">{quest.name}</p>
                                  {followupBonusFor(contractFollowup, quest.id) > 0 && <span className="rounded border border-amber-600/50 px-1.5 py-0.5 text-xs text-amber-100 inline-flex items-center gap-1">후속 지원 · 성공 시 <ResourceAmount kind="gold" amount={followupBonusFor(contractFollowup, quest.id)} prefix="+" iconSize={13} /></span>}
                                  {questOfferPurpose(quest) && <span className="rounded border border-amber-800/50 px-1.5 py-0.5 text-xs text-amber-100">{questOfferPurpose(quest) === 'growth' ? '육성 · 낮은 기본 위험' : '전문 대응'}</span>}
                                  {quest.trapFocus && (
                                    <span className="text-xs font-bold px-1 py-0.5 rounded-full" style={{ background: 'rgba(147,51,234,0.2)', color: '#c4b5fd', border: '1px solid rgba(147,51,234,0.3)' }}>🔧</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <span className="text-xs rounded px-1 py-0.5 font-semibold" style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(160,160,160,0.75)' }}>
                                    💪{quest.difficulty}
                                  </span>
                                  <span className="text-xs rounded px-1 py-0.5 font-semibold" style={{ background: 'rgba(14,165,233,0.12)', color: 'rgba(125,211,252,0.85)' }}>
                                    ⏱{quest.duration}일
                                  </span>
                                  <span className="text-xs rounded px-1 py-0.5 font-extrabold" style={{ background: risk.bg, color: risk.color, border: `1px solid ${risk.border}` }}>
                                    {filledSlots.length > 0 ? risk.label : '편성 전'}
                                  </span>
                                </div>
                              </div>
                            </div>
                            {/* Reward row */}
                            <div className="flex gap-1 text-xs px-2 py-1.5 flex-wrap" style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                              <span className="rounded px-1 py-0.5 font-semibold" style={{ background: 'rgba(239,68,68,0.08)', color: '#fdba74' }}>👹 {monsterEncounter.label}</span>
                              <ResourceAmount kind="gold" amount={quest.reward.gold} prefix="+" iconSize={13} className="rounded px-1 py-0.5 font-semibold" />
                              <span className="rounded px-1 py-0.5 font-semibold" style={{ background: 'rgba(217,70,239,0.1)', color: '#e879f9' }}>+{quest.reward.fame}⭐</span>
                              <span className="rounded px-1 py-0.5 font-semibold" style={{ background: 'rgba(14,165,233,0.1)', color: '#7dd3fc' }}>+{quest.reward.exp}XP</span>
                              <span className="rounded px-1 py-0.5 ml-auto font-semibold" style={{ background: 'rgba(239,68,68,0.1)', color: '#fca5a5' }}>☠{Math.round(quest.deathRisk * 100)}%</span>
                            </div>
                            <div className="px-2 pt-1.5">
                            {rotationMercs.length > 0 && <p className="mb-1 break-words text-xs text-amber-200">당일 연속 파견 · {rotationMercs.map(m => m.name).join(', ')} 컨디션 -{REPEAT_DISPATCH_DRAIN}. {canLaunch ? '교대하거나 감수할 수 있습니다.' : '컨디션 10을 확보하려면 교대가 필요합니다.'}</p>}
                            {/* Wage preview */}
                            {filledSlots.length > 0 && (() => {
                              const wageCost = filledSlots.reduce((s, id) => {
                                const m = mercs.find(x => x.id === id)
                                return s + (m ? (MISSION_PAY_PER_DAY[m.grade] ?? 15) * quest.duration : 0)
                              }, 0)
                              const supportGold = followupBonusFor(contractFollowup, quest.id)
                              const net = supportGold > 0 ? Math.max(0, quest.reward.gold - wageCost) + supportGold : quest.reward.gold - wageCost
                              return (
                                <div className="flex gap-2 text-xs mb-1.5">
                                  <span className="text-orange-400 inline-flex items-center gap-1">급여 <ResourceAmount kind="gold" amount={wageCost} prefix="-" iconSize={13} /></span>
                                  <span className={`${net >= 0 ? 'text-emerald-400' : 'text-red-400'} inline-flex items-center gap-1`}>{supportGold > 0 ? '성공 시 길드 수입 (지원 포함)' : '순이익'} <ResourceAmount kind="gold" amount={Math.abs(net)} prefix={net >= 0 ? '+' : '-'} iconSize={13} /></span>
                                </div>
                              )
                            })()}
                            {/* Power bar */}
                            <div className="mb-1.5">
                              <div className="flex justify-between text-xs mb-0.5" style={{ color: 'rgba(120,120,120,0.6)' }}>
                                <span>전력 {totalAssignedEff}/{quest.difficulty}</span>
                                <span>{Math.round(powerRatio * 100)}%</span>
                              </div>
                              <div className="h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                                <div className="h-full rounded-full transition-all" style={{
                                  width: `${Math.min(100, powerRatio * 100)}%`,
                                  background: powerRatio >= 1.0 ? '#22c55e' : powerRatio >= 0.6 ? '#f59e0b' : '#ef4444'
                                }} />
                              </div>
                            </div>
                            {currentLearningQuest?.id === 'redispatch' && filledSlots.length > 0 && <LearningDispatchComparison
                              progress={learningProgress} selected={assignedMercs} roster={mercs}
                              onReason={reason => setLearningProgress(prev => advanceLearningProgress(prev, { type: 'decisionReason', reason }))} />}
                            {/* Quest requirements vs current party */}
                            <section className="mb-1.5 overflow-hidden rounded-lg"
                              aria-label={`${quest.name} 출정 준비 비교`}
                              style={{ background: 'rgba(10,8,5,0.64)', border: '1px solid rgba(180,130,50,0.24)' }}>
                              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2 py-1.5"
                                style={{ borderBottom: '1px solid rgba(180,130,50,0.16)' }}>
                                <span className="text-xs font-extrabold text-amber-100">출정 준비 비교</span>
                                <span className="text-xs font-extrabold tabular-nums"
                                  style={{ color: readiness.metCount === readiness.totalCount ? '#86efac' : '#fcd34d' }}>
                                  준비 {readiness.metCount}/{readiness.totalCount} 충족
                                </span>
                              </div>
                              <div className="divide-y divide-white/5">
                                {readiness.rows.map(row => {
                                  const statusLabel = row.status === 'met' ? '충족' : row.status === 'partial' ? '부분 충족' : '미충족'
                                  const statusColor = row.status === 'met' ? '#86efac' : row.status === 'partial' ? '#fcd34d' : '#fca5a5'
                                  return (
                                    <div key={row.id} className="grid items-center gap-x-2 px-2 py-1 text-xs"
                                      style={{ gridTemplateColumns: 'minmax(64px,0.8fr) minmax(98px,1.35fr) minmax(76px,1fr)' }}>
                                      <span className="font-bold text-slate-200">{row.label}</span>
                                      <span className="min-w-0 break-words" style={{ color: 'rgba(203,213,225,0.68)' }}>
                                        요구 {row.requirement}
                                      </span>
                                      <span className="min-w-0 break-words text-right font-bold" style={{ color: statusColor }}>
                                        {row.current} · {statusLabel}
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>
                              <p className="px-2 py-1.5 text-xs leading-relaxed"
                                style={{ color: readiness.metCount === readiness.totalCount ? '#bbf7d0' : '#fde68a', background: 'rgba(180,110,20,0.08)' }}>
                                {readiness.actionHint}
                              </p>
                            </section>
                            {/* Estimated clear time */}
                            {filledSlots.length > 0 && (() => {
                              const assignedMs = filledSlots.map(id => mercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
                              const estMs = calcQuestDurationMs(quest, assignedMs)
                              const baseMins = QUEST_BASE_TIMES_MIN[Math.min(quest.duration - 1, 7)]
                              const estMins = Math.round(estMs / 60000)
                              const speedUp = baseMins - estMins
                              const estLabel = estMins >= 60 ? `${Math.floor(estMins/60)}시간 ${estMins%60 > 0 ? `${estMins%60}분` : ''}` : `${estMins}분`
                              return (
                                <div className="flex items-center gap-1.5 mb-1.5 text-xs">
                                  <span style={{ color: 'rgba(120,120,120,0.6)' }}>예상 시간</span>
                                  <span className="font-bold" style={{ color: speedUp > 0 ? '#67e8f9' : 'rgba(160,160,160,0.7)' }}>⏱ {estLabel}</span>
                                  {speedUp > 0 && <span className="font-bold" style={{ color: '#4ade80' }}>⚡ -{speedUp}분</span>}
                                </div>
                              )
                            })()}
                            {/* Success rate */}
                            {filledSlots.length > 0 && (
                              <div className="mb-1.5">
                                <div className="flex justify-between text-xs mb-0.5">
                                  <span style={{ color: 'rgba(120,120,120,0.6)' }}>성공률</span>
                                  <span className="font-bold" style={{ color: successRate >= 70 ? '#86efac' : successRate >= 45 ? '#fcd34d' : '#fca5a5' }}>{successRate}% · {risk.label}</span>
                                </div>
                                <div className="h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                                  <div className="h-full rounded-full transition-all" style={{
                                    width: `${successRate}%`,
                                    background: successRate >= 70 ? 'linear-gradient(90deg,#22c55e,#4ade80)' : successRate >= 45 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : 'linear-gradient(90deg,#ef4444,#f87171)'
                                  }} />
                                </div>
                              </div>
                            )}
                            {filledSlots.length > 0 && (
                              <div className="flex items-center justify-between rounded-lg px-2 py-1 mb-1.5 text-xs"
                                style={{ background: risk.bg, border: `1px solid ${risk.border}` }}>
                                <span className="font-bold" style={{ color: risk.color }}>출정 판단: {risk.label}</span>
                                <span style={{ color: 'rgba(226,232,240,0.72)' }}>최대 사망위험 {Math.round(maxDeathRisk * 100)}%</span>
                              </div>
                            )}
                            {/* Chemistry score */}
                            {filledSlots.length >= 2 && (() => {
                              const partyM = filledSlots.map(id => mercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
                              const chem = calcChemistryScore(partyM)
                              const chemCol = chem >= 80 ? '#86efac' : chem >= 60 ? '#fcd34d' : chem >= 40 ? '#fb923c' : '#fca5a5'
                              const chemLabel = chem >= 80 ? '최고' : chem >= 60 ? '양호' : chem >= 40 ? '불안' : '최악'
                              return (
                                <div className="flex items-center gap-1.5 mb-1.5">
                                  <span className="text-xs" style={{ color: 'rgba(120,120,120,0.6)' }}>케미</span>
                                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                                    <div className="h-full rounded-full transition-all" style={{ width: `${chem}%`, background: chemCol }} />
                                  </div>
                                  <span className="text-xs font-bold" style={{ color: chemCol }}>{chem} {chemLabel}</span>
                                </div>
                              )
                            })()}
                            {/* Small party warning */}
                            {filledSlots.length > 0 && filledSlots.length < 3 && (
                              <div className="flex items-center gap-1 rounded px-2 py-0.5 mb-1.5 text-xs"
                                style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: 'rgba(252,165,165,0.9)' }}>
                                ⚠ 소규모 파티 — 사망 위험↑
                              </div>
                            )}
                            {/* Slots */}
                            <div className="flex gap-1 mb-1.5 flex-wrap">
                              {Array.from({ length: quest.slots }).map((_, si) => {
                                const assignedId = assigned[si] ?? null
                                const assignedMerc = assignedId ? mercs.find(m => m.id === assignedId) : null
                                const isRequired = false
                                const partyForRisk = filledSlots.map(id => mercs.find(m => m.id === id)).filter(Boolean) as Mercenary[]
                                const mercDeathRisk = assignedMerc && partyForRisk.length > 0
                                  ? calcMercDeathRisk(quest, assignedMerc, partyForRisk) : null
                                const elemMatch = assignedMerc && assignedMerc.element === quest.element
                                return (
                                  <div key={si} role="button" tabIndex={0}
                                    aria-label={`${quest.name} 편성 ${si + 1} · ${assignedMerc ? `${assignedMerc.name} 배치 해제` : selectedMercId ? '선택 용병 배치' : '용병 선택 필요'}`}
                                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } }}
                                    onClick={() => { if (assignedMerc) unassignMerc(quest.id, si); else if (selectedMercId) assignMerc(quest.id, si) }}
                                    onDragOver={e => e.preventDefault()}
                                    onDrop={e => {
                                      e.preventDefault(); e.stopPropagation()
                                      const mid = e.dataTransfer.getData('mercId')
                                      if (!mid) return
                                      setPendingAssign(prev => {
                                        const cleaned: Record<string, string[]> = Object.fromEntries(
                                          Object.entries(prev).map(([qid, slots]) => [qid, slots.map(s => s === mid ? null : s) as string[]])
                                        )
                                        const current = cleaned[quest.id] ?? Array(quest.slots).fill(null)
                                        const next = [...current] as (string|null)[]
                                        next[si] = mid
                                        return { ...cleaned, [quest.id]: next as string[] }
                                      })
                                      setDraggingMercId(null); setSelectedMercId(null)
                                    }}
                                    className="gm-slot-frame rounded cursor-pointer transition-all flex flex-col gap-0.5 flex-shrink-0"
                                    style={{
                                      padding: '3px 5px', minWidth: 70, maxWidth: 100,
                                      background: assignedMerc ? (elemMatch ? ELEMENT_BG[quest.element] : 'rgba(99,102,241,0.2)') :
                                        (selectedMercId || draggingMercId) ? 'rgba(251,191,36,0.1)' : 'rgba(255,255,255,0.04)',
                                      border: `1px solid ${assignedMerc ? (elemMatch ? 'rgba(250,204,21,0.6)' : 'rgba(99,102,241,0.5)') :
                                        (selectedMercId || draggingMercId) ? 'rgba(251,191,36,0.4)' :
                                        isRequired ? 'rgba(255,100,100,0.3)' : 'rgba(255,255,255,0.08)'}`,
                                    }}>
                                    {assignedMerc ? (
                                      <>
                                        <div className="flex items-center gap-0.5 min-w-0">
                                          <span className="flex-shrink-0 text-sm">{RACE_ICONS[assignedMerc.race]}</span>
                                          <span className="text-xs text-white break-words flex-1 min-w-0">{assignedMerc.name}</span>
                                          <span className={`flex-shrink-0 text-xs ${ELEMENT_COLOR[assignedMerc.element]}`}>{ELEMENT_ICON[assignedMerc.element]}</span>
                                        </div>
                                        {mercDeathRisk !== null && (
                                          <span className="text-xs" style={{
                                            color: mercDeathRisk >= 0.3 ? 'rgba(252,165,165,0.9)' : mercDeathRisk >= 0.15 ? 'rgba(253,224,71,0.8)' : 'rgba(134,239,172,0.8)'
                                          }}>☠{Math.round(mercDeathRisk * 100)}%</span>
                                        )}
                                        {elemMatch && <span className="text-xs text-yellow-300">✦일치</span>}
                                      </>
                                    ) : (
                                      <span className="text-xs" style={{ color: isRequired ? 'rgba(255,130,130,0.6)' : 'rgba(120,120,120,0.5)' }}>
                                        {(selectedMercId || draggingMercId) ? '▶' : isRequired ? '필수' : '선택'}
                                      </span>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                            <div className="flex gap-1.5 mt-1.5">
                              <button onClick={() => launchQuest(quest.id)} disabled={!canLaunch}
                                className="gm-button-primary flex-1 rounded-lg py-1.5 text-xs font-extrabold transition-all"
                                style={{
                                  background: canLaunch ? 'linear-gradient(135deg,#92400e,#d97706)' : 'rgba(255,255,255,0.04)',
                                  color: canLaunch ? 'white' : 'rgba(100,100,100,0.4)',
                                  border: `1px solid ${canLaunch ? 'rgba(251,146,60,0.5)' : 'rgba(255,255,255,0.04)'}`,
                                  boxShadow: canLaunch ? '0 0 8px rgba(251,146,60,0.2)' : 'none',
                                  cursor: canLaunch ? 'pointer' : 'not-allowed',
                                }}>
                                {filledSlots.length === 0 ? '⚔ 용병 배치 후 파견' : '⚔ 파견하기'}
                              </button>
                              {assigned.some(Boolean) && (
                                <button onClick={() => cancelPending(quest.id)}
                                  className="gm-button-muted rounded-lg px-2 py-1.5 text-xs transition hover:text-white"
                                  style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(130,130,130,0.6)', border: '1px solid rgba(255,255,255,0.06)' }}>
                                  초기화
                                </button>
                              )}
                            </div>
                            </div>{/* end px-2 pt-1.5 */}
                          </div>
                        )
                      })}
                  </div>
                </div>
            </>)}

            {activeTab === 'buildings' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                <p className="text-sm text-slate-500">건물을 건설·업그레이드하여 길드를 강화하세요.</p>
                {(() => {
                  const range = recruitLevelRange(buildings)
                  return (
                    <div className="gm-card-chrome rounded-xl px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold tracking-widest" style={{ color: 'rgba(125,211,252,0.68)' }}>RECRUIT PROFILE</p>
                          <p className="text-sm font-bold text-white mt-0.5">도착 용병 Lv{range.min}{range.max > range.min ? `~${range.max}` : ''}</p>
                        </div>
                        <span className="text-xs font-bold rounded-full px-2 py-1" style={{ background: 'rgba(34,197,94,0.12)', color: '#86efac', border: '1px solid rgba(34,197,94,0.24)' }}>
                          병영 기준
                        </span>
                      </div>
                      <p className="text-xs mt-1.5" style={{ color: 'rgba(148,163,184,0.72)' }}>
                        병영은 기준 레벨, 훈련소 Lv3+는 신병 훈련 보너스, 선술집 Lv3+는 상한 변동을 제공합니다.
                      </p>
                    </div>
                  )
                })()}
                {/* Merchant / Dungeon badges */}
                {merchantState?.active && (
                  <button
                    onClick={() => setShowMerchant(true)}
                    className="gm-button-chrome w-full text-sm px-3 py-1.5 rounded-lg font-bold"
                    style={{ background: 'rgba(251,191,36,0.2)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.4)' }}
                  >
                    행상인 방문 중 — 클릭하여 구매
                  </button>
                )}
                {activeDungeon && activeDungeon.status === 'active' && (
                  <button
                    onClick={() => setShowDungeon(true)}
                    className="gm-button-chrome w-full text-sm px-3 py-1.5 rounded-lg font-bold"
                    style={{ background: 'rgba(124,58,237,0.2)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.4)' }}
                  >
                    던전 진행 중: {activeDungeon.name} ({activeDungeon.currentFloor}/{activeDungeon.maxFloor}층)
                  </button>
                )}
                {/* 정기 원정 버튼 */}
                {(() => {
                  const now = Date.now()
                  const onExpedition = activeExpedition && !activeExpedition.result
                  const hasResult = activeExpedition?.result
                  const onCooldown = !activeExpedition && expeditionNextAt > now
                  const cooldownMin = onCooldown ? Math.ceil((expeditionNextAt - now) / 60000) : 0
                  return (
                    <button
                      onClick={() => setShowExpedition(true)}
                      className="gm-button-chrome w-full text-sm px-3 py-1.5 rounded-lg font-bold"
                      style={{
                        background: hasResult ? 'rgba(34,197,94,0.2)' : onExpedition ? 'rgba(139,92,246,0.15)' : onCooldown ? 'rgba(60,60,70,0.4)' : 'rgba(88,28,135,0.2)',
                        color: hasResult ? '#4ade80' : onExpedition ? '#c4b5fd' : onCooldown ? 'rgba(130,130,150,0.6)' : '#a78bfa',
                        border: `1px solid ${hasResult ? 'rgba(34,197,94,0.35)' : onExpedition ? 'rgba(139,92,246,0.3)' : onCooldown ? 'rgba(80,80,90,0.3)' : 'rgba(139,92,246,0.25)'}`,
                        cursor: onCooldown ? 'default' : 'pointer',
                      }}
                      disabled={onCooldown}
                    >
                      {hasResult ? '⚔ 원정 완료 — 보상 수령' : onExpedition ? `⚔ 원정 중 (${activeExpedition.assignedMercIds.length}명 파견)` : onCooldown ? `⚔ 원정 쿨다운 (${cooldownMin}분)` : '⚔ 정기 원정 출발'}
                    </button>
                  )
                })()}
                {(Object.keys(BUILDING_INFO) as Array<keyof typeof BUILDING_INFO>).map(id => {
                  const info = BUILDING_INFO[id]
                  const currentLv = buildings[id]
                  const isBuilt = currentLv > 0
                  const atMax = currentLv >= info.maxLevel
                  const cost = isBuilt ? upgradeCost(id, currentLv) : info.buildCost
                  const canAfford = state.gold >= cost
                  return (
                    <div key={id} className="gm-card-chrome rounded-xl overflow-hidden" style={{
                      background: isBuilt ? 'rgba(15,20,30,0.8)' : 'rgba(10,10,15,0.5)',
                      border: `1px solid ${isBuilt ? (atMax ? 'rgba(251,191,36,0.25)' : 'rgba(255,255,255,0.1)') : 'rgba(255,255,255,0.05)'}`
                    }}>
                      <div className="flex items-center justify-between px-3 py-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: isBuilt ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                            <span className="text-base leading-none">{info.icon}</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-bold text-white">{info.name}</p>
                              {isBuilt && (
                                <span className="text-sm font-bold px-1 rounded" style={{
                                  background: atMax ? 'rgba(251,191,36,0.15)' : 'rgba(255,255,255,0.08)',
                                  color: atMax ? '#fbbf24' : 'rgba(160,160,160,0.7)'
                                }}>Lv{currentLv}</span>
                              )}
                            </div>
                            <p className="text-sm mt-0.5" style={{ color: isBuilt ? 'rgba(140,200,140,0.75)' : 'rgba(120,120,120,0.5)' }}>
                              {isBuilt ? info.desc(currentLv) : '미건설'}
                            </p>
                          </div>
                        </div>
                        {!atMax && (
                          <button onClick={() => upgradeBuilding(id)} disabled={!canAfford}
                            className="gm-button-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold transition flex-shrink-0"
                            style={{
                              background: canAfford ? 'linear-gradient(135deg,#064e3b,#059669)' : 'rgba(255,255,255,0.04)',
                              color: canAfford ? '#6ee7b7' : 'rgba(100,100,100,0.4)',
                              border: `1px solid ${canAfford ? 'rgba(16,185,129,0.35)' : 'rgba(255,255,255,0.04)'}`,
                              boxShadow: canAfford ? '0 0 8px rgba(16,185,129,0.15)' : 'none',
                              cursor: canAfford ? 'pointer' : 'not-allowed'
                            }}>
                            {isBuilt ? <><span>↑</span><ResourceAmount kind="gold" amount={cost} iconSize={14} /></> : <><span>건설</span><ResourceAmount kind="gold" amount={cost} iconSize={14} /></>}
                          </button>
                        )}
                        {atMax && <span className="text-sm font-bold px-2 py-1 rounded-lg flex-shrink-0" style={{ background: 'rgba(251,191,36,0.1)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.2)' }}>MAX</span>}
                      </div>
                      {isBuilt && (
                        <div className="flex gap-0.5 px-3 pb-2">
                          {Array.from({ length: info.maxLevel }).map((_, i) => (
                            <div key={i} className="flex-1 h-1 rounded-full transition-all"
                              style={{ background: i < currentLv ? (atMax ? '#f59e0b' : '#10b981') : 'rgba(255,255,255,0.06)' }} />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Merc Modal ─────────────────────────────────── */}
      {showMercModal && (
        <div className="gm-dialog-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/80 p-4 pt-12 overflow-y-auto"
          onClick={() => setShowMercModal(false)}>
          <div className="gm-modal-frame w-full max-w-3xl rounded-2xl flex flex-col gap-3 p-4"
            onClick={e => e.stopPropagation()}>
            <div className="gm-panel-titlebar -mx-4 -mt-4 mb-1 flex items-center justify-between px-4 py-3">
              <h2 className="text-base font-bold text-white">👥 길드 용병 목록 <span className="text-sm text-slate-400 font-normal">({mercs.length}명)</span></h2>
              <button onClick={() => setShowMercModal(false)} className="text-slate-400 hover:text-white text-lg leading-none px-2">×</button>
            </div>
            <ReceptionCueInline cue={getReceptionCue(learningProgress, 'roster')} onAction={handleLearningAction} />
            <div className="gm-roster-grid grid gap-3">
              {/* 용병 목록 */}
              <div className="gm-roster-list space-y-1.5 overflow-y-auto" style={{ maxHeight: 600 }}>
                {mercs.length === 0 && <p className="text-sm text-slate-600 text-center py-8">용병이 없습니다</p>}
                {mercs.map(m => {
                  const canDrag = m.status === '대기중' && !deployedMercIds.has(m.id)
                  return (
                    <MercCard key={m.id} merc={m}
                      onClick={() => setSelectedMercDetail(selectedMercDetail?.id === m.id ? null : m)}
                      selected={selectedMercId === m.id}
                      inParty={pendingMercIds.has(m.id)}
                      showDetail
                      isDraggable={canDrag}
                      isDragging={draggingMercId === m.id}
                      onDragStart={e => { e.dataTransfer.setData('mercId', m.id); e.dataTransfer.setData('roomMercId', m.id); setDraggingMercId(m.id); setSelectedMercId(m.id) }}
                      onDragEnd={() => { setDraggingMercId(null); setDropTargetRoom(null) }}
                      onEquipClick={() => setShowEquipModal(m.id)}
                    />
                  )
                })}
              </div>
              {/* 용병 상세 */}
              <div>
                {selectedMercDetail ? (
                  <div className="gm-card-chrome rounded-xl overflow-hidden sticky top-0" style={{ background: 'rgba(10,8,18,0.95)' }}>
                    {/* Header */}
                    <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <div className="flex items-center gap-3 mb-2.5">
                        <div className="flex-shrink-0">
                          <MercAvatar m={selectedMercDetail} size={48} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-white">{selectedMercDetail.name}</p>
                            <span className={`text-sm font-bold px-1.5 py-0.5 rounded text-white ${gradeBg(selectedMercDetail.grade)}`}>{GRADE_STARS[selectedMercDetail.grade] ?? selectedMercDetail.grade}</span>
                            <span className={`text-sm font-bold ${ELEMENT_COLOR[selectedMercDetail.element]}`}>{ELEMENT_ICON[selectedMercDetail.element]}</span>
                          </div>
                          <p className="text-sm mt-0.5" style={{ color: 'rgba(140,120,90,0.85)' }}>Lv{selectedMercDetail.level} · {selectedMercDetail.race} · {CLASS_ICONS[selectedMercDetail.class]} {selectedMercDetail.class}</p>
                          <div className="flex gap-2 mt-1 text-sm">
                            <span className={selectedMercDetail.status === '파견중' ? 'text-sky-300' : selectedMercDetail.status === '부상' ? 'text-red-400' : 'text-emerald-400'}>
                              {selectedMercDetail.status === '파견중' ? '⚔ 파견중' : selectedMercDetail.status === '부상' ? '🤕 부상' : '✓ 대기중'}
                            </span>
                            <span className={selectedMercDetail.favorability >= 61 ? 'text-rose-400' : selectedMercDetail.favorability >= 41 ? 'text-slate-300' : 'text-slate-500'}>
                              {favEmoji(selectedMercDetail.favorability)} {selectedMercDetail.favorability}
                            </span>
                            <span className={(selectedMercDetail.loyalty ?? 50) >= 70 ? 'text-amber-300' : (selectedMercDetail.loyalty ?? 50) >= 40 ? 'text-slate-300' : 'text-red-400'}>
                              🛡 충성 {selectedMercDetail.loyalty ?? 50}
                            </span>
                          </div>
                        </div>
                      </div>
                      {/* Condition bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-sm" style={{ color: 'rgba(120,120,120,0.6)' }}>
                          <span>컨디션</span>
                          <span className={selectedMercDetail.condition >= 70 ? 'text-emerald-400' : selectedMercDetail.condition >= 40 ? 'text-amber-400' : 'text-red-400'}>{selectedMercDetail.condition}%</span>
                        </div>
                        {condBar(selectedMercDetail.condition)}
                        <div className="flex justify-between text-sm mt-1" style={{ color: 'rgba(120,120,120,0.6)' }}>
                          <span>사기</span>
                          <span className={(selectedMercDetail.morale ?? 70) >= 70 ? 'text-indigo-400' : (selectedMercDetail.morale ?? 70) >= 40 ? 'text-amber-400' : 'text-red-400'}>{selectedMercDetail.morale ?? 70}%</span>
                        </div>
                        {moraleBar(selectedMercDetail.morale ?? 70)}
                        <div className="flex justify-between text-sm mt-1" style={{ color: 'rgba(120,120,120,0.6)' }}>
                          <span>HP</span>
                          <span className={selectedMercDetail.hp >= 70 ? 'text-emerald-400' : selectedMercDetail.hp >= 40 ? 'text-amber-400' : 'text-red-400'}>{selectedMercDetail.hp}/100</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
                          <div className="h-full rounded-full" style={{ width: `${selectedMercDetail.hp}%`, background: selectedMercDetail.hp >= 70 ? '#22c55e' : selectedMercDetail.hp >= 40 ? '#f59e0b' : '#ef4444' }} />
                        </div>
                      </div>
                    </div>
                    {/* Stats grid */}
                    <div className="grid grid-cols-2 gap-0 text-sm" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      {[
                        { l: '실효 전력', v: effPower(selectedMercDetail), c: 'text-cyan-300', bold: true },
                        { l: '공격력', v: Math.round(selectedMercDetail.stats.공격력 * (0.4 + 0.6 * selectedMercDetail.condition / 100)), c: 'text-red-300', bold: false },
                        { l: '함정해제', v: selectedMercDetail.trap_disarm, c: selectedMercDetail.trap_disarm >= 30 ? 'text-purple-300' : 'text-slate-400', bold: false },
                        { l: '생존율', v: Math.round(selectedMercDetail.stats.생존율 * (0.4 + 0.6 * selectedMercDetail.condition / 100)), c: 'text-emerald-300', bold: false },
                        { l: '경험치', v: `${selectedMercDetail.experience}/${selectedMercDetail.expToNext}`, c: 'text-amber-300', bold: false },
                        { l: '미션 급여', v: <span className="inline-flex items-center gap-0.5"><ResourceAmount kind="gold" amount={MISSION_PAY_PER_DAY[selectedMercDetail.grade] ?? 4} iconSize={13} /><span>/일</span></span>, c: 'text-amber-300', bold: false },
                        { l: '사망 보상금', v: <ResourceAmount kind="gold" amount={selectedMercDetail.deathCost} iconSize={13} />, c: 'text-red-400', bold: false },
                        ...(selectedMercDetail.status === '영혼' ? [
                          { l: '소생 비용', v: <ResourceAmount kind="gold" amount={reviveCost(selectedMercDetail)} iconSize={13} />, c: 'text-emerald-300', bold: true },
                          { l: '소생 확률', v: `${reviveChance(selectedMercDetail)}%`, c: 'text-purple-300', bold: true },
                        ] : []),
                        { l: '나이', v: `${selectedMercDetail.age}세`, c: 'text-slate-300', bold: false },
                      ].map(({ l, v, c, bold }, idx, arr) => (
                        <div key={l} className="flex justify-between items-center px-3 py-1.5"
                          style={{
                            borderBottom: idx < arr.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                            borderRight: idx % 2 === 0 ? '1px solid rgba(255,255,255,0.04)' : 'none'
                          }}>
                          <span style={{ color: 'rgba(130,130,150,0.7)' }}>{l}</span>
                          <span className={`${c} ${bold ? 'font-bold' : 'font-semibold'}`}>{v}</span>
                        </div>
                      ))}
                    </div>
                    {selectedMercDetail.status === '부상' && (() => {
                      const recovery = previewInjuryRecovery(selectedMercDetail.condition, buildings.infirmary)
                      return <p className="text-sm text-amber-200 mt-3 leading-relaxed">부상 회복: 컨디션 {recovery.threshold} 이상인 다음 일일 처리에 파견 가능. 자연 회복 +{recovery.perDay}/실제 하루, 추가 회복 없이 약 {recovery.daysNeeded}회 처리 필요. 특별보수로 컨디션을 올려도 부상 해제는 다음 일일 처리입니다.</p>
                    })()}
                    {selectedMercDetail.status === '영혼' && (() => {
                      const revival = previewRevive(selectedMercDetail, buildings.infirmary)
                      return <p className="text-sm text-amber-200 mt-3 leading-relaxed">소생은 실패해도 비용이 소모됩니다. 성공 시 부상 · HP {revival.hp} · 컨디션 {revival.condition} · 호감도 {selectedMercDetail.favorability}→{revival.favorabilityAfter}. 바로 파견할 수 없으며, 추가 회복 없이 약 {revival.recovery.daysNeeded}회 일일 처리가 필요합니다.</p>
                    })()}
                    {/* 장비 섹션 */}
                    <div className="mt-3 border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-slate-400 text-xs">장착 장비</span>
                        <button
                          className="text-xs px-2 py-0.5 rounded"
                          style={{ background: 'rgba(139,92,246,0.2)', color: '#c4b5fd' }}
                          onClick={() => setShowEquipModal(selectedMercDetail.id)}
                        >
                          관리
                        </button>
                      </div>
                      {(['weapon', 'head', 'body', 'accessory'] as const).map(slot => {
                        const itemId = selectedMercDetail.equipment[slot]
                        const item = itemId ? findEquip(itemId) : null
                        const slotLabel = { weapon: '무기', head: '머리', body: '몸통', accessory: '장신구' }[slot]
                        const gradeColor: Record<string, string> = { S: '#e879f9', A: '#fbbf24', B: '#34d399', C: '#38bdf8', D: '#94a3b8' }
                        return (
                          <div key={slot} className="flex items-center gap-2 text-xs">
                            <span className="text-slate-500 w-8">{slotLabel}</span>
                            {item
                              ? <span className="text-slate-300">{item.icon} {item.name} <span style={{ color: gradeColor[item.grade] }}>{item.grade}</span></span>
                              : <span className="text-slate-600">(없음)</span>
                            }
                          </div>
                        )
                      })}
                    </div>
                    <div className="mt-3">
                      <StatRadar mercenary={selectedMercDetail} />
                    </div>
                    <div className="mt-3 rounded-lg p-2" style={{ background: 'rgba(56,189,248,0.06)', border: '1px solid rgba(56,189,248,0.18)' }}>
                      <p className="text-xs font-bold text-cyan-300">직업 공통 특성 · {selectedMercDetail.class}</p>
                      <p className="text-xs mt-1 text-slate-400">{CLASS_TRAITS[selectedMercDetail.class].role} · {CLASS_TRAITS[selectedMercDetail.class].description}</p>
                      <p className="text-xs font-bold text-emerald-300 mt-2">종족 특성 · {selectedMercDetail.race}</p>
                      <p className="text-xs mt-1 text-slate-400">{RACE_TRAITS[selectedMercDetail.race].role} · {RACE_TRAITS[selectedMercDetail.race].description}</p>
                      <p className="text-xs font-bold text-amber-300 mt-2">속성 특성 · {selectedMercDetail.element}</p>
                      <p className="text-xs mt-1 text-slate-400">{ELEMENT_TRAIT_DESC[selectedMercDetail.element]}</p>
                    </div>
                    {/* 패시브 섹션 */}
                    {(selectedMercDetail.passives ?? []).length > 0 && (() => {
                      const passiveStats = getMercPassiveStats(selectedMercDetail.passives ?? [])
                      const idSet = new Set(selectedMercDetail.passives ?? [])
                      const activeSynergies = PASSIVE_SYNERGIES.filter(s => idSet.has(s.passiveIds[0]) && idSet.has(s.passiveIds[1]))
                      return (
                        <div className="mt-3 border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                          <div className="flex items-center gap-1 mb-2">
                            <span className="text-xs font-bold" style={{ color: 'rgba(200,160,255,0.8)' }}>✦ 패시브</span>
                            <span className="text-xs" style={{ color: 'rgba(130,130,150,0.6)' }}>{selectedMercDetail.passives.length}/{GRADE_PASSIVE_SLOTS[selectedMercDetail.grade] ?? 1}</span>
                          </div>
                          <div className="space-y-1">
                            {(selectedMercDetail.passives ?? []).map(pid => {
                              const p = findPassive(pid)
                              if (!p) return null
                              return (
                                <div key={pid} className="flex justify-between items-center px-2 py-1 rounded text-xs"
                                  style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)' }}>
                                  <span style={{ color: '#c4b5fd' }}>{p.name}</span>
                                  <span style={{ color: 'rgba(160,160,180,0.7)' }}>{p.desc}</span>
                                </div>
                              )
                            })}
                            {activeSynergies.map(syn => (
                              <div key={syn.passiveIds.join('+')} className="flex items-center gap-1 px-2 py-1 rounded text-xs"
                                style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
                                <span style={{ color: '#fbbf24' }}>⚡ 시너지</span>
                                <span style={{ color: 'rgba(200,170,100,0.8)' }}>{syn.desc}</span>
                              </div>
                            ))}
                          </div>
                          {passiveStats.xpMod > 0 && (
                            <p className="text-xs mt-1" style={{ color: 'rgba(180,160,120,0.6)' }}>경험치 획득 +{Math.round(passiveStats.xpMod * 100)}%</p>
                          )}
                        </div>
                      )
                    })()}
                    {/* 나이 동결 버튼 */}
                    {selectedMercDetail.status !== '영혼' && (() => {
                      const frozen = selectedMercDetail.ageLockedUntil && selectedMercDetail.ageLockedUntil > Date.now()
                      const remainMs = frozen ? selectedMercDetail.ageLockedUntil! - Date.now() : 0
                      const remainDays = Math.ceil(remainMs / (24 * 60 * 60 * 1000))
                      return (
                        <button
                          onClick={() => !frozen && freezeMercAge(selectedMercDetail.id)}
                          className="mt-3 w-full rounded-lg py-1.5 text-sm font-bold transition"
                          style={{
                            background: frozen ? 'rgba(14,165,233,0.12)' : 'rgba(99,102,241,0.15)',
                            color: frozen ? 'rgba(125,211,252,0.85)' : 'rgba(199,210,254,0.85)',
                            border: `1px solid ${frozen ? 'rgba(14,165,233,0.3)' : 'rgba(99,102,241,0.3)'}`,
                            cursor: frozen ? 'default' : 'pointer'
                          }}>
                          {frozen
                            ? <span>🧊 나이 동결 중 ({remainDays}일 남음)</span>
                            : <span className="inline-flex items-center justify-center gap-1">🧊 나이 동결 · 현재 {selectedMercDetail.age}세 <ResourceAmount kind="crystal" amount={3} prefix="-" iconSize={14} /></span>}
                        </button>
                      )
                    })()}
                    {selectedMercDetail.status !== '영혼' && (
                      <button onClick={() => setManualBonusMercId(selectedMercDetail.id)}
                        className="mt-3 w-full rounded-lg py-1.5 text-sm font-bold transition"
                        style={{ background: 'rgba(245,158,11,0.14)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.32)' }}>
                        🎁 특별보수 지급
                      </button>
                    )}
                    {selectedMercDetail.status !== '파견중' && (
                      <button
                        onClick={() => dismissMerc(selectedMercDetail)}
                        className="mt-3 w-full rounded-lg py-1.5 text-sm font-bold transition"
                        style={{ background: 'rgba(239,68,68,0.12)', color: 'rgba(252,165,165,0.85)', border: '1px solid rgba(239,68,68,0.3)' }}>
                        해고
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl p-4 flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', minHeight: 200 }}>
                    <p className="text-sm text-slate-600">용병을 클릭하면 상세 정보가 표시됩니다</p>
                  </div>
                )}
                {/* 현황 요약 */}
                <div className="rounded-xl p-3 mt-2" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="grid grid-cols-2 gap-1 text-sm">
                    {[
                      { l: '총 용병', v: `${mercs.length}명`, c: 'text-white' },
                      { l: '파견 중', v: `${mercs.filter(m => m.status === '파견중').length}명`, c: 'text-sky-300' },
                      { l: '부상', v: `${mercs.filter(m => m.status === '부상').length}명`, c: 'text-red-400' },
                      { l: '대기 중', v: `${mercs.filter(m => m.status === '대기중').length}명`, c: 'text-emerald-300' },
                      { l: '미션급여 합계', v: <span className="inline-flex items-center gap-0.5"><ResourceAmount kind="gold" amount={mercs.reduce((s,m)=>(MISSION_PAY_PER_DAY[m.grade]??15)+s,0)} iconSize={13} /><span>/건</span></span>, c: 'text-amber-300' },
                      { l: '다음 도착', v: formatArrivalCountdown(nextArrivalTime, tickTime), c: 'text-slate-300' },
                    ].map(({ l, v, c }) => (
                      <div key={l} className="flex justify-between px-1">
                        <span className="text-slate-600">{l}</span>
                        <span className={`font-semibold ${c}`}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Soul Overflow Modal ────────────────────────── */}
      {showSoulOverflowModal && (() => {
        const souls = mercs.filter(m => m.status === '영혼')
        const cap = roomLevels['길드마스터룸'] ?? 1
        return (
          <div className="gm-dialog-backdrop fixed inset-0 flex items-center justify-center bg-black/90" style={{ zIndex: 60 }}>
            <div className="w-full max-w-sm rounded-2xl flex flex-col overflow-hidden"
              style={{ background: 'rgba(12,6,28,0.99)', border: '1px solid rgba(160,130,255,0.4)', boxShadow: '0 0 40px rgba(120,80,255,0.2)' }}>
              <div className="px-5 pt-5 pb-3 text-center flex-shrink-0">
                <span className="text-4xl block mb-2">👻</span>
                <p className="text-base font-extrabold text-white">영혼 수용 한계 초과</p>
                <p className="text-sm mt-1" style={{ color: 'rgba(160,130,255,0.8)' }}>
                  길드마스터룸에 영혼이 너무 많습니다 ({souls.length}/{cap})
                </p>
                <p className="text-xs mt-1.5" style={{ color: 'rgba(180,160,255,0.55)' }}>
                  성불시킬 영혼을 선택하세요. 룸 업그레이드로 수용 한계를 늘릴 수 있습니다.
                </p>
              </div>
              <div className="px-4 pb-4 space-y-2 overflow-y-auto" style={{ maxHeight: 320 }}>
                {souls.map(m => (
                  <div key={m.id} className="rounded-xl flex items-center gap-3 px-3 py-2.5"
                    style={{ background: 'rgba(80,50,160,0.18)', border: '1px solid rgba(160,130,255,0.3)' }}>
                    <MercAvatar m={m} size={40} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate" style={{ color: 'rgba(210,190,255,0.9)' }}>{m.name}</p>
                      <p className="text-xs" style={{ color: 'rgba(160,130,255,0.6)' }}>
                        {m.class} {m.grade}급 Lv{m.level}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1 flex-shrink-0">
                      <button onClick={() => reviveMerc(m.id)}
                        disabled={state.gold < reviveCost(m)}
                        className="inline-flex items-center gap-1 text-xs rounded px-2.5 py-1 font-bold transition hover:brightness-125"
                        style={{
                          background: state.gold >= reviveCost(m) ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${state.gold >= reviveCost(m) ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.06)'}`,
                          color: state.gold >= reviveCost(m) ? '#86efac' : 'rgba(80,80,80,0.4)',
                          cursor: state.gold >= reviveCost(m) ? 'pointer' : 'not-allowed',
                        }}>
                        <span>✨ 소생</span><ResourceAmount kind="gold" amount={reviveCost(m)} iconSize={13} /><span>· {reviveChance(m)}%</span>
                      </button>
                      <button onClick={() => ascendMerc(m.id)}
                        className="inline-flex items-center gap-1 text-xs rounded px-2.5 py-1 font-bold transition hover:brightness-125"
                        style={{ background: 'rgba(160,130,255,0.2)', border: '1px solid rgba(160,130,255,0.4)', color: 'rgba(210,190,255,0.9)', cursor: 'pointer' }}>
                        <span>🕊 성불</span><ResourceAmount kind="crystal" amount={1} prefix="+" iconSize={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Log Modal ──────────────────────────────────── */}
      {showLogModal && (
        <div className="gm-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/85"
          onClick={() => setShowLogModal(false)}>
          <div className="w-full max-w-lg rounded-2xl flex flex-col overflow-hidden"
            style={{ background: 'rgba(8,6,20,0.98)', border: '1px solid rgba(255,255,255,0.1)', maxHeight: 'calc(var(--gm-height) * 0.8)' }}
            onClick={e => e.stopPropagation()}>

            {battleResults.length === 0 ? (
              <>
                <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                  <span className="text-sm font-bold text-white">전투 결과</span>
                  <button onClick={() => setShowLogModal(false)} className="text-slate-500 hover:text-white text-lg leading-none">×</button>
                </div>
                <div className="px-6 py-12 text-center">
                  <p className="text-slate-300 text-sm font-bold">아직 완료된 의뢰가 없습니다</p>
                  <p className="text-slate-500 text-xs mt-2">의뢰를 파견하면 보상과 피해, 다음 조치가 여기에 정리됩니다.</p>
                </div>
              </>
            ) : (() => {
              const page = battleResults[battleResultPage]
              const hasPrev = battleResultPage > 0
              const hasNext = battleResultPage < battleResults.length - 1
              const resultSections = groupQuestResultLines(page.lines)
              return (
                <>
                  {/* 헤더 */}
                  <div className="flex items-center justify-between px-4 py-2.5 flex-shrink-0"
                    style={{ borderBottom: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.02)' }}>
                    <span className="text-xs text-slate-500">{battleResultPage + 1} / {battleResults.length}</span>
                    <span className="text-sm font-bold text-white">전투 결과</span>
                    <button onClick={() => setShowLogModal(false)} className="text-slate-500 hover:text-white text-lg leading-none">×</button>
                  </div>

                  {/* 결과 헤드라인 */}
                  <div className="relative flex flex-col items-center py-6 flex-shrink-0"
                    style={{ background: page.success ? 'rgba(34,197,94,0.06)' : 'rgba(239,68,68,0.06)' }}>
                    <ReturnReportStamp key={battleResultPage} success={page.success} quiet={resultSections.some(s => s.key === 'deaths' || s.key === 'injuries')} snapshot={getReturnSnapshot(page)} />
                    <span className="text-5xl mb-2">{page.success ? '✅' : '❌'}</span>
                    <p className="text-base font-extrabold text-white">{page.questName}</p>
                    <p className={`text-sm font-bold mt-0.5 ${page.success ? 'text-emerald-400' : 'text-red-400'}`}>
                      {page.success ? '임무 성공' : '임무 실패'}
                    </p>
                  </div>

                  {/* 판단 순서에 맞춰 구분한 상세 결과 */}
                  <div className="overflow-y-auto px-4 py-4 space-y-3 flex-1 min-h-0">
                    {resultSections.map(section => {
                      const toneStyle = section.tone === 'danger'
                        ? { border: 'rgba(239,68,68,0.28)', background: 'rgba(239,68,68,0.08)', label: '#fca5a5' }
                        : section.tone === 'warning'
                          ? { border: 'rgba(251,146,60,0.24)', background: 'rgba(251,146,60,0.07)', label: '#fdba74' }
                          : section.tone === 'positive'
                            ? { border: 'rgba(34,197,94,0.22)', background: 'rgba(34,197,94,0.06)', label: '#86efac' }
                            : { border: 'rgba(148,163,184,0.18)', background: 'rgba(255,255,255,0.03)', label: '#cbd5e1' }
                      return (
                        <section key={section.key} aria-labelledby={`result-${section.key}`}
                          className="rounded-xl overflow-hidden"
                          style={{ border: `1px solid ${toneStyle.border}`, background: toneStyle.background }}>
                          <div className="flex items-center justify-between px-3 py-2"
                            style={{ borderBottom: `1px solid ${toneStyle.border}` }}>
                            <h3 id={`result-${section.key}`} className="text-xs font-extrabold tracking-wide"
                              style={{ color: toneStyle.label }}>{section.label}</h3>
                            <span className="text-[11px] text-slate-500">{section.lines.length}건</span>
                          </div>
                          <div className="px-3 py-2 space-y-1.5">
                            {section.lines.map((line, i) => (
                              <p key={`${section.key}-${i}`} className="text-sm leading-relaxed text-slate-300 break-words">{line}</p>
                            ))}
                          </div>
                        </section>
                      )
                    })}
                  </div>

                  {currentLearningQuest?.id === 'result' && learningProgress.result && page.questName === learningProgress.result.questName && JSON.stringify(page.lines) === JSON.stringify(learningProgress.result.lines) && (
                    <div className="px-4 py-3 border-t border-stone-600/40">
                      <ReceptionCueInline cue={getReceptionCue(learningProgress, 'result')} onAction={handleLearningAction} />
                      <p className="text-sm text-stone-300 my-2">무엇을 얻었고 누가 지쳤는지 확인했다면, 다음 파견에 보낼 용병의 상태를 점검하세요.</p>
                      <button className="gm-button-chrome w-full px-3 py-2 text-sm font-bold text-amber-100" onClick={() => {
                        const questId = learningProgress.firstQuestId
                        if (questId) setLearningProgress(prev => advanceLearningProgress(prev, { type: 'resultRead', questId }))
                        setShowLogModal(false)
                        setSelectedMercDetail(null)
                        setRoomMercPreview(null)
                        setShowMercModal(true)
                      }}>내용 확인 · 다음 용병 점검</button>
                    </div>
                  )}
                  {/* 네비게이션 */}
                  <div className="flex items-center justify-between px-4 py-3 flex-shrink-0"
                    style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                    <button onClick={() => setBattleResultPage(p => p - 1)}
                      disabled={!hasPrev}
                      className="rounded-lg px-3 py-1.5 text-sm font-bold transition-all"
                      style={{
                        background: hasPrev ? 'rgba(255,255,255,0.07)' : 'transparent',
                        color: hasPrev ? 'rgba(200,200,200,0.9)' : 'rgba(80,80,80,0.4)',
                        border: `1px solid ${hasPrev ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'}`,
                        cursor: hasPrev ? 'pointer' : 'default',
                      }}>
                      ← 이전
                    </button>
                    <div className="flex gap-1">
                      {battleResults.map((r, i) => (
                        <button key={i} onClick={() => setBattleResultPage(i)}
                          className="w-2 h-2 rounded-full transition-all"
                          style={{ background: i === battleResultPage ? (r.success ? '#22c55e' : '#ef4444') : 'rgba(255,255,255,0.15)' }} />
                      ))}
                    </div>
                    <button onClick={() => setBattleResultPage(p => p + 1)}
                      disabled={!hasNext}
                      className="rounded-lg px-3 py-1.5 text-sm font-bold transition-all"
                      style={{
                        background: hasNext ? 'rgba(255,255,255,0.07)' : 'transparent',
                        color: hasNext ? 'rgba(200,200,200,0.9)' : 'rgba(80,80,80,0.4)',
                        border: `1px solid ${hasNext ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'}`,
                        cursor: hasNext ? 'pointer' : 'default',
                      }}>
                      다음 →
                    </button>
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}
      {/* ── Special Bonus Decision ───────────────────── */}
      {pendingBonusOffers[0] && (() => {
        const offer = pendingBonusOffers[0]
        const preview = previewSpecialBonus(offer, mercs)
        const canPay = state.gold >= offer.cost
        const survivorCount = offer.participantIds.filter(id => mercs.some(m => m.id === id && m.status !== '영혼')).length
        return (
          <div className="gm-dialog-backdrop fixed inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.82)', zIndex: 70 }}>
            <div className="rounded-2xl p-5 overflow-y-auto" style={{ background: '#171827', border: '1px solid rgba(251,191,36,0.32)', maxWidth: 560, width: 'calc(var(--gm-width) * 0.92)', maxHeight: 'calc(var(--gm-height) * 0.85)' }}>
              <div className="text-center mb-4">
                <div className="text-3xl mb-1">🎁</div>
                <div className="text-white font-extrabold text-xl">특별보수 결정</div>
                <div className="text-amber-300 font-bold mt-1">{offer.questName}</div>
                <div className="text-sm mt-1" style={{ color: 'rgba(226,232,240,0.75)' }}>{offer.performanceLabel} · 지급 대상 {survivorCount}명</div>
              </div>
              <div className="rounded-xl p-3 mb-3 text-xs space-y-1" style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.18)' }}>
                {offer.reasons.map(reason => <div key={reason} className="text-amber-200">• {reason}</div>)}
              </div>
              <div className="rounded-xl p-3 mb-3 text-sm space-y-1" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.22)' }}>
                <div className="font-bold text-emerald-300 inline-flex items-center gap-1">지급 시 · <ResourceAmount kind="gold" amount={offer.cost} iconSize={15} /></div>
                <div className="text-slate-300">충성 +{offer.loyaltyGain} · 사기 +{offer.moraleGain} · 컨디션 +{offer.conditionRecovery}</div>
                <div className="text-xs text-slate-500 inline-flex items-center gap-1">보유 <ResourceAmount kind="gold" amount={state.gold} iconSize={13} /></div>
              </div>
              <div className="rounded-xl p-3 mb-4 text-sm space-y-1" style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.2)' }}>
                <div className="font-bold text-red-300">미지급 시</div>
                <div className="text-slate-300">충성 -{offer.withheldLoyaltyLoss} · 사기 -{offer.withheldMoraleLoss} · 컨디션 -{offer.withheldConditionLoss}</div>
              </div>
              <div className="text-sm space-y-2 mb-4" aria-label="특별보수 후 다음 파견">
                <p className="font-bold text-white">다음 파견 · 실제 컨디션 변화</p>
                {preview.length === 0 && <p className="text-slate-300">대상 생존자가 없습니다. 지급해도 회복되는 용병이 없습니다.</p>}
                {preview.map(row => <div key={row.id} className="rounded p-2 bg-white/5 break-words">
                  <p className="font-bold text-amber-200">{row.name} · 현재 {row.before}</p>
                  <p>지급 {row.before}→{row.paidAfter} · {row.paidBlocked ? '파견 불가' : '파견 가능'}</p>
                  <p>미지급 {row.before}→{row.withheldAfter} · {row.withheldBlocked ? '파견 불가' : '파견 가능'}</p>
                  {row.injured && <p className="text-amber-300">부상 유지 · 컨디션 60 이상인 다음 일일 처리에 해제</p>}
                </div>)}
                <p className="text-xs text-slate-400">컨디션 10 미만 또는 부상·파견 중이면 출정할 수 없습니다. 컨디션은 0~100 범위로 적용됩니다.</p>
                <button onClick={() => setShowSaveModal(true)} className="rounded border border-slate-500 px-3 py-2 text-slate-200">결정 전 저장 / 불러오기</button>
              </div>
              <div className="flex gap-3">
                <button onClick={() => resolveSpecialBonus(true)} disabled={!canPay}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-2.5 rounded-lg font-extrabold text-sm"
                  style={{ background: canPay ? 'rgba(34,197,94,0.3)' : 'rgba(80,80,80,0.2)', border: `1px solid ${canPay ? 'rgba(34,197,94,0.5)' : 'rgba(120,120,120,0.15)'}`, color: canPay ? '#86efac' : '#64748b', cursor: canPay ? 'pointer' : 'not-allowed' }}>
                  {canPay ? <><span>지급</span><ResourceAmount kind="gold" amount={offer.cost} iconSize={14} /></> : '골드 부족'}
                </button>
                <button onClick={() => resolveSpecialBonus(false)} className="flex-1 py-2.5 rounded-lg font-bold text-sm"
                  style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', color: '#fca5a5' }}>
                  지급하지 않음
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {manualBonusMercId && (() => {
        const target = mercs.find(m => m.id === manualBonusMercId)
        if (!target) return null
        return <div className="gm-dialog-backdrop fixed inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.8)', zIndex: 72 }}>
          <div className="rounded-2xl p-5 w-[420px] max-w-[92vw]" style={{ background: '#171827', border: '1px solid rgba(245,158,11,0.35)' }}>
            <div className="flex justify-between items-center mb-4"><div><h2 className="text-white font-bold text-lg">🎁 특별보수 지급</h2><p className="text-sm text-amber-300">{target.name} · 현재 충성 {target.loyalty ?? 50}</p></div><button onClick={() => setManualBonusMercId(null)} className="text-slate-400">✕</button></div>
            <div className="space-y-2">{MANUAL_BONUS_TIERS.map(tier => <button key={tier.id} onClick={() => grantManualBonus(tier)} disabled={state.gold < tier.cost}
              className="w-full rounded-xl p-3 text-left disabled:opacity-40" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div className="flex justify-between"><span className="font-bold text-white">{tier.label}</span><ResourceAmount kind="gold" amount={tier.cost} className="font-bold text-amber-300" iconSize={14} /></div>
              <p className="text-xs text-slate-400 mt-1">충성 +{tier.loyalty} · 사기 +{tier.morale} · 컨디션 +{tier.condition}</p>
            </button>)}</div>
          </div>
        </div>
      })()}

      {showLootWarehouse && <div className="gm-dialog-backdrop fixed inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.82)', zIndex: 71 }}>
        <div className="rounded-2xl p-5 w-[620px] max-w-[94vw] max-h-[86vh] overflow-y-auto" style={{ background: '#171827', border: '1px solid rgba(34,197,94,0.3)' }}>
          <div className="flex justify-between items-center mb-4"><div><h2 className="text-white font-bold text-xl">🎒 전리품 창고</h2><p className="text-xs text-slate-400">퀘스트 부산물과 고유 아이템이 영구 보관됩니다.</p></div><button onClick={() => setShowLootWarehouse(false)} className="text-slate-400">✕</button></div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-5">{Object.entries(questMaterials).map(([id, quantity]) => <div key={id} className="rounded-lg p-2 text-center" style={{ background: 'rgba(255,255,255,0.05)' }}><p className="text-xs text-slate-400">{QUEST_MATERIAL_NAMES[id as keyof QuestMaterialStock]}</p><p className="text-lg font-bold text-emerald-300">{quantity}</p></div>)}</div>
          <h3 className="text-sm font-bold text-amber-300 mb-2">특별 퀘스트 아이템 ({questItems.length})</h3>
          {questItems.length === 0 ? <div className="rounded-xl py-8 text-center text-sm text-slate-500" style={{ background: 'rgba(255,255,255,0.03)' }}>아직 발견한 특별 아이템이 없습니다.</div> : <div className="space-y-2">{questItems.map(item => <div key={item.id} className="rounded-xl p-3" style={{ background: 'rgba(251,191,36,0.05)', border: '1px solid rgba(251,191,36,0.15)' }}><div className="flex justify-between"><span className="font-bold text-white">🏺 {item.name}</span><span className="text-xs text-amber-300">{item.rarity}</span></div><p className="text-xs text-slate-400 mt-1">{item.description}</p><p className="text-xs text-slate-600 mt-1">획득처: {item.sourceQuestName}</p></div>)}</div>}
        </div>
      </div>}

      {/* ── Pending Drop Modal ───────────────────────── */}
      {pendingDrop && (
        <div className="gm-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.75)' }}>
          <div className="rounded-2xl p-5" style={{ background: '#1e2030', border: '1px solid rgba(255,255,255,0.1)', maxWidth: 380, width: 'calc(var(--gm-width) * 0.9)' }}>
            <div className="text-center mb-4">
              <div className="text-2xl mb-1">{pendingDrop.icon}</div>
              <div className="text-white font-bold text-lg">전리품 획득!</div>
              <div className="text-amber-300 font-bold mt-1">[{pendingDrop.name} {pendingDrop.grade}등급]</div>
              <div className="text-slate-400 text-sm mt-2 flex justify-center gap-3 flex-wrap">
                {pendingDrop.powerBonus > 0 && <StatAmount kind="power" amount={pendingDrop.powerBonus} prefix="+" />}
                {pendingDrop.atkBonus > 0 && <StatAmount kind="attack" amount={pendingDrop.atkBonus} prefix="+" />}
                {pendingDrop.trapBonus > 0 && <StatAmount kind="trap" amount={pendingDrop.trapBonus} prefix="+" />}
                {pendingDrop.survBonus > 0 && <StatAmount kind="survival" amount={pendingDrop.survBonus} prefix="+" />}
              </div>
              {pendingDrop.passive && <div className="text-purple-400 text-sm mt-1">{pendingDrop.passive.condition}</div>}
              <div className="text-slate-500 text-xs mt-1 inline-flex items-center gap-1">구매가: <ResourceAmount kind="gold" amount={pendingDrop.buyCost} iconSize={13} /></div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => acceptDrop(pendingDrop)}
                className="flex-1 py-2 rounded-lg font-bold text-sm"
                style={{ background: 'rgba(34,197,94,0.3)', border: '1px solid rgba(34,197,94,0.5)', color: '#86efac' }}
              >
                인벤토리에 추가
              </button>
              <button
                onClick={() => rejectDrop(pendingDrop)}
                className="flex-1 py-2 rounded-lg font-bold text-sm"
                style={{ background: 'rgba(255,255,255,0.06)', color: '#94a3b8' }}
              >
                거절 (자동 장착 시도)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Equipment Modal ───────────────────────────── */}
      {showEquipModal && (() => {
        const merc = mercs.find(m => m.id === showEquipModal)
        if (!merc) return null
        return (
          <EquipmentModal
            merc={merc}
            guildInventory={guildInventory}
            onEquip={equipItem}
            onClose={() => setShowEquipModal(null)}
          />
        )
      })()}

      {/* ── Merchant Panel ────────────────────────────── */}
      {showMerchant && merchantState?.active && (
        <MerchantPanel
          merchant={merchantState}
          gold={state.gold}
          guildInventory={guildInventory}
          onBuy={item => {
            const cost = Math.round(item.buyCost * 1.2)
            if (state.gold < cost) {
              showToast('골드 부족', 'error')
            } else if (guildInventory.length >= 40) {
              showToast('인벤토리 가득 참', 'error')
            } else {
              buyFromMerchant(
                item, state.gold, guildInventory,
                (bought, cost) => {
                  setState(prev => ({ ...prev, gold: prev.gold - cost }))
                  setGuildInventory(prev => [...prev, bought])
                  showToast('구매 완료!')
                },
                log,
              )
            }
          }}
          onClose={() => setShowMerchant(false)}
        />
      )}

      {/* ── Dungeon Panel ─────────────────────────────── */}
      {showDungeon && activeDungeon && (() => {
        const baseQuest = ALL_QUESTS.find(q => q.difficulty >= 100) ?? ALL_QUESTS[0]
        const floorQuest: Quest = {
          ...baseQuest,
          id: `dg-floor-${activeDungeon.currentFloor}`,
          name: `${activeDungeon.name} ${activeDungeon.currentFloor}층`,
          difficulty: dungeonFloorDifficulty(baseQuest.difficulty, activeDungeon.currentFloor),
          deathRisk: dungeonFloorDeathRisk(baseQuest.deathRisk, activeDungeon.currentFloor),
          element: activeDungeon.element,
          reward: {
            gold: dungeonFloorGold(activeDungeon.currentFloor),
            fame: 0,
            exp: dungeonFloorXp(activeDungeon.currentFloor),
          },
          duration: 2 + activeDungeon.currentFloor,
        }
        return (
          <DungeonPanel
            dungeon={activeDungeon}
            floorQuest={floorQuest}
            availableMercs={mercs.filter(m => m.status === '대기중')}
            onDispatch={() => {}}
            onAbandon={() => { abandonDungeon(); setShowDungeon(false) }}
            onClose={() => setShowDungeon(false)}
          />
        )
      })()}

      {/* ── Expedition Panel ─────────────────────────── */}
      {showTown && (
        <TownPanel
          town={townState} mercs={mercs} deployedIds={deployedMercIds} gold={state.gold} ore={questMaterials.ore ?? 0} crystals={state.crystals ?? 0} now={townNow}
          onClose={() => setShowTown(false)}
          onBuild={() => runTownAction((t, w, now) => startSmithyBuild(t, w.gold, now))}
          onCancelBuild={() => runTownAction((t, _w, now) => cancelConstruction(t, now))}
          onForge={() => runTownAction((t, w) => buyForge(t, w.gold))}
          onSiteWork={site => runTownAction((t, w, now) => startSiteWork(t, site, w, now))}
          onCraft={kind => runTownAction((t, w) => craftSupply(t, kind, w))}
          onSelectSupply={kind => runTownAction(t => selectSupply(t, kind))}
          onTrade={side => runTownAction((t, w) => tradeOre(t, side, w))}
          onLaunch={launchTownPatrol}
          onInstant={instantTownPatrol}
          onWatch={setTownViewer}
        />
      )}
      {(() => {
        const viewed = townViewer === 'live' ? (townState.dispatch ?? townState.history[0]?.replay) : townViewer === 'replay' ? townState.history[0]?.replay : null
        if (!viewed) return null
        return <BattleViewer key={`${townViewer}-${viewed.dispatchId}`} dispatch={viewed} now={townNow}
          settled={townState.dispatch?.dispatchId !== viewed.dispatchId} onClose={() => setTownViewer(null)} />
      })()}
      {showExpedition && activeExpedition && (
        <ExpeditionPanel
          expedition={activeExpedition}
          mercs={mercs}
          onClose={() => setShowExpedition(false)}
          onClaim={claimExpedition}
        />
      )}
      {/* ── Expedition Launch Modal (메르크 선택) ──────── */}
      {showExpedition && !activeExpedition && (
        <ExpeditionLaunchModal
          mercs={mercs.filter(m => m.status === '대기중')}
          onLaunch={launchExpedition}
          onClose={() => setShowExpedition(false)}
        />
      )}
      {/* ── Story Modal ──────────────────────────────── */}
      {showStoryModal && storyContent && (
        <div className="gm-dialog-backdrop fixed inset-0 flex items-center justify-center bg-black/95" style={{ zIndex: 70 }}>
          <div className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col"
            style={{ background: 'linear-gradient(180deg,#0a0414 0%,#070210 100%)', border: '1px solid rgba(160,130,255,0.25)', boxShadow: '0 0 60px rgba(120,80,220,0.3)', maxHeight: 'calc(var(--gm-height) * 0.85)' }}>
            {/* 상단 체인 배지 */}
            <div className="px-5 pt-5 pb-3 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(160,130,255,0.15)' }}>
              <div className="flex-1">
                <div className="text-xs font-bold mb-0.5" style={{ color: 'rgba(180,150,255,0.6)', letterSpacing: '0.1em' }}>{storyContent.chainName.toUpperCase()}</div>
                <div className="text-base font-bold text-white">{storyContent.title}</div>
              </div>
              <div className="text-xs rounded-full px-2 py-0.5 font-semibold" style={{ background: 'rgba(160,130,255,0.15)', color: 'rgba(200,180,255,0.85)', border: '1px solid rgba(160,130,255,0.3)' }}>
                {storyContent.questName} 완료
              </div>
            </div>
            {/* 스토리 텍스트 */}
            <div className="px-5 py-5 flex-1 overflow-y-auto space-y-3">
              {storyContent.lines.map((line, i) => (
                <p key={i} className="text-sm leading-relaxed" style={{
                  color: line.startsWith('"') ? 'rgba(220,200,255,0.95)' : line.startsWith('새로운') ? 'rgba(250,204,21,0.9)' : 'rgba(180,165,200,0.85)',
                  fontStyle: line.startsWith('"') ? 'italic' : 'normal',
                  fontWeight: line.startsWith('새로운') ? 600 : 400,
                  paddingLeft: line.startsWith('"') ? '0.75rem' : 0,
                  borderLeft: line.startsWith('"') ? '2px solid rgba(160,130,255,0.4)' : 'none',
                }}>
                  {line}
                </p>
              ))}
            </div>
            {/* 계속 버튼 */}
            <div className="px-5 pb-5 pt-3" style={{ borderTop: '1px solid rgba(160,130,255,0.1)' }}>
              <button
                onClick={() => setShowStoryModal(false)}
                className="w-full rounded-xl py-2.5 text-sm font-bold transition-all"
                style={{ background: 'rgba(160,130,255,0.2)', color: 'rgba(220,200,255,0.95)', border: '1px solid rgba(160,130,255,0.4)' }}>
                계속 →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  )
}

export default App
