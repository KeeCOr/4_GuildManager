import { roomRoamPosition } from '../utils/sceneNavigation'

/** Presentation-only movement: the button and sprite move together; room/save anchors never change. */
export function startRoomRoaming(root: HTMLElement): () => void {
  const doc = root.ownerDocument, view = doc.defaultView!
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)')
  const actors = new Map<HTMLElement, { elapsed: number; written: string; anchor: string; last: number }>()
  let raf: number | null = null, previous: number | null = null, disposed = false
  function scan() {
    for (const [node, entry] of actors) if (!root.contains(node)) { if (node.style.left === entry.written) node.style.left = entry.anchor + 'px'; actors.delete(node) }
    for (const node of root.querySelectorAll<HTMLElement>('.gm-room-agent[data-roam-anchor]')) {
      const anchor = node.dataset.roamAnchor!
      const old = actors.get(node)
      if (!old || old.anchor !== anchor) actors.set(node, { elapsed: 0, written: node.style.left, anchor, last: Number(anchor) })
    }
    sync()
  }
  function tick(now: number) {
    raf = null
    if (disposed || doc.hidden || reduced.matches) return
    const delta = previous === null ? 0 : Math.min(64, now - previous); previous = now
    for (const [node, entry] of actors) {
      if (!root.contains(node)) continue
      if (node.dataset.roamPaused === 'true' || node.matches(':hover, :focus-within, :active')) continue
      entry.elapsed += delta
      const x = roomRoamPosition(node.dataset.mercId!, Number(entry.anchor), { min: Number(node.dataset.roamMin), max: Number(node.dataset.roamMax) }, entry.elapsed)
      const direction = x - entry.last
      if (Math.abs(direction) > 0.001) node.style.setProperty('--roam-facing', direction > 0 ? '1' : '-1')
      entry.last = x; entry.written = `${x.toFixed(3)}px`; node.style.left = entry.written
    }
    sync()
  }
  function sync() {
    if (disposed || doc.hidden || reduced.matches || actors.size === 0) {
      if (raf !== null) view.cancelAnimationFrame(raf)
      raf = null; previous = null; return
    }
    if (raf === null) raf = view.requestAnimationFrame(tick)
  }
  const observer = new view.MutationObserver(scan)
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-roam-anchor', 'data-roam-min', 'data-roam-max', 'data-room'] })
  doc.addEventListener('visibilitychange', sync); reduced.addEventListener('change', sync); scan()
  return () => {
    disposed = true; sync(); observer.disconnect(); doc.removeEventListener('visibilitychange', sync); reduced.removeEventListener('change', sync)
    for (const [node, entry] of actors) { if (node.style.left === entry.written) node.style.left = entry.anchor + 'px'; node.style.removeProperty('--roam-facing') }
    actors.clear()
  }
}
