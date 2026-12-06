import type { Mercenary } from '../types'

export type LearningPartyMember = Pick<Mercenary, 'id' | 'name' | 'class' | 'element' | 'condition'>
export type LearningDecisionReason = 'condition' | 'role' | 'maintain'
export const LEARNING_DECISION_REASONS: Record<LearningDecisionReason, string> = { condition: '컨디션 고려', role: '역할·속성 고려', maintain: '기존 편성 유지' }

export function snapshotLearningParty(party: LearningPartyMember[]): LearningPartyMember[] {
  return party.slice(0, 32).map(({ id, name, class: role, element, condition }) => ({ id, name, class: role, element, condition }))
}

export interface LearningResult {
  questId: string
  questName: string
  success: boolean
  lines: string[]
}

export interface LearningProgress {
  rosterViewed: boolean
  partyPrepared: boolean
  firstQuestId: string | null
  firstPartyIds: string[]
  firstPartySnapshot?: LearningPartyMember[]
  decisionReason?: LearningDecisionReason | null
  result: LearningResult | null
  resultRead: boolean
  conditionReviewed: boolean
  secondDispatch: boolean
}

export type LearningEvent =
  | { type: 'rosterViewed' | 'partyPrepared' | 'conditionReviewed' }
  | { type: 'dispatched'; questId: string; participantIds: string[]; partySnapshot?: LearningPartyMember[] }
  | { type: 'decisionReason'; reason: LearningDecisionReason | null }
  | { type: 'questFinished'; result: LearningResult }
  | { type: 'resultRead'; questId: string }

export function createLearningProgress(): LearningProgress {
  return { rosterViewed: false, partyPrepared: false, firstQuestId: null, firstPartyIds: [], decisionReason: null, result: null, resultRead: false, conditionReviewed: false, secondDispatch: false }
}

export function restoreLearningProgress(value: unknown): LearningProgress {
  const p = createLearningProgress()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return p
  const raw = value as Partial<LearningProgress>
  p.rosterViewed = raw.rosterViewed === true
  p.partyPrepared = raw.partyPrepared === true
  if (typeof raw.firstQuestId === 'string' && raw.firstQuestId && Array.isArray(raw.firstPartyIds) && raw.firstPartyIds.some(id => typeof id === 'string')) {
    p.firstQuestId = raw.firstQuestId
    p.firstPartyIds = raw.firstPartyIds.filter((id): id is string => typeof id === 'string')
  }
  if (Array.isArray(raw.firstPartySnapshot)) {
    const seen = new Set<string>()
    p.firstPartySnapshot = raw.firstPartySnapshot.filter(m => {
      if (!m || typeof m !== 'object' || !p.firstPartyIds.includes(m.id) || seen.has(m.id) ||
        typeof m.name !== 'string' || typeof m.class !== 'string' || typeof m.element !== 'string' ||
        !Number.isFinite(m.condition) || m.condition < 0 || m.condition > 100) return false
      seen.add(m.id)
      return true
    }).slice(0, 32).map(m => ({ id: m.id, name: m.name, class: m.class, element: m.element, condition: m.condition }))
  }
  p.decisionReason = raw.decisionReason && Object.prototype.hasOwnProperty.call(LEARNING_DECISION_REASONS, raw.decisionReason) ? raw.decisionReason : null
  const result = raw.result
  if (result && p.firstQuestId && result.questId === p.firstQuestId && typeof result.questName === 'string' && typeof result.success === 'boolean' && Array.isArray(result.lines) && result.lines.every(line => typeof line === 'string')) {
    p.result = { ...result, lines: [...result.lines] }
  }
  p.resultRead = !!p.result && raw.resultRead === true
  p.conditionReviewed = p.resultRead && raw.conditionReviewed === true
  p.secondDispatch = p.rosterViewed && p.partyPrepared && p.conditionReviewed && raw.secondDispatch === true
  return p
}

export function advanceLearningProgress(p: LearningProgress, event: LearningEvent): LearningProgress {
  if (p.secondDispatch) return p
  switch (event.type) {
    case 'rosterViewed': return p.rosterViewed ? p : { ...p, rosterViewed: true }
    case 'partyPrepared': return p.partyPrepared ? p : { ...p, partyPrepared: true }
    case 'dispatched':
      if (!event.questId || event.participantIds.length === 0) return p
      if (!p.firstQuestId) return { ...p, firstQuestId: event.questId, firstPartyIds: [...event.participantIds], ...(event.partySnapshot ? { firstPartySnapshot: snapshotLearningParty(event.partySnapshot.filter(m => event.participantIds.includes(m.id))) } : {}), partyPrepared: true }
      return p.rosterViewed && p.partyPrepared && p.conditionReviewed ? { ...p, secondDispatch: true } : p
    case 'decisionReason': return p.resultRead ? { ...p, decisionReason: event.reason } : p
    case 'questFinished':
      return event.result.questId === p.firstQuestId && !p.result
        ? { ...p, result: { ...event.result, lines: [...event.result.lines] } } : p
    case 'resultRead': return p.result && event.questId === p.firstQuestId && !p.resultRead ? { ...p, resultRead: true } : p
    case 'conditionReviewed': return p.resultRead && !p.conditionReviewed ? { ...p, conditionReviewed: true } : p
  }
}

