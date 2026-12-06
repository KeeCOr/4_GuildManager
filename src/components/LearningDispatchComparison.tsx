import type { Mercenary } from '../types'
import type { LearningProgress, LearningDecisionReason } from '../utils/learningQuests'
import { compareLearningParty, LEARNING_DECISION_REASONS } from '../utils/learningQuests'

export function LearningDispatchComparison({ progress, selected, roster, onReason }: {
  progress: LearningProgress; selected: Mercenary[]; roster: Mercenary[]
  onReason: (reason: LearningDecisionReason | null) => void
}) {
  const comparison = compareLearningParty(progress, selected, roster)
  return <section aria-label="첫 결과와 다음 편성 비교" className="mt-3 rounded border border-amber-800/50 bg-stone-950/70 p-3 text-xs text-stone-200 leading-relaxed break-words min-w-0">
    <h4 className="font-bold text-amber-100">첫 결과 → 이번 편성</h4>
    <p className="mt-1">{progress.result?.questName} · {progress.result?.success ? '성공' : '실패'}</p>
    <details className="mt-1"><summary className="cursor-pointer text-amber-200">첫 성과와 손실 다시 읽기</summary>
      <ul className="mt-2 max-h-32 overflow-y-auto space-y-1">{progress.result?.lines.map((line, i) => <li key={i}>{line}</li>)}</ul>
    </details>
    {!comparison.hasSnapshot && <p className="mt-2 text-stone-400">이전 저장에는 출발 당시 컨디션 기록이 없습니다. 현재 값으로 과거 수치를 추정하지 않습니다.</p>}
    <ul className="mt-2 space-y-1">{comparison.previous.map(member => <li key={member.id}>
      <span className="font-bold">{member.name}</span> · 출발 {member.beforeCondition ?? '기록 없음'} → 현재 {member.currentCondition ?? '확인 불가'} · {member.currentStatus} · {member.selected ? '이번에도 편성' : '이번 편성 제외'}
    </li>)}</ul>
    <p className="mt-2 text-amber-100">유지 {comparison.retained}명 · 새 편성 {comparison.added}명 · 이전 편성 제외 {comparison.removed}명</p>
    <ul aria-label="이번 편성 상태" className="mt-1 space-y-1">{selected.map(member => <li key={member.id}>{member.name} · {member.class} · {member.element} · 컨디션 {member.condition}</li>)}</ul>
    <p className="mt-1 text-stone-400">현재 상태는 귀환 후의 훈련·보수·회복 등으로도 달라질 수 있습니다. 같은 편성을 유지해도 됩니다.</p>
    <label className="block mt-2">이번 판단 기록 (선택)
      <select aria-label="이번 파견 판단 이유" value={progress.decisionReason ?? ''} onChange={e => onReason((e.target.value || null) as LearningDecisionReason | null)}
        className="mt-1 block w-full min-w-0 rounded border border-stone-600 bg-stone-950 p-2 text-stone-100">
        <option value="">기록하지 않음</option>
        {Object.entries(LEARNING_DECISION_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  </section>
}
