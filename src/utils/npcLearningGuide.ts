import type { LearningProgress } from './learningQuests'
import { getLearningQuest } from './learningQuests'

/** Presentation identity only; the dedicated portrait is owned by the tutorial UI. */
export const RECEPTION_NPC = { speaker: '길드 접수 담당' } as const

export type ReceptionMood = 'guide' | 'waiting' | 'success' | 'failure' | 'done'
export type ReceptionSurface = 'roster' | 'quest' | 'result'
export interface ReceptionSpeech { speaker: string; line: string; next: string; mood: ReceptionMood }
/** Cue actions only navigate between real surfaces; they never complete lessons, dispatch or spend. */
export type ReceptionCueAction = 'openRoster' | 'openQuest' | 'openResult'
export interface ReceptionCue { line: string; mood: ReceptionMood; action?: ReceptionCueAction; cta?: string }

function moodOf(progress: LearningProgress, questId: string | undefined): ReceptionMood {
  if (!questId) return 'done'
  if (questId !== 'result') return 'guide'
  if (!progress.result) return 'waiting'
  return progress.result.success ? 'success' : 'failure'
}

/** Presentation only: never advances the action-tracked learning state. */
export function getReceptionSpeech(progress: LearningProgress): ReceptionSpeech {
  const quest = getLearningQuest(progress)
  const lines: Record<string, [string, string]> = {
    roster: ['길드장님, 먼저 용병 한 명을 살펴봐 주세요. 직업과 컨디션을 알면 계약을 고르기 쉬워요.', '용병 목록을 열고 카드 하나를 눌러 상세를 보세요.'],
    prepare: ['이제 계약을 비교해 볼까요? 출정 준비에서 위험을 읽고 용병을 빈 편성 칸에 배치해 주세요.', '계약 관리에서 대기 용병을 편성 칸에 배치하세요.'],
    dispatch: ['준비됐군요. 성공률과 사망 위험을 살핀 뒤 직접 파견을 결정해 주세요.', '성공률·사망 위험을 확인하고 파견 버튼을 직접 누르세요.'],
    result: progress.result
      ? progress.result.success
        ? ['첫 계약이 끝났어요! 보상과 용병 상태를 읽은 뒤 결과를 확인해 주세요.', '전투 결과를 열어 보상·피해를 읽고 학습 확인을 누르세요.']
        : ['실패해도 배울 수 있어요. 부상과 손실을 읽고 다음 파견에서 바꿀 점을 살펴봐요.', '전투 결과에서 부상·손실을 읽고 학습 확인을 누르세요.']
      : ['파견대를 기다리는 중이에요. 자연 완료를 기다려도 되고, 원할 때만 수정 1개로 즉시 완료할 수 있어요.', '기다리거나, 원할 때만 계약 창에서 즉시 완료를 고르세요.'],
    condition: ['다음 파견 전에 용병 상태부터 살펴봐요. 부상과 낮은 컨디션을 놓치지 마세요.', '용병 목록에서 귀환한 용병의 상세를 여세요.'],
    redispatch: ['첫 결과를 떠올리며 다음 계약을 골라 봐요. 편성을 유지해도, 바꿔도 괜찮아요.', '다음 계약을 골라 직접 파견하세요.'],
  }
  const [line, next] = quest ? lines[quest.id] : ['이제 다음 계약은 길드장님의 판단에 맡길게요. 필요하면 학습 의뢰를 다시 펼쳐 보세요.', '명성 30과 길드 성장을 목표로 자유롭게 운영하세요.']
  return { speaker: RECEPTION_NPC.speaker, line, next, mood: moodOf(progress, quest?.id) }
}

/** Short inline coaching for an open surface; null when the current lesson is not practised there. */
export function getReceptionCue(progress: LearningProgress, surface: ReceptionSurface): ReceptionCue | null {
  const quest = getLearningQuest(progress)
  if (!quest) return null
  const mood = moodOf(progress, quest.id)
  const resultCta = progress.result
    ? { line: progress.result.success ? '첫 계약대가 돌아왔어요, 성공이에요! 전투 결과에서 보상과 피해를 함께 읽어 봐요.' : '첫 계약대가 돌아왔어요. 실패였지만 배울 게 많아요. 전투 결과에서 부상과 손실을 읽어 봐요.', action: 'openResult' as const, cta: '첫 계약 결과 읽기' }
    : null
  type CueEntry = string | Omit<ReceptionCue, 'mood'>
  const cues: Record<ReceptionSurface, Partial<Record<string, CueEntry>>> = {
    roster: {
      roster: '아무 용병 카드나 눌러 보세요. 오른쪽(좁은 창은 아래) 상세에서 직업·속성·컨디션을 읽으면 첫 학습이 끝나요.',
      prepare: { line: '잘하셨어요! 용병의 역할을 읽었으니, 이제 계약을 비교하고 이 용병을 편성해 봐요.', action: 'openQuest', cta: '계약 비교하기' },
      condition: '귀환한 용병 카드를 눌러 컨디션과 부상을 확인해 주세요. 컨디션 10 미만이나 부상 상태면 아직 보낼 수 없어요.',
      redispatch: { line: '상태 점검 끝! 첫 결과를 떠올리며 다음 계약을 골라 직접 파견해 봐요.', action: 'openQuest', cta: '다음 계약 선택' },
    },
    quest: {
      prepare: '쉬운 계약의 출정 준비를 열고 대기 용병을 빈 편성 칸에 배치해 주세요. 편성만 해도 다음 단계로 넘어가요.',
      dispatch: '편성한 계약의 성공률과 사망 위험을 보고, 괜찮다면 파견 버튼을 직접 눌러 주세요. 자동으로 출발하지 않아요.',
      redispatch: '첫 결과를 떠올리며 다음 계약을 골라 직접 파견해 주세요. 같은 편성이어도 괜찮아요.',
      result: resultCta ?? '파견대가 돌아오는 중이에요. 기다려도 되고, 원할 때만 수정 1개로 즉시 완료할 수 있어요. 강요하지 않을게요.',
    },
    result: progress.result ? {
      result: progress.result.success
        ? '성공했어요! 보상과 지친 용병을 읽은 뒤 아래 학습 확인을 눌러 주세요.'
        : '이번엔 실패했어요. 부상과 손실을 읽고, 아래 학습 확인을 눌러 다음 파견을 준비해요.',
    } : {},
  }
  const entry = cues[surface][quest.id]
  if (!entry) return null
  return typeof entry === 'string' ? { line: entry, mood } : { ...entry, mood }
}
