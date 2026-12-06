export interface ContractFollowupState {
  resolved: boolean
  outcome: 'success' | 'failure' | null
  remaining: number
  receipt: { dispatchId: string; questId: string; bonusGold: number; settled: boolean; paidGold: number } | null
}
export const FOLLOWUP_QUEST_NAMES: Record<string, string> = { q2: '야간 경비', q13: '독숲 정찰' }

export function createContractFollowup(completedQuestIds: string[] = []): ContractFollowupState {
  return { resolved: completedQuestIds.includes('q2'), outcome: null, remaining: 0, receipt: null }
}

function bonusForOutcome(outcome: ContractFollowupState['outcome'], questId: string): number {
  if (outcome === 'success') return questId === 'q13' ? 30 : questId === 'q2' ? 10 : 0
  return outcome === 'failure' && questId === 'q2' ? 20 : 0
}

export function restoreContractFollowup(value: unknown, completedQuestIds: string[] = []): ContractFollowupState {
  const fallback = createContractFollowup(completedQuestIds)
  if (!value || typeof value !== 'object') return fallback
  const s = value as ContractFollowupState
  if (!s.resolved && completedQuestIds.includes('q2')) return fallback
  if (typeof s.resolved !== 'boolean' || ![null, 'success', 'failure'].includes(s.outcome) || !Number.isInteger(s.remaining) || s.remaining < 0 || s.remaining > 3) return fallback
  if (!s.resolved && (s.outcome !== null || s.remaining !== 0 || s.receipt !== null)) return fallback
  if (s.outcome === null && (s.remaining !== 0 || s.receipt !== null)) return fallback
  if (s.receipt !== null) {
    const r = s.receipt
    if (!r || typeof r !== 'object' || s.remaining !== 0 || typeof r.dispatchId !== 'string' || !r.dispatchId || r.dispatchId.length > 128 ||
      !bonusForOutcome(s.outcome, r.questId) || r.bonusGold !== bonusForOutcome(s.outcome, r.questId) || typeof r.settled !== 'boolean' ||
      (r.paidGold !== 0 && r.paidGold !== r.bonusGold) || (!r.settled && r.paidGold !== 0)) return fallback
    return { resolved: s.resolved, outcome: s.outcome, remaining: 0, receipt: { dispatchId: r.dispatchId, questId: r.questId, bonusGold: r.bonusGold, settled: r.settled, paidGold: r.paidGold } }
  }
  return { resolved: s.resolved, outcome: s.outcome, remaining: s.remaining, receipt: null }
}

export function followupBonusFor(state: ContractFollowupState, questId: string): number {
  return state.remaining > 0 && !state.receipt ? bonusForOutcome(state.outcome, questId) : 0
}

export function resolveContractFollowup(state: ContractFollowupState, questId: string, success: boolean) {
  if (questId !== 'q2' || state.resolved) return { state, lines: [] as string[] }
  const next: ContractFollowupState = { resolved: true, outcome: success ? 'success' : 'failure', remaining: 3, receipt: null }
  return { state: next, lines: [success
    ? '⚠ 야간 경비 후속 지원: 다음 일반 파견 3회 안에 독숲 정찰 성공 +30G 또는 야간 경비 성공 +10G 중 1회. 해당 계약 출발 시 소진, 실패 시 추가금 없음.'
    : '⚠ 야간 경비 재정비 지원: 다음 일반 파견 3회 안에 야간 경비 재도전 성공 +20G 1회. 출발 시 소진, 실패 시 추가금 없음.'] }
}

export function commitContractFollowup(state: ContractFollowupState, questId: string, dispatchId: string): ContractFollowupState {
  if (!dispatchId || state.remaining <= 0 || state.receipt) return state
  const bonusGold = followupBonusFor(state, questId)
  return bonusGold ? { ...state, remaining: 0, receipt: { dispatchId, questId, bonusGold, settled: false, paidGold: 0 } }
    : { ...state, remaining: state.remaining - 1 }
}

export function settleContractFollowup(state: ContractFollowupState, questId: string, dispatchId: string | undefined, success: boolean) {
  const r = state.receipt
  if (!r || r.settled || r.dispatchId !== dispatchId || r.questId !== questId) return { state, bonusGold: 0, lines: [] as string[] }
  const bonusGold = success ? r.bonusGold : 0
  return { state: { ...state, receipt: { ...r, settled: true, paidGold: bonusGold } }, bonusGold,
    lines: [success ? `💰 후속 지원 추가 수입 +${bonusGold}G (길드 지급, 급여·기본 보상과 별도)` : '⚠ 후속 지원 소진 — 계약 실패로 추가 보수 없음'] }
}

export function completionToken(quest: { questId: string; completesAt: number; dispatchId?: string }): string {
  return quest.dispatchId ?? `${quest.questId}:${quest.completesAt}`
}
