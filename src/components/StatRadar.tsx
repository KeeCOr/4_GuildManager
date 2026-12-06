import { useEffect, useState } from 'react'
import type { Mercenary } from '../types'
import slotFrame from '../assets/UI/chrome/slot-frame.png'
import { RADAR_AXES, paintRadarPng } from '../utils/radarGeometry'

export function StatRadar({ mercenary }: { mercenary: Mercenary }) {
  const [atk, trap, surv, coop] = RADAR_AXES.map((key) => mercenary.stats[key])
  const [src, setSrc] = useState<string | null>(null)

  // Repaint only when one of the four values changes; ignore loads that finish after unmount/change.
  useEffect(() => {
    let alive = true
    const stats = { 공격력: atk, 함정해제: trap, 생존율: surv, 협조성: coop }
    const frame = new Image()
    const paint = (img: HTMLImageElement | null) => { if (alive) setSrc(paintRadarPng(stats, img)) }
    frame.onload = () => paint(frame)
    frame.onerror = () => paint(null)
    frame.src = slotFrame
    return () => { alive = false }
  }, [atk, trap, surv, coop])

  const alt = `능력치 레이더: ${RADAR_AXES.map((key) => `${key} ${mercenary.stats[key]}`).join(', ')}`

  return (
    <div className="flex flex-col items-center gap-2 text-slate-100">
      {src ? (
        <img src={src} alt={alt} title={alt} className="h-40 w-40" draggable={false} />
      ) : (
        <div role="img" aria-label={alt} className="gm-slot-frame h-40 w-40 rounded-lg" />
      )}
      <div className="grid w-full grid-cols-2 gap-1 text-xs text-slate-300">
        {RADAR_AXES.map((key) => (
          <div key={key} className="flex justify-between rounded-lg bg-slate-900/90 px-2 py-1">
            <span>{key}</span>
            <span>{mercenary.stats[key]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
