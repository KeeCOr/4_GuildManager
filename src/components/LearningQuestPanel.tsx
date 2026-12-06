import { useState } from 'react'
import type { ReactNode } from 'react'
import { getReceptionSpeech, RECEPTION_NPC } from '../utils/npcLearningGuide'
import type { ReceptionCue, ReceptionMood } from '../utils/npcLearningGuide'
import NPC_PORTRAIT from '../assets/UI/tutorial/receptionist-fullbody-local-v3.png'
import type { LearningProgress } from '../utils/learningQuests'
import { getLearningQuest, learningCompletedCount, LEARNING_QUEST_TITLES } from '../utils/learningQuests'

const MOOD_LABEL: Record<ReceptionMood, string> = { guide: '안내', waiting: '귀환 대기', success: '성공 보고', failure: '실패 보고', done: '수습 완료' }

/** One consistent receptionist: existing raster portrait + speech bubble. Purely presentational. */
export function ReceptionSpeech({ line, mood, next, compact = false, children }: { line: string; mood: ReceptionMood; next?: string; compact?: boolean; children?: ReactNode }) {
  return <div className={`gm-npc-speech${compact ? ' gm-npc-compact' : ''}`} data-mood={mood}>
    <span className="gm-npc-portrait">
      {NPC_PORTRAIT ? <img src={NPC_PORTRAIT} alt={`${RECEPTION_NPC.speaker} 초상`} draggable={false} /> : <span aria-hidden="true">접수</span>}
    </span>
    <div className="gm-npc-bubble">
      <p className="gm-npc-name">{RECEPTION_NPC.speaker} · <span>{MOOD_LABEL[mood]}</span></p>
      <p>{line}</p>
      {next && <p className="gm-npc-next"><strong>다음 행동</strong> {next}</p>}
      {children}
    </div>
  </div>
}

/** Inline coaching inside an open surface; normal layout flow, no overlay. */
export function ReceptionCueInline({ cue, onAction }: { cue: ReceptionCue | null; onAction?: (action: string) => void }) {
  if (!cue) return null
  return <div role="note" aria-label={`${RECEPTION_NPC.speaker} 안내`} className="gm-npc-inline">
    <ReceptionSpeech line={cue.line} mood={cue.mood} compact>
      {cue.action && cue.cta && onAction && <button type="button" onClick={() => onAction(cue.action!)} className="gm-button-chrome gm-npc-cta px-3 py-1.5 text-sm font-bold text-amber-100">{cue.cta}</button>}
    </ReceptionSpeech>
  </div>
}

export function LearningQuestPanel({ progress, onAction, suppressed = false }: { progress: LearningProgress; onAction: (action: string) => void; suppressed?: boolean }) {
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 700)
  const [hidden, setHidden] = useState(false)
  const speech = getReceptionSpeech(progress)
  const quest = getLearningQuest(progress)
  const completed = learningCompletedCount(progress)
  return <aside aria-label="초보 길드장 학습 퀘스트" className="gm-learning-panel fixed z-20 gm-float-card overflow-y-auto"
    hidden={suppressed} style={{ display: suppressed ? 'none' : undefined, left: 10, top: 100, width: 280, maxWidth: 'calc(100% - 20px)', maxHeight: 'calc(100% - 120px)', border: '1px solid rgba(155,121,66,0.4)', borderRadius: 4 }}>
    <div className="gm-panel-titlebar px-3 py-2 flex items-center justify-between gap-2">
      <h2 className="text-sm font-bold text-amber-100 flex items-center gap-2 min-w-0">
        {(collapsed || hidden) && NPC_PORTRAIT && <img src={NPC_PORTRAIT} alt="" className="gm-npc-mini" />}
        <span className="break-words">{hidden ? '접수 담당 안내' : `${speech.speaker} · 학습 ${completed}/6`}</span>
      </h2>
      <button onClick={() => { setHidden(false); setCollapsed(v => hidden ? false : !v) }} aria-expanded={!collapsed && !hidden} className="text-xs text-amber-200 px-2 py-1 flex-shrink-0">{hidden ? '도움말 다시 보기' : collapsed ? '펼치기' : '접기'}</button>
    </div>
    {!collapsed && !hidden && <div className="p-3 text-sm leading-relaxed space-y-3">
      <div aria-live="polite"><ReceptionSpeech line={speech.line} mood={speech.mood} next={speech.next} /></div>
      {quest ? <>
        <h3 className="font-bold text-amber-100">{quest.index + 1}. {quest.title}</h3>
        <button onClick={() => onAction(quest.action)} className="gm-button-chrome w-full px-3 py-2 font-bold text-amber-100">{quest.cta}</button>
        <details>
          <summary className="cursor-pointer text-xs text-stone-400 py-1">자세한 설명</summary>
          <p className="text-stone-200 break-words text-xs mt-1">{quest.detail}</p>
        </details>
      </> : <>
        <h3 className="font-bold text-amber-100">길드장 수습 완료</h3>
        <p className="text-stone-200">편성·위험 판단·결과·회복을 확인하고 다음 파견까지 마쳤습니다. 이제 명성 30과 길드 성장을 목표로 운영해 보세요.</p>
      </>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-stone-400">저장 시 학습 진도도 함께 보관됩니다</p>
        <button type="button" onClick={() => setHidden(true)} className="text-xs text-stone-300 underline">안내 숨기기</button>
      </div>
      <details className="border-t border-stone-600/40 pt-2">
        <summary className="cursor-pointer text-xs text-stone-400 py-1">전체 학습 의뢰</summary>
        <ol className="mt-2 space-y-1 text-xs text-stone-300">
          {LEARNING_QUEST_TITLES.map((title, i) => <li key={title}>{i < completed ? '완료' : i === completed ? '진행' : '대기'} · {i + 1}. {title}</li>)}
        </ol>
      </details>
    </div>}
  </aside>
}
