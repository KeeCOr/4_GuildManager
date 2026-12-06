import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { ActiveQuest, Mercenary } from '../types'
import type { LearningProgress } from '../utils/learningQuests'
import { buildLiveDispatchPreview, projectedCondition, type LiveDispatchRisk } from '../utils/liveDispatchPreview'

interface Props {
  contract: ActiveQuest
  progress: LearningProgress
  roster: Mercenary[]
  day: number
  deployedIds: ReadonlySet<string>
  pendingIds: ReadonlySet<string>
  readRisk: (party: Mercenary[]) => LiveDispatchRisk
}

const WRAP: CSSProperties = { overflowWrap: 'anywhere' }
const FIELD: CSSProperties = { background: 'rgba(4,10,22,0.95)', color: '#e2e8f0', border: '1px solid rgba(14,165,233,0.35)' }

const successText = (value: number) => Number.isFinite(value) ? `${Math.round(Math.min(100, Math.max(0, value)))}%` : '확인 불가'
const deathText = (value: number) => Number.isFinite(value) ? `${Math.round(Math.min(1, Math.max(0, value)) * 1000) / 10}%` : '확인 불가'

function Estimate({ label, caption, party, risk }: { label: string; caption: string; party: Mercenary[]; risk: LiveDispatchRisk }) {
  return (
    <section aria-label={label} className='rounded-md p-2' style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', ...WRAP }}>
      <p className='font-bold text-sky-200'>{label} <span className='font-normal' style={{ color: 'rgba(186,230,253,0.65)' }}>{caption}</span></p>
      <p style={WRAP}>{party.map(m => m.name).join(', ')}</p>
      <p>예상 성공률 <b>{successText(risk.success)}</b></p>
      <p style={WRAP}>개인 최고 사망 위험 <b>{deathText(risk.maxDeath)}</b>{Number.isFinite(risk.maxDeath) && Array.isArray(risk.highestRiskNames) && risk.highestRiskNames.length > 0 && <> <span style={WRAP}>최고 위험 용병: <b>{risk.highestRiskNames.join(', ')}</b></span></>} <span style={{ color: 'rgba(186,230,253,0.65)' }}>(한 명 기준 가장 높은 값)</span></p>
    </section>
  )
}

export function LiveDispatchPreview({ contract, progress, roster, day, deployedIds, pendingIds, readRisk }: Props) {
  const [open, setOpen] = useState(false)
  const [outgoingId, setOutgoingId] = useState('')
  const [incomingId, setIncomingId] = useState('')
  const toggleRef = useRef<HTMLButtonElement>(null)

  const outgoing = outgoingId || contract.assignedMercIds[0] || ''
  const preview = buildLiveDispatchPreview({ contract, progress, roster, day, deployedIds, pendingIds, outgoingId: outgoing, incomingId, readRisk })
  if (!preview) return null

  const panelId = 'live-dispatch-' + contract.questId
  const incoming = preview.candidates.some(m => m.id === incomingId) ? incomingId : ''
  const close = () => {
    setOpen(false)
    setOutgoingId('')
    setIncomingId('')
    toggleRef.current?.focus()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!open || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    event.nativeEvent.stopImmediatePropagation()
    close()
  }
  const alternate = preview.alternate
  const same = !!alternate
    && successText(alternate.risk.success) === successText(preview.currentRisk.success)
    && Number.isFinite(alternate.risk.success) && Number.isFinite(alternate.risk.maxDeath)
    && Number.isFinite(preview.currentRisk.success) && Number.isFinite(preview.currentRisk.maxDeath)
    && deathText(alternate.risk.maxDeath) === deathText(preview.currentRisk.maxDeath)

  return (
    <div className='w-full basis-full order-last mt-1' onKeyDown={onKeyDown}>
      <button ref={toggleRef} type='button' aria-expanded={open} aria-controls={panelId}
        onClick={() => open ? close() : setOpen(true)}
        className='min-h-[44px] px-3 rounded-lg text-xs font-bold text-left transition hover:brightness-125'
        style={{ color: '#bae6fd', background: 'rgba(14,165,233,0.12)', border: '1px solid rgba(14,165,233,0.35)', ...WRAP }}>
        {open ? '편성 비교 닫기' : '용병 한 명을 바꾸면? 편성 비교 (선택)'}
      </button>
      {open && (
        <div id={panelId} role='group' aria-label='출발한 첫 파견 편성 비교' className='mt-2 rounded-lg p-2.5 space-y-2 text-xs text-white'
          style={{ background: 'rgba(8,20,35,0.9)', border: '1px solid rgba(14,165,233,0.25)', ...WRAP }}>
          <p className='font-bold text-sky-200'>실제 편성과 완료 시각은 그대로입니다. 아래 가상 교체는 비교용 추정일 뿐입니다.</p>
          <Estimate label='현재 편성' caption='(출발한 그대로)' party={preview.currentParty} risk={preview.currentRisk} />
          <div className='space-y-1'>
            <label htmlFor={panelId + '-out'} className='block font-bold'>바꿔 볼 파견 용병</label>
            <select id={panelId + '-out'} value={outgoing} onChange={event => setOutgoingId(event.target.value)}
              className='w-full min-h-[44px] rounded-md px-2' style={FIELD}>
              {preview.currentParty.map(m => <option key={m.id} value={m.id}>{`${m.name} (컨디션 ${m.condition}%)`}</option>)}
            </select>
          </div>
          {preview.candidates.length === 0 ? (
            <p role='status'>바꿔 넣을 수 있는 대기 용병이 없습니다.</p>
          ) : (
            <div className='space-y-1'>
              <label htmlFor={panelId + '-in'} className='block font-bold'>대신 넣어 볼 대기 용병</label>
              <select id={panelId + '-in'} value={incoming} onChange={event => setIncomingId(event.target.value)}
                className='w-full min-h-[44px] rounded-md px-2' style={FIELD}>
                <option value=''>선택 안 함</option>
                {preview.candidates.map(m => <option key={m.id} value={m.id}>{`${m.name} (컨디션 ${m.condition}% → 투입 시 ${Math.max(0, projectedCondition(m, day))}%)`}</option>)}
              </select>
            </div>
          )}
          <div role='status'>
            {alternate ? (
              <div className='space-y-1'>
                <Estimate label='가상 교체' caption='(비교용, 실제 편성 아님)' party={alternate.party} risk={alternate.risk} />
                {same && <p style={WRAP}>표시된 두 백분율(성공률·개인 최고 사망 위험)만 현재 편성과 같으며, 가장 위험한 용병은 다를 수 있습니다.</p>}
              </div>
            ) : preview.candidates.length > 0 ? <p>후보를 고르면 가상 교체 추정이 표시됩니다.</p> : null}
          </div>
          <button type='button' onClick={close} className='min-h-[44px] px-3 rounded-md font-bold'
            style={{ color: '#e2e8f0', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.18)' }}>
            현재 편성 유지 (닫기)
          </button>
        </div>
      )}
    </div>
  )
}
