import type { ActiveQuest, Mercenary } from '../types'
import type { LearningProgress } from './learningQuests'
import { getRepeatDispatchDrain } from './contractRotation'

export interface LiveDispatchRisk {
  success: number
  maxDeath: number
  highestRiskNames: string[]
}

export interface LiveDispatchPreview {
  currentParty: Mercenary[]
  currentRisk: LiveDispatchRisk
  candidates: Mercenary[]
  alternate: null | { party: Mercenary[]; risk: LiveDispatchRisk }
}

export interface LiveDispatchPreviewInput {
  contract: ActiveQuest | null | undefined
  progress: LearningProgress | null | undefined
  roster: Mercenary[]
  day: number
  deployedIds: ReadonlySet<string>
  pendingIds: ReadonlySet<string>
  outgoingId: string
  incomingId: string
  readRisk: (party: Mercenary[]) => LiveDispatchRisk
}

/** Condition a not-yet-dispatched mercenary would have after the repeat-dispatch drain. */
export function projectedCondition(mercenary: Mercenary, day: number): number {
  return mercenary.condition - getRepeatDispatchDrain(mercenary, day)
}

/**
 * Read-only comparison for the still-unresolved first learning dispatch.
 * The in-flight party was already charged at launch, so retained members are never re-charged;
 * only the hypothetical incoming mercenary receives the repeat-dispatch drain once.
 */
export function buildLiveDispatchPreview(input: LiveDispatchPreviewInput): LiveDispatchPreview | null {
  const { contract, progress, roster, day, deployedIds, pendingIds, outgoingId, incomingId, readRisk } = input
  if (!contract || !progress || progress.result || progress.secondDispatch) return null
  if (!progress.firstQuestId || progress.firstQuestId !== contract.questId) return null
  const ids = progress.firstPartyIds
  if (!Array.isArray(ids) || ids.length === 0 || ids.some(id => !id) || new Set(ids).size !== ids.length) return null
  const assigned = contract.assignedMercIds
  if (!Array.isArray(assigned) || assigned.length !== ids.length || ids.some((id, index) => id !== assigned[index])) return null

  const currentParty: Mercenary[] = []
  for (const id of ids) {
    const matches = roster.filter(m => m.id === id)
    if (matches.length !== 1) return null
    currentParty.push(matches[0])
  }

  const assignedSet = new Set(ids)
  const seen = new Set<string>()
  const candidates = roster.filter(m => {
    if (seen.has(m.id)) return false
    seen.add(m.id)
    if (m.status !== '대기중' || deployedIds.has(m.id) || pendingIds.has(m.id) || assignedSet.has(m.id)) return false
    const condition = projectedCondition(m, day)
    return Number.isFinite(condition) && condition >= 10
  })

  const currentRisk = readRisk(currentParty)
  const slot = currentParty.findIndex(m => m.id === outgoingId)
  const incoming = candidates.find(m => m.id === incomingId)
  if (slot < 0 || !incoming) return { currentParty, currentRisk, candidates, alternate: null }

  const party = currentParty.map((m, index) => index === slot ? { ...incoming, condition: projectedCondition(incoming, day) } : m)
  return { currentParty, currentRisk, candidates, alternate: { party, risk: readRisk(party) } }
}
