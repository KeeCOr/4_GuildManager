import { useEffect, useRef, useState } from 'react'
import { getSprite } from '../assets/Character/sprites'
import type { JourneyCue, ReturnPresentation } from './journeyPresentation'
import './journeyCue.css'

// Guild entrance in scene-world coordinates (exterior zone x0..1180).
const ENTRANCE = { x: 1090, y: 1290 }
const CUE_MS = 1800
const STAMP_MS = 450
const played = new WeakSet<object>()

export function GuildJourneyCue({ cue, onDone }: { cue: JourneyCue | null; onDone: (id: number) => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!cue) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const timer = window.setTimeout(() => done.current(cue.id), CUE_MS)
    const hide = () => { window.clearTimeout(timer); done.current(cue.id) }
    const stop = () => { if (document.hidden || reduced?.matches) hide() }
    stop()
    document.addEventListener('visibilitychange', stop)
    window.addEventListener('blur', hide)
    reduced?.addEventListener('change', stop)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', stop)
      window.removeEventListener('blur', hide)
      reduced?.removeEventListener('change', stop)
    }
  }, [cue])
  if (!cue) return null
  const walkers = cue.participants.filter(p => p.canWalk).slice(0, 4)
  const fallen = cue.participants.filter(p => p.status === '영혼')
  return (
    <div key={cue.id} className="gm-journey-cue" data-kind={cue.kind} data-tone={cue.tone} aria-hidden="true">
      {walkers.map((p, i) => {
        const src = getSprite(p.race, p.traits.gender, p.class)
        return src ? <span key={p.id} className="gm-journey-walker"
          style={{ left: ENTRANCE.x - i * 52, top: ENTRANCE.y + i * 16, animationDelay: `${i * 90}ms` }}>
          <img className="gm-journey-sprite" src={src} alt="" draggable={false} />
        </span> : null
      })}
      {fallen.length > 0 && <span className="gm-journey-memorial" style={{ left: ENTRANCE.x - 300, top: ENTRANCE.y - 70 }}>{fallen.map(p => p.name).join(', ')} 전사</span>}
    </div>
  )
}

export function ReturnReportStamp({ success, quiet, snapshot }: { success: boolean; quiet: boolean; snapshot?: ReturnPresentation }) {
  const hushed = quiet || (!!snapshot && snapshot.tone !== 'safe')
  const [fresh, setFresh] = useState(() => {
    if (!snapshot || !success || hushed || played.has(snapshot)) return false
    return !document.hidden && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  })
  useEffect(() => {
    if (snapshot) played.add(snapshot)
    if (!fresh) return undefined
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const off = () => setFresh(false)
    const timer = window.setTimeout(off, STAMP_MS)
    const check = () => { if (document.hidden || reduced?.matches) off() }
    check()
    document.addEventListener('visibilitychange', check)
    window.addEventListener('blur', off)
    reduced?.addEventListener('change', off)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('blur', off)
      reduced?.removeEventListener('change', off)
    }
  }, [snapshot, fresh])
  const label = hushed ? '귀환 보고' : success ? '완료' : '미완'
  return (
    <>
      <span className={`gm-return-stamp ${fresh ? 'gm-return-fresh' : ''}`} data-quiet={hushed} data-success={success} aria-hidden="true">{label}</span>
      {snapshot && (
        <div className="gm-return-facts" style={{ order: 9 }}>
          {snapshot.participants.map(p => (
            <span key={p.id} data-fallen={p.status === '영혼'}>
              {p.status !== '영혼' ? `${p.name} · HP ${p.hp} · 컨디션 ${p.condition} · ${p.status}` : `${p.name} · 전사`}
            </span>
          ))}
        </div>
      )}
    </>
  )
}
