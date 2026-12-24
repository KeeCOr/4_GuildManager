import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { getSprite } from '../assets/Character/sprites'
import { getHirePortraitViewBox } from '../utils/hirePortrait'
import { revealedEventCount, simulateTownBattle, SUPPLY_NAMES, TOWN_CONTRACT_NAME, type BattleEvent, type BattleUnitSnapshot, type TownDispatch } from '../utils/townBattle'

// Viewer controls presentation only: speed/pause/skip never change the dispatch, its timer or its settlement.
const STEP_MS = 900
const KEY_TYPES = new Set(['guard', 'heal', 'supply', 'down', 'end'])

interface Props {
  dispatch: TownDispatch
  now: number
  settled: boolean
  onClose: () => void
}

const unitName = (units: BattleUnitSnapshot[], id: string | null) => units.find(u => u.id === id)?.name ?? id ?? ''

export function describeBattleEvent(e: BattleEvent, units: BattleUnitSnapshot[]): string {
  const a = unitName(units, e.actor), t = unitName(units, e.target)
  switch (e.type) {
    case 'attack': return e.reason.startsWith('guarded:')
      ? `${a}의 공격을 ${t}이(가) 막아섬 — 피해 ${e.amount} (보호 50% 경감)`
      : `${a} → ${t} 공격, 피해 ${e.amount}`
    case 'guard': return `${a}이(가) ${t}을(를) 보호 자세로 엄호`
    case 'heal': return `${a}이(가) ${t} 치유 +${e.amount}`
    case 'supply': return e.actor === 'guard'
      ? `보급 방호 장구 착용 — 순찰대 전원 방어 +${e.amount}`
      : `보급 응급 약낭 사용 — ${t} HP +${e.amount}`
    case 'down': return e.reason === 'routed' ? `${a} 퇴각 (격퇴)` : `${a} 전투불능 — 후송 대기`
    case 'end': return e.actor === 'win' ? '도적단 격퇴 — 순찰 성공' : e.reason === 'round_limit' ? '제한 라운드 종료 — 순찰 실패' : '순찰대 전원 전투불능 — 순찰 실패'
  }
}

