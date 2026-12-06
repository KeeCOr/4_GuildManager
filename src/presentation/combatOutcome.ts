/** A short report seal, not a simulation of undocumented combat events. */
export function playCombatOutcome(host: HTMLElement, success: boolean): () => void {
  const doc = host.ownerDocument
  const reduced = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')
  const active = new Map<HTMLElement, Animation>()
  function clear() {
    for (const [element, animation] of active) { animation.cancel(); element.remove() }
    active.clear()
  }
  function availability() { if (doc.hidden || reduced?.matches) clear() }
  doc.addEventListener('visibilitychange', availability)
  reduced?.addEventListener('change', availability)
  if (!doc.hidden && !reduced?.matches) {
    for (let i = 0; i < (success ? 9 : 1); i++) {
      const ring = i === 0
      const element = doc.createElement('span')
      element.className = ring ? 'gm-outcome-ring' : 'gm-outcome-spark'
      element.dataset.outcome = success ? 'success' : 'failure'
      element.setAttribute('aria-hidden', 'true')
      host.append(element)
      if (!element.animate) { element.remove(); continue }
      const angle = (i - 1) * Math.PI / 4
      const x = Math.cos(angle) * 34, y = Math.sin(angle) * 28
      const animation = element.animate(ring ? [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(.55)' },
        { opacity: success ? .7 : .4, offset: .2 },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(1.4)' },
      ] : [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(.4)' },
        { opacity: .9, offset: .18 },
        { opacity: 0, transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(.2)` },
      ], { duration: ring ? 650 : 820, easing: 'ease-out', iterations: 1 })
      active.set(element, animation)
      const release = () => { element.remove(); active.delete(element) }
      animation.addEventListener('finish', release, { once: true })
      animation.addEventListener('cancel', release, { once: true })
    }
  }
  return () => {
    clear()
    doc.removeEventListener('visibilitychange', availability)
    reduced?.removeEventListener('change', availability)
  }
}
