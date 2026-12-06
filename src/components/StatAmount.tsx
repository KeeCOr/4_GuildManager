import crestIcon from '../assets/UI/crest.png'
import attackIcon from '../assets/UI/stats/attack-v1.png'
import trapIcon from '../assets/UI/stats/trap-v1.png'
import survivalIcon from '../assets/UI/stats/survival-v1.png'
import cooperationIcon from '../assets/UI/stats/cooperation-v1.png'
import moraleIcon from '../assets/UI/stats/morale-v1.png'

export type StatKind = 'power' | 'attack' | 'trap' | 'survival' | 'cooperation' | 'morale'

interface StatAmountProps {
  kind: StatKind
  amount: number
  prefix?: string
  className?: string
  iconSize?: number
}

const STAT: Record<StatKind, { label: string; icon: string }> = {
  power: { label: '전력', icon: crestIcon },
  attack: { label: '공격력', icon: attackIcon },
  trap: { label: '함정해제', icon: trapIcon },
  survival: { label: '생존율', icon: survivalIcon },
  cooperation: { label: '협조성', icon: cooperationIcon },
  morale: { label: '사기', icon: moraleIcon },
}

export function StatAmount({ kind, amount, prefix = '', className = '', iconSize = 14 }: StatAmountProps) {
  const stat = STAT[kind]
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`.trim()} aria-label={`${stat.label} ${prefix}${amount.toLocaleString('ko-KR')}`} title={stat.label}>
      <img src={stat.icon} alt="" aria-hidden="true" width={iconSize} height={iconSize} style={{ width: iconSize, height: iconSize, objectFit: 'contain' }} />
      <span>{prefix}{amount.toLocaleString('ko-KR')}</span>
    </span>
  )
}
