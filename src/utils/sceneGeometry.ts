import type { RoomId } from '../types'

// One reference canvas shared by BG_Base, the foreground prop mask, room hit/drop zones and scene agents.
// Every scene layer is positioned in these pixels and scaled by a single transform (fitSceneToViewport).
export const SCENE_REF = { width: 2752, height: 1536 } as const

export type SceneRect = { x: number; y: number; w: number; h: number }

// Room interiors measured on BG_Base.jpg (2752x1536).
export const ROOM_ZONES: Record<RoomId, SceneRect> = {
  '길드마스터룸': { x: 1226, y: 212, w: 1174, h: 410 },
  '훈련소': { x: 1226, y: 660, w: 1174, h: 380 },
  '식당': { x: 1226, y: 1078, w: 1174, h: 400 },
}
export const EXTERIOR_ZONE: SceneRect = { x: 0, y: 300, w: 1180, h: 1236 }

// Region the default camera must always show: all three floors. Sky, roof and terrain may be cropped.
export const SCENE_REQUIRED: SceneRect = { x: 1180, y: 170, w: 1540, h: 1330 }

// Opaque bounding boxes of scene-front-props.png (alpha > 128), measured from the asset.
export const FOREGROUND_RECTS: SceneRect[] = [
  { x: 1500, y: 500, w: 560, h: 212 },   // master map table
  { x: 1292, y: 796, w: 588, h: 260 },   // training dummies + weapon rack
  { x: 2060, y: 860, w: 232, h: 220 },   // archery target + chest
  { x: 1420, y: 1112, w: 1056, h: 400 }, // dining tables, hearth, bar
  { x: 716, y: 1192, w: 392, h: 320 },   // exterior drawbridge
]

// Agent sprite box in reference pixels (about 40% of a floor's height, Fallout Shelter/Tiny Tower-like readability).
export const AGENT_SIZE = { width: 110, height: 160 } as const

export type SceneFit = { scale: number; x: number; y: number }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// Cover the viewport when that keeps every floor visible; otherwise shrink just enough to show all floors.
// Offsets keep the floors centered, then clamp so no empty band appears while the image is larger than the viewport.
export const fitSceneToViewport = (viewWidth: number, viewHeight: number): SceneFit => {
  if (!(viewWidth > 0) || !(viewHeight > 0)) return { scale: 1, x: 0, y: 0 }
  const { width: W, height: H } = SCENE_REF
  const R = SCENE_REQUIRED
  const scale = Math.min(Math.max(viewWidth / W, viewHeight / H), viewWidth / R.w, viewHeight / R.h)
  const place = (view: number, size: number, start: number, span: number) => {
    const scaled = size * scale
    if (scaled <= view) return (view - scaled) / 2
    return clamp(view / 2 - (start + span / 2) * scale, view - scaled, 0)
  }
  return { scale, x: place(viewWidth, W, R.x, R.w), y: place(viewHeight, H, R.y, R.h) }
}

export const worldToViewport = (fit: SceneFit, x: number, y: number) => ({ x: fit.x + x * fit.scale, y: fit.y + y * fit.scale })

// Camera transform-origin (viewport %) that keeps a world rect's center fixed while zooming.
export const focusOriginFor = (fit: SceneFit, rect: SceneRect, viewWidth: number, viewHeight: number): string => {
  const p = worldToViewport(fit, rect.x + rect.w / 2, rect.y + rect.h / 2)
  const pct = (v: number, size: number) => clamp((v / size) * 100, 0, 100).toFixed(1)
  return `${pct(p.x, viewWidth)}% ${pct(p.y, viewHeight)}%`
}

export const roomAtWorldPoint = (x: number, y: number): RoomId | null => {
  for (const [room, r] of Object.entries(ROOM_ZONES) as [RoomId, SceneRect][]) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return room
  }
  return null
}

export const agentBox = (x: number, y: number): SceneRect => ({ x: x - AGENT_SIZE.width / 2, y: y - AGENT_SIZE.height, w: AGENT_SIZE.width, h: AGENT_SIZE.height })

export const overlapArea = (a: SceneRect, b: SceneRect): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
