import type { Mercenary } from '../types'

export const REPEAT_DISPATCH_DRAIN = 8

export function getRepeatDispatchDrain(mercenary: Pick<Mercenary, 'lastContractDay'>, day: number): number {
  return mercenary.lastContractDay === day ? REPEAT_DISPATCH_DRAIN : 0
}
