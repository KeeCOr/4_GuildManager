import type { ContractFollowupState } from '../utils/contractFollowup'
import { FOLLOWUP_QUEST_NAMES } from '../utils/contractFollowup'
import { ResourceAmount } from './ResourceAmount'

export function ContractFollowupNotice({ state }: { state: ContractFollowupState }) {
  if (!state.outcome) return null
  const r = state.receipt
  const status = r
    ? r.settled
      ? <span className="inline-flex items-center gap-1">정산 완료 · 추가 <ResourceAmount kind="gold" amount={r.paidGold} iconSize={13} /></span>
      : `${FOLLOWUP_QUEST_NAMES[r.questId]} 파견에 적용 중`
    : state.remaining > 0 ? `일반 파견 ${state.remaining}회 남음` : '지원 기회 만료'
  return <details aria-label="계약 후속 영향" className="my-2 rounded border border-amber-800/60 bg-stone-950/70 p-2 text-xs leading-relaxed text-stone-200 break-words">
    <summary className="cursor-pointer font-bold text-amber-100">야간 경비 {state.outcome === 'success' ? '정찰 기록' : '재정비 지원'} · {status}</summary>
    <div className="mt-2 space-y-1">
      <p>{state.outcome === 'success'
        ? <>첫 야간 경비 성공으로 정찰 기록을 확보했습니다. 독숲 정찰 성공 시 <ResourceAmount kind="gold" amount={30} prefix="+" iconSize={13} />, 또는 야간 경비 재수주 성공 시 <ResourceAmount kind="gold" amount={10} prefix="+" iconSize={13} /> 중 하나를 받을 수 있습니다.</>
        : <>첫 야간 경비 실패 후 재정비 지원이 생겼습니다. 야간 경비 재도전 성공 시 <ResourceAmount kind="gold" amount={20} prefix="+" iconSize={13} />를 받을 수 있습니다.</>}</p>
      <p>다음 일반 계약 파견 3회 안에 택1 · 대상 계약에 출발하면 자동 적용·소진 · 실패하면 추가 보수 없음. 다른 일반 계약을 출발할 때도 남은 횟수가 1회 줄어듭니다.</p>
      <p>실제 시간·날짜·목록 갱신으로 줄지 않습니다. 중복 발급·중첩 없음 · 캠페인당 최초 야간 경비 결과 1회만 발급. 독숲 정찰의 기존 선행 성공·등장 조건은 유지됩니다.</p>
      {r && <p>{FOLLOWUP_QUEST_NAMES[r.questId]} · {r.settled
        ? <>지급 <ResourceAmount kind="gold" amount={r.paidGold} iconSize={13} />, 다시 수령할 수 없습니다.</>
        : <>성공하면 추가 <ResourceAmount kind="gold" amount={r.bonusGold} prefix="+" iconSize={13} />, 다른 파견에는 재사용할 수 없습니다.</>}</p>}
    </div>
  </details>
}
