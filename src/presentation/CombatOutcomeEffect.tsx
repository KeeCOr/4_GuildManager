import { useEffect, useRef } from 'react'
import { playCombatOutcome } from './combatOutcome'

export function CombatOutcomeEffect({ success }: { success: boolean }) {
  const host = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (host.current) return playCombatOutcome(host.current, success)
  }, [success])
  return <span ref={host} className="gm-outcome-effect" aria-hidden="true" />
}
