import type { Mercenary } from '../types'
import { applySpecialBonusStats } from './specialBonus'
import type { SpecialBonusOffer } from './specialBonus'

export const DISPATCH_MIN_CONDITION = 10
export const INJURY_RECOVERY_THRESHOLD = 60
export const REVIVE_RESULT = { status: '부상' as const, hp: 10, condition: 10, favorabilityLoss: 20 }
export const condRecovery = (level: number) => [0, 8, 15, 25, 40][level] ?? 0

export function previewInjuryRecovery(condition: number, infirmaryLevel: number) {
  const perDay = Math.max(1, condRecovery(infirmaryLevel) - 2)
  return { threshold: INJURY_RECOVERY_THRESHOLD, perDay, daysNeeded: Math.max(1, Math.ceil((INJURY_RECOVERY_THRESHOLD - condition) / perDay)) }
}

export function previewRevive(merc: Pick<Mercenary, 'favorability'>, infirmaryLevel: number) {
  return { ...REVIVE_RESULT, favorabilityAfter: Math.max(0, merc.favorability - REVIVE_RESULT.favorabilityLoss), recovery: previewInjuryRecovery(REVIVE_RESULT.condition, infirmaryLevel) }
}

export function previewSpecialBonus(offer: SpecialBonusOffer, mercs: Mercenary[]) {
  return mercs.filter(m => offer.participantIds.includes(m.id) && m.status !== '영혼').map(m => {
    const paidAfter = applySpecialBonusStats(m, offer, true).condition
    const withheldAfter = applySpecialBonusStats(m, offer, false).condition
    const injured = m.status === '부상'
    return { id: m.id, name: m.name, before: m.condition, paidAfter, withheldAfter, injured,
      paidBlocked: m.status !== '대기중' || paidAfter < DISPATCH_MIN_CONDITION,
      withheldBlocked: m.status !== '대기중' || withheldAfter < DISPATCH_MIN_CONDITION }
  })
}
