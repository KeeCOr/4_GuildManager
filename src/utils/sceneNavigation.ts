import { AGENT_SIZE, FOREGROUND_RECTS, ROOM_ZONES, SCENE_REF } from './sceneGeometry'
import type { SceneFit } from './sceneGeometry'
import { hashString } from './roomAgents'
import type { RoomAgentSlot } from './roomAgents'
import type { RoomId } from '../types'

export type ScenePan = { x: number; y: number }
export function clampScenePan(pan: ScenePan, fit: SceneFit, view: { width: number; height: number }, camera: { scale: number; origin: string }): ScenePan {
  if (!(view.width > 0 && view.height > 0)) return { x: 0, y: 0 }
  const parts = camera.origin.split(' ')
  const axis = (value: number, offset: number, imageSize: number, viewport: number, part: string) => {
    const percentage = parseFloat(part)
    const origin = (Number.isFinite(percentage) ? percentage / 100 : 0.5) * viewport
    const size = imageSize * fit.scale * camera.scale
    const start = origin + (offset - origin) * camera.scale
    if (size <= viewport) return (viewport - size) / 2 - start
    return Math.max(viewport - start - size, Math.min(-start, Number.isFinite(value) ? value : 0))
  }
  return { x: axis(pan.x, fit.x, SCENE_REF.width, view.width, parts[0]), y: axis(pan.y, fit.y, SCENE_REF.height, view.height, parts[1]) }
}

export function roomRoamRange(room: RoomId, slot: RoomAgentSlot, neighbors: RoomAgentSlot[]) {
  const zone = ROOM_ZONES[room], half = AGENT_SIZE.width / 2
  let min = Math.max(zone.x + half, slot.x - 70), max = Math.min(zone.x + zone.w - half, slot.x + 70)
  if (slot.depth === 'back') for (const obstacle of FOREGROUND_RECTS) {
    if (slot.y <= obstacle.y || slot.y - AGENT_SIZE.height >= obstacle.y + obstacle.h) continue
    if (obstacle.x + obstacle.w <= slot.x - half) min = Math.max(min, obstacle.x + obstacle.w + half)
    else if (obstacle.x >= slot.x + half) max = Math.min(max, obstacle.x - half)
    else return { min: slot.x, max: slot.x }
  }
  for (const other of neighbors) {
    if (other === slot || other.depth !== slot.depth || Math.abs(other.y - slot.y) >= AGENT_SIZE.height) continue
    const gap = other.x - slot.x
    const limit = Math.max(0, (Math.abs(gap) - AGENT_SIZE.width) / 2)
    if (gap < 0) min = Math.max(min, slot.x - limit)
    else if (gap > 0) max = Math.min(max, slot.x + limit)
    else return { min: slot.x, max: slot.x }
  }
  return { min: Math.min(slot.x, min), max: Math.max(slot.x, max) }
}

export function roomRoamPosition(id: string, anchor: number, range: { min: number; max: number }, timeMs: number) {
  const hash = hashString(id), cycle = 20000 + hash % 8000
  const p = ((Math.max(0, timeMs) + (hash * 1349) % cycle) % cycle) / cycle
  if (p < 0.18) return anchor
  if (p < 0.38) return anchor + (range.max - anchor) * (p - 0.18) / 0.2
  if (p < 0.48) return range.max
  if (p < 0.76) return range.max + (range.min - range.max) * (p - 0.48) / 0.28
  if (p < 0.86) return range.min
  return range.min + (anchor - range.min) * (p - 0.86) / 0.14
}
