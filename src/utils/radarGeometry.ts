// Four-axis radar: attack top, trap right, survival bottom, cooperation left.
export const RADAR_AXES = ['공격력', '함정해제', '생존율', '협조성'] as const
export type RadarStats = Record<(typeof RADAR_AXES)[number], number>

const SIZE = 320
const CENTER = SIZE / 2
const RADIUS = 72 // keeps labels inside the frame's dark interior (~16%..84%)

// Graphic scale only: values are clamped to 0..100, the raw value is passed through untouched.
export function radarPoints(stats: RadarStats, cx: number, cy: number, radius: number) {
  return RADAR_AXES.map((key, i) => {
    const angle = (Math.PI * 2 * i) / RADAR_AXES.length - Math.PI / 2
    const r = radius * Math.max(0, Math.min(1, stats[key] / 100))
    return { key, value: stats[key], angle, x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) }
  })
}

// Paints the radar onto a canvas and returns a PNG data URL; null when canvas is unavailable.
export function paintRadarPng(stats: RadarStats, frame: CanvasImageSource | null, doc: Document | undefined = globalThis.document): string | null {
  try {
    const ctx = doc?.createElement('canvas').getContext('2d')
    if (!ctx) return null
    ctx.canvas.width = ctx.canvas.height = SIZE

    const inset = SIZE * 0.14
    const bg = ctx.createLinearGradient(0, inset, 0, SIZE - inset)
    bg.addColorStop(0, '#3a2a1a')
    bg.addColorStop(1, '#1e150d')
    ctx.fillStyle = bg
    ctx.fillRect(inset, inset, SIZE - inset * 2, SIZE - inset * 2)

    const guide = (scale: number) => radarPoints({ 공격력: scale, 함정해제: scale, 생존율: scale, 협조성: scale }, CENTER, CENTER, RADIUS)
    const path = (pts: { x: number; y: number }[]) => {
      ctx.beginPath()
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.closePath()
    }

    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(201,162,92,0.28)'
    for (const s of [25, 50, 75, 100]) { path(guide(s)); ctx.stroke() }
    for (const p of guide(100)) { ctx.beginPath(); ctx.moveTo(CENTER, CENTER); ctx.lineTo(p.x, p.y); ctx.stroke() }

    const pts = radarPoints(stats, CENTER, CENTER, RADIUS)
    path(pts)
    ctx.fillStyle = 'rgba(214,170,90,0.38)'
    ctx.fill()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#e3bd6c'
    ctx.stroke()
    ctx.fillStyle = '#f3dca4'
    for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill() }

    // Top/bottom labels run horizontally; left/right labels stack vertically so they fit the narrow side margin.
    ctx.font = 'bold 13px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ead7b0'
    for (const p of guide(100)) {
      const x = CENTER + (RADIUS + 14) * Math.cos(p.angle)
      const y = CENTER + (RADIUS + 12) * Math.sin(p.angle)
      if (Math.abs(Math.cos(p.angle)) < 0.5) { ctx.fillText(p.key, x, y); continue }
      const chars = [...p.key]
      chars.forEach((c, i) => ctx.fillText(c, x, y + (i - (chars.length - 1) / 2) * 14))
    }

    if (frame) ctx.drawImage(frame, 0, 0, SIZE, SIZE)
    return ctx.canvas.toDataURL('image/png')
  } catch {
    return null
  }
}
