import type { Mercenary } from '../types'
import { getSprite } from '../assets/Character/sprites'
import slotFrame from '../assets/UI/chrome/slot-frame.png'

const GRADE_COLOR: Record<string, string> = {
  S: '#e879f9', A: '#fbbf24', B: '#34d399', C: '#38bdf8', D: '#94a3b8',
}
const CLASS_BADGE: Record<string, string> = {
  전사: '⚔', 궁수: '🏹', 도적: '🗡', 마법사: '🪄', 성직자: '🕊',
}
const ELEM_BG: Record<string, string> = {
  불: '#3a1206', 얼음: '#0a2234', 번개: '#2a2008', 자연: '#0a2210', 암흑: '#160a22', 빛: '#262012',
}

// Portrait sits inside the slot-frame PNG's dark interior; the frame border occupies the outer ~16%.
const PORTRAIT_INSET = '13%'

export function MercAvatar({ m, size = 56 }: { m: Mercenary; size?: number }) {
  const isGhost = m.status === '영혼'
  const sprite = getSprite(m.race, m.traits.gender, m.class)
  const label = `${m.grade}등급 ${m.class}${isGhost ? ' (영혼)' : ''}`
  const badgeFont = Math.max(8, Math.round(size * 0.2))
  const showClassBadge = size >= 44

  return (
    <span
      title={label}
      style={{
        position: 'relative', display: 'block', flexShrink: 0, width: size, height: size,
        opacity: isGhost ? 0.55 : 1, filter: isGhost ? 'grayscale(0.6) hue-rotate(180deg)' : undefined,
      }}
    >
      <span style={{ position: 'absolute', inset: PORTRAIT_INSET, background: ELEM_BG[m.element] ?? '#16131c', borderRadius: 2 }} />
      {sprite ? (
        <img src={sprite} alt={label} draggable={false}
          style={{ position: 'absolute', inset: PORTRAIT_INSET, width: `calc(100% - 2 * ${PORTRAIT_INSET})`, height: `calc(100% - 2 * ${PORTRAIT_INSET})`, objectFit: 'contain', objectPosition: 'center bottom' }} />
      ) : (
        <span role="img" aria-label={label}
          style={{ position: 'absolute', inset: PORTRAIT_INSET, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#ead7b0', fontSize: Math.max(8, Math.round(size * 0.16)), lineHeight: 1.1 }}>
          <span aria-hidden="true">{CLASS_BADGE[m.class]}</span>
          <span>{m.class}</span>
        </span>
      )}
      {isGhost && <span style={{ position: 'absolute', inset: PORTRAIT_INSET, background: 'rgba(140,100,255,0.15)' }} />}
      <img src={slotFrame} alt="" aria-hidden="true" draggable={false}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <span aria-hidden="true"
        style={{ position: 'absolute', left: '4%', bottom: '4%', fontSize: badgeFont, lineHeight: 1, fontWeight: 800, color: GRADE_COLOR[m.grade] ?? GRADE_COLOR.D, textShadow: '0 0 2px #000, 0 0 2px #000' }}>
        {m.grade}
      </span>
      {showClassBadge && sprite && (
        <span aria-hidden="true"
          style={{ position: 'absolute', right: '4%', bottom: '4%', fontSize: badgeFont, lineHeight: 1, textShadow: '0 0 2px #000' }}>
          {CLASS_BADGE[m.class]}
        </span>
      )}
    </span>
  )
}
