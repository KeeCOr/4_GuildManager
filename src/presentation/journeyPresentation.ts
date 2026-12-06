import type { Mercenary } from '../types'

type RosterMember = Pick<Mercenary, 'id' | 'name' | 'race' | 'class' | 'traits' | 'status' | 'hp' | 'condition'>

export type ReturnTone = 'safe' | 'injury' | 'loss' | 'failure'

export interface JourneyParticipant {
  id: string
  name: string
  race: Mercenary['race']
  class: Mercenary['class']
  traits: Mercenary['traits']
  status: string
  hp: number
  condition: number
  canWalk: boolean
}

export interface ReturnPresentation {
  tone: ReturnTone
  participants: JourneyParticipant[]
}

export interface JourneyCue {
  id: number
  kind: 'depart' | 'return'
  tone: ReturnTone
  participants: JourneyParticipant[]
}

function snapshot(m: RosterMember): JourneyParticipant {
  const status = m.status as string
  return {
    id: m.id, name: m.name, race: m.race, class: m.class, traits: { ...m.traits },
    status, hp: m.hp, condition: m.condition,
    canWalk: status !== '영혼' && m.hp > 0,
  }
}

export function departureParticipants(mercs: ReadonlyArray<RosterMember>): JourneyParticipant[] {
  return mercs.map(snapshot)
}

/** Pure projection of an already-resolved contract; never fabricates a return. */
export function getReturnPresentation(
  beforeRoster: ReadonlyArray<RosterMember>,
  afterRoster: ReadonlyArray<RosterMember>,
  participantIds: ReadonlyArray<string>,
  success: boolean,
): ReturnPresentation | null {
  if (participantIds.length === 0 || new Set(participantIds).size !== participantIds.length) return null
  const participants: JourneyParticipant[] = []
  for (const id of participantIds) {
    const before = beforeRoster.find(m => m.id === id)
    const after = afterRoster.find(m => m.id === id)
    if (!before || !after) return null
    if ((before.status as string) !== '파견중' || (after.status as string) === '파견중') return null
    participants.push(snapshot(after))
  }
  const tone: ReturnTone = participants.some(p => p.status === '영혼') ? 'loss'
    : participants.some(p => p.status === '부상') ? 'injury'
    : !success ? 'failure' : 'safe'
  return { tone, participants }
}

// Ephemeral sidecar: keeps the actual return snapshot attached to its exact result page object.
const sidecar = new WeakMap<object, ReturnPresentation>()
export function rememberReturn(page: object, presentation: ReturnPresentation): void { sidecar.set(page, presentation) }
export function getReturnSnapshot(page: object): ReturnPresentation | undefined { return sidecar.get(page) }
