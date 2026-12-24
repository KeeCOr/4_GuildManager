import goldIcon from '../assets/UI/gold.png'
import crystalIcon from '../assets/UI/crystal.png'
import oreIcon from '../assets/UI/stone.png'

export type ResourceKind = 'gold' | 'crystal' | 'ore'

interface ResourceAmountProps {
  kind: ResourceKind
  amount: number
  prefix?: string
  className?: string
  iconSize?: number
}

const RESOURCE = {
  gold: { label: '금화', icon: goldIcon },
  crystal: { label: '수정', icon: crystalIcon },
  ore: { label: '마력 광석', icon: oreIcon },
} as const

export function ResourceAmount({ kind, amount, prefix = '', className = '', iconSize = 18 }: ResourceAmountProps) {
  const resource = RESOURCE[kind]
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`.trim()} aria-label={`${resource.label} ${amount}`}>
      <img src={resource.icon} alt="" aria-hidden="true" width={iconSize} height={iconSize} style={{ width: iconSize, height: iconSize, objectFit: 'contain' }} />
      <span>{prefix}{amount.toLocaleString('ko-KR')}</span>
    </span>
  )
}