export function BattleViewer({ dispatch, now, settled, onClose }: Props) {
  const result = useMemo(() => simulateTownBattle(dispatch), [dispatch])
  const total = result.events.length
  const complete = settled || now >= dispatch.completesAt
  const revealed = complete ? total : revealedEventCount(total, dispatch, now)
  const [cursor, setCursor] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || cursor >= revealed) return
    const t = setTimeout(() => setCursor(c => Math.min(revealed, c + 1)), STEP_MS / speed)
    return () => clearTimeout(t)
  }, [cursor, revealed, paused, speed])

  const shown = result.events.slice(0, cursor)
  const hp = useMemo(() => {
    const map: Record<string, number> = Object.fromEntries(dispatch.units.map(u => [u.id, u.hp]))
    for (const e of shown) if (e.target && e.hpAfter !== null && (e.type === 'attack' || e.type === 'heal' || e.type === 'supply')) map[e.target] = e.hpAfter
    return map
  }, [dispatch.units, shown])
  const current = shown[shown.length - 1]
  const recent = shown.filter(e => e.type !== 'end' || complete).slice(-3).reverse()
  const atLiveEdge = !complete && cursor >= revealed
  const nextKey = () => {
    const idx = result.events.findIndex((e, i) => i >= cursor && KEY_TYPES.has(e.type))
    setCursor(idx < 0 ? revealed : Math.min(revealed, idx + 1))
  }

  const renderUnit = (u: BattleUnitSnapshot) => {
    const cur = hp[u.id] ?? u.hp
    const down = cur <= 0
    const acting = current?.actor === u.id && current.type !== 'end' && current.type !== 'supply'
    const armored = current?.type === 'supply' && current.actor === 'guard' && u.side === 'party'
    const hit = current?.target === u.id && current.type === 'attack'
    const healed = current?.target === u.id && (current.type === 'heal' || current.type === 'supply')
    const guarded = current?.type === 'guard' && current.target === u.id
    const sprite = getSprite(u.race, u.gender, u.class)
    const enemy = u.side === 'enemy'
    const lunge = acting ? (enemy ? 'translateX(-14px)' : 'translateX(14px)') : 'none'
    return (
      <div key={u.id} data-unit={u.id} className="gm-battle-unit flex flex-col items-center" style={{ width: 92, opacity: down ? 0.4 : 1, transform: lunge, transition: 'transform 160ms ease-out, opacity 300ms' }}>
        <div style={{ position: 'relative', width: 76, height: 88 }}>
          {sprite && <img src={sprite} alt={`${u.name} (${u.class})`} draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'center bottom', objectViewBox: getHirePortraitViewBox(u.race, u.gender, u.class),
              transform: enemy ? 'scaleX(-1)' : undefined,
              filter: `${enemy ? 'sepia(0.6) saturate(2.2) hue-rotate(-35deg) brightness(0.8)' : ''} ${down ? 'grayscale(1)' : ''} ${hit ? 'brightness(1.8)' : ''} ${healed ? 'drop-shadow(0 0 8px rgba(134,239,172,0.9))' : ''}`.trim() || undefined } as CSSProperties} />}
          {armored && <span className="absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 2px rgba(147,197,253,0.8), 0 0 14px rgba(147,197,253,0.45)' }} />}
          {guarded && <span className="absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 2px rgba(250,204,21,0.8), 0 0 14px rgba(250,204,21,0.5)' }} />}
        </div>
        <div className="text-[11px] font-bold mt-0.5 max-w-full text-center" style={{ color: enemy ? '#fca5a5' : '#f5deb3', overflowWrap: 'anywhere' }}>{u.name}</div>
        <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(201,162,39,0.35)' }}
          role="meter" aria-label={`${u.name} HP`} aria-valuemin={0} aria-valuemax={u.maxHp} aria-valuenow={cur}>
          <div style={{ width: '100%', height: '100%', transformOrigin: 'left', transform: `scaleX(${cur / u.maxHp})`, background: enemy ? '#b91c1c' : cur / u.maxHp < 0.5 ? '#d97706' : '#15803d', transition: 'transform 250ms ease-out' }} />
        </div>
        <div className="text-[10px]" style={{ color: 'rgba(230,215,180,0.75)' }}>{cur}/{u.maxHp}{down ? ' · 전투불능' : ''}</div>
      </div>
    )
  }

  const btn = 'gm-button-muted rounded-md px-2.5 py-1 text-xs font-semibold'
  return (
    <div className="gm-dialog-backdrop fixed inset-0 z-[60] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.78)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="gm-modal-frame gm-battle-viewer rounded-2xl overflow-hidden w-[min(760px,96vw)] max-h-[94vh] overflow-y-auto"
        style={{ background: '#120d08', border: '1px solid rgba(201,162,39,0.45)', boxShadow: '0 0 40px rgba(201,162,39,0.12)' }}>
        <div className="gm-panel-header px-5 py-3 flex items-center justify-between" style={{ background: 'linear-gradient(135deg, rgba(92,60,20,0.55), rgba(30,20,10,0.9))' }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: '#f5deb3' }}>{TOWN_CONTRACT_NAME} — 자동 전투 관전</h2>
            <p className="text-xs" style={{ color: 'rgba(230,215,180,0.7)' }}>
              {complete ? `전투 기록 ${total}건 · ${result.rounds}라운드` : `진행 중 — 현재 시각까지 공개된 ${revealed}/${total}건만 재생 (결과 비공개)`}
            </p>
            {dispatch.supply && <p className="text-xs" style={{ color: '#fde68a' }} data-testid="viewer-supply">휴대 보급: {SUPPLY_NAMES[dispatch.supply.kind]} {dispatch.supply.level}단계</p>}
          </div>
          <button onClick={onClose} className="gm-button-chrome rounded-md px-3 py-1 text-sm font-bold">마을로</button>
        </div>
        <div className="relative px-4 py-5 flex justify-between items-end gap-3" style={{ minHeight: 170, background: 'linear-gradient(180deg, #2a1f12 0%, #3b2b17 55%, #4a3519 100%)' }}>
          <div className="flex flex-wrap justify-center gap-2 flex-1 min-w-0">{dispatch.units.filter(u => u.side === 'party').map(renderUnit)}</div>
          <div className="text-xs font-bold self-center" style={{ color: 'rgba(245,222,179,0.6)' }}>R{current?.round ?? 0}</div>
          <div className="flex flex-wrap justify-center gap-2 flex-1 min-w-0">{dispatch.units.filter(u => u.side === 'enemy').map(renderUnit)}</div>
        </div>
        <div className="px-4 py-2 flex flex-wrap gap-1.5 items-center" style={{ borderTop: '1px solid rgba(201,162,39,0.25)' }}>
          {[1, 2, 4].map(s => (
            <button key={s} className={btn} aria-pressed={speed === s} onClick={() => setSpeed(s)}
              style={{ color: speed === s ? '#fde68a' : undefined, borderColor: speed === s ? 'rgba(250,204,21,0.6)' : undefined }}>{s}×</button>
          ))}
          <button className={btn} onClick={() => setPaused(p => !p)}>{paused ? '재생' : '일시정지'}</button>
          <button className={btn} onClick={nextKey} disabled={cursor >= revealed}>다음 중요 사건</button>
          {complete && <button className={btn} onClick={() => setCursor(total)}>결과 바로 보기</button>}
          {complete && <button className={btn} onClick={() => { setCursor(0); setPaused(false) }}>처음부터 다시 보기</button>}
          {atLiveEdge && <span className="text-xs" style={{ color: '#fcd34d' }}>현재 원정 시점까지 따라잡았습니다 — 이후 전투는 시간이 지나야 공개됩니다.</span>}
        </div>
        <ol className="px-5 pb-4 space-y-1 text-sm" aria-live="polite" style={{ color: '#e8d9b8' }}>
          {recent.length === 0 && <li className="opacity-60">순찰대가 보급로로 이동 중…</li>}
          {recent.map(e => <li key={e.seq} style={{ opacity: e === current ? 1 : 0.7 }}>R{e.round} · {describeBattleEvent(e, dispatch.units)}</li>)}
        </ol>
      </div>
    </div>
  )
}
