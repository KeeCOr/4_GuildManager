import type { Mercenary, RoomId } from '../types'
import { ROOM_ZONES, AGENT_SIZE } from './sceneGeometry'

// x/y are the agent's feet in scene reference pixels (see sceneGeometry.ts).
// depth 'back' slots stand clear of the opaque foreground props; 'front' slots stand on the
// front floor edge and render above the foreground layer.
export type RoomAgentSlot = {
  x: number
  y: number
  depth: 'back' | 'front'
  action: string
  animation: 'gm-agent-report' | 'gm-agent-training' | 'gm-agent-dining'
  wander: 'gm-agent-wander-a' | 'gm-agent-wander-b' | 'gm-agent-wander-c'
}

export type RoomAgentMerc = Pick<Mercenary, 'id' | 'room' | 'status'>

export type RoomAgent<TMerc extends RoomAgentMerc = Mercenary> = {
  merc: TMerc
  slot: RoomAgentSlot
  delay: number
  zIndex: number
  facing: 1 | -1
}

const R = 'gm-agent-report' as const
const T = 'gm-agent-training' as const
const D = 'gm-agent-dining' as const

// Ordered by fill priority: the first occupants get the most readable spots.
export const ROOM_AGENT_SLOTS: Record<RoomId, RoomAgentSlot[]> = {
  '길드마스터룸': [
    { x: 1760, y: 612, depth: 'front', action: '전략 보고', animation: R, wander: 'gm-agent-wander-a' },
    { x: 1380, y: 588, depth: 'back', action: '서류 정리', animation: R, wander: 'gm-agent-wander-b' },
    { x: 2200, y: 588, depth: 'back', action: '작전 검토', animation: R, wander: 'gm-agent-wander-c' },
    { x: 1600, y: 612, depth: 'front', action: '대기 순찰', animation: R, wander: 'gm-agent-wander-a' },
    { x: 1920, y: 612, depth: 'front', action: '명령 대기', animation: R, wander: 'gm-agent-wander-b' },
    { x: 2310, y: 588, depth: 'back', action: '보고 대기', animation: R, wander: 'gm-agent-wander-c' },
  ],
  '훈련소': [
    { x: 1500, y: 1032, depth: 'front', action: '목검 훈련', animation: T, wander: 'gm-agent-wander-a' },
    { x: 1970, y: 1000, depth: 'back', action: '표적 연습', animation: T, wander: 'gm-agent-wander-b' },
    { x: 2150, y: 1032, depth: 'front', action: '무기 점검', animation: T, wander: 'gm-agent-wander-c' },
    { x: 1650, y: 1032, depth: 'front', action: '체력 단련', animation: T, wander: 'gm-agent-wander-b' },
    { x: 2345, y: 1032, depth: 'front', action: '자세 교정', animation: T, wander: 'gm-agent-wander-a' },
    { x: 1350, y: 1032, depth: 'front', action: '방패 연습', animation: T, wander: 'gm-agent-wander-c' },
    { x: 1800, y: 1032, depth: 'front', action: '창술 연습', animation: T, wander: 'gm-agent-wander-a' },
  ],
  '식당': [
    { x: 1740, y: 1468, depth: 'front', action: '테이블 서빙', animation: D, wander: 'gm-agent-wander-a' },
    { x: 1300, y: 1440, depth: 'back', action: '손님 안내', animation: D, wander: 'gm-agent-wander-b' },
    { x: 2000, y: 1468, depth: 'front', action: '카운터 응대', animation: D, wander: 'gm-agent-wander-c' },
    { x: 1480, y: 1468, depth: 'front', action: '식사 보조', animation: D, wander: 'gm-agent-wander-b' },
    { x: 2260, y: 1468, depth: 'front', action: '주방 왕복', animation: D, wander: 'gm-agent-wander-a' },
    { x: 1610, y: 1468, depth: 'front', action: '쟁반 운반', animation: D, wander: 'gm-agent-wander-c' },
    { x: 1870, y: 1468, depth: 'front', action: '잔 채우기', animation: D, wander: 'gm-agent-wander-a' },
    { x: 2130, y: 1468, depth: 'front', action: '주문 받기', animation: D, wander: 'gm-agent-wander-b' },
    { x: 1545, y: 1405, depth: 'front', action: '식사 중', animation: D, wander: 'gm-agent-wander-c' },
    { x: 1805, y: 1405, depth: 'front', action: '담소', animation: D, wander: 'gm-agent-wander-a' },
    { x: 2065, y: 1405, depth: 'front', action: '건배', animation: D, wander: 'gm-agent-wander-b' },
    { x: 2325, y: 1405, depth: 'front', action: '휴식', animation: D, wander: 'gm-agent-wander-c' },
  ],
}

// Occupants beyond the slot count reuse slots, shifted sideways but kept inside the room.
const OVERFLOW_SHIFT = 40

export const hashString = (value: string): number => {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0
  return Math.abs(hash)
}

export const getRoomAgentSlot = <TMerc extends RoomAgentMerc>(merc: TMerc, roomMates: TMerc[]): RoomAgentSlot => {
  const slots = ROOM_AGENT_SLOTS[merc.room]
  const index = Math.max(0, [...roomMates].sort((a, b) => a.id.localeCompare(b.id)).findIndex(m => m.id === merc.id))
  const base = slots[index % slots.length]
  const cycle = Math.floor(index / slots.length)
  if (cycle === 0) return base
  const zone = ROOM_ZONES[merc.room]
  const half = AGENT_SIZE.width / 2
  const x = Math.min(zone.x + zone.w - half, Math.max(zone.x + half, base.x + (cycle % 2 ? 1 : -1) * OVERFLOW_SHIFT * Math.ceil(cycle / 2)))
  return { ...base, x }
}

export const getRoomActionLabel = (slot: RoomAgentSlot): string => slot.action

export const deriveRoomAgents = <TMerc extends RoomAgentMerc>(
  mercs: TMerc[],
  pendingMercIds: ReadonlySet<string>
): RoomAgent<TMerc>[] => {
  const idleMercs = mercs.filter(merc => merc.status === '대기중' && !pendingMercIds.has(merc.id))
  return idleMercs.map((merc): RoomAgent<TMerc> => {
    const roomMates = idleMercs.filter(roomMerc => roomMerc.room === merc.room)
    const slot = getRoomAgentSlot(merc, roomMates)
    const hash = hashString(merc.id)
    return {
      merc,
      slot,
      delay: -((hash % 1600) / 1000),
      zIndex: Math.round(slot.y),
      facing: hash % 2 === 0 ? 1 : -1,
    }
  })
}