export function compareLearningParty(p: LearningProgress, selected: LearningPartyMember[], roster: Array<LearningPartyMember & { status: string }>) {
  const selectedIds = new Set(selected.map(m => m.id))
  const previous = p.firstPartyIds.map(id => {
    const before = p.firstPartySnapshot?.find(m => m.id === id)
    const current = roster.find(m => m.id === id)
    return { id, name: before?.name ?? current?.name ?? '이전 용병 (현재 명단에 없음)', beforeCondition: before?.condition ?? null,
      currentCondition: current?.condition ?? null, currentStatus: current?.status ?? '현재 명단에 없음', selected: selectedIds.has(id) }
  })
  return { hasSnapshot: p.firstPartyIds.length > 0 && previous.every(m => m.beforeCondition !== null), previous,
    retained: selected.filter(m => p.firstPartyIds.includes(m.id)).length,
    added: selected.filter(m => !p.firstPartyIds.includes(m.id)).length,
    removed: p.firstPartyIds.filter(id => !selectedIds.has(id)).length }
}

export const LEARNING_QUEST_TITLES = ['용병의 역할 살펴보기', '조건을 비교해 편성하기', '첫 계약에 파견하기', '성과와 손실 읽기', '다음 파견의 상태 점검', '판단을 확인하고 다시 파견'] as const

export function learningCompletedCount(p: LearningProgress): number {
  const flags = [p.rosterViewed, p.partyPrepared, !!p.firstQuestId, p.resultRead, p.conditionReviewed, p.secondDispatch]
  // Only contiguous lessons are shown as completed; earlier actions are retained.
  const first = flags.findIndex(done => !done)
  return first < 0 ? flags.length : first
}

export function getLearningQuest(p: LearningProgress) {
  const index = learningCompletedCount(p)
  const quests = [
    { id: 'roster', action: 'openRoster', cta: '용병 살펴보기', detail: '용병 목록에서 한 명을 골라 직업·속성·컨디션을 확인하세요. 전력만 높아도 모든 계약에 유리한 것은 아닙니다.' },
    { id: 'prepare', action: 'openQuest', cta: '계약 비교하기', detail: '계약의 출정 준비 비교에서 전력·함정·역할·속성을 읽고, 대기 용병을 선택해 빈 편성 칸에 배치하세요. 쉬운 계약부터 비교해 보세요.' },
    { id: 'dispatch', action: 'openQuest', cta: '편성 확인하고 파견', detail: '성공률과 사망 위험, 컨디션 소모를 비교한 뒤 파견을 결정하세요. 이 버튼은 계약 창을 열며 자동으로 출발시키지 않습니다.' },
    { id: 'result', action: p.result ? 'openResult' : 'openQuest', cta: p.result ? '첫 계약 결과 읽기' : '진행 중인 계약 보기', detail: p.result ? '성공 여부와 보상·부상·전사·후속 영향을 읽고 결과 아래의 학습 확인을 누르세요. 실패도 다음 판단을 배우는 결과입니다.' : '첫 파견이 진행 중입니다. 자연 완료는 최소 5분입니다. 계약 창에서 수정 1개를 쓰면 즉시 완료할 수 있으며, 사용은 선택입니다.' },
    { id: 'condition', action: 'openRoster', cta: '다음 용병 상태 점검', detail: '귀환한 용병이나 다음에 보낼 용병의 상세를 여세요. 컨디션 10 미만·부상 상태는 파견 불가이며, 부상 해제는 일일 처리 시 컨디션 60 이상입니다.' },
    { id: 'redispatch', action: 'openQuest', cta: '다음 계약 선택', detail: '첫 결과와 지금 편성을 비교하세요. 역할·컨디션을 고려해 바꿔도, 같은 편성을 유지해도 됩니다. 이유 기록은 선택이며 다음 계약을 실제 파견하면 학습이 끝납니다. 보낼 용병이 없다면 고용·회복을 먼저 진행하세요.' },
  ]
  return index < quests.length ? { ...quests[index], index, title: LEARNING_QUEST_TITLES[index] } : null
}
