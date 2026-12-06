/** Cosmetic motion only: never move a room/card/button or change game time. */
export function isMercenarySpriteSource(source: string): boolean {
  let path: string
  try { path = decodeURIComponent(source.split('?')[0]) } catch { return false }
  return /(?:인간|엘프|드워프|수인)_(?:남|여)_(?:전사|궁수|도적|마법사|성직자)(?:-[\w-]+)?\.webp$/.test(path)
}

export function mercenaryMotionRole(source: string): string | undefined {
  try { return decodeURIComponent(source.split('?')[0]).match(/_(전사|궁수|도적|마법사|성직자)(?:-[\w-]+)?\.webp$/)?.[1] } catch { return undefined }
}

/** 2.24s rest, then six 160ms cells. No simulation/game clock dependency. */
export function spriteFrameIndex(elapsedMs: number): number {
  const t = ((elapsedMs % 3200) + 3200) % 3200
  return t < 2240 ? 0 : [1, 2, 3, 2, 1, 0][Math.min(5, Math.floor((t - 2240) / 160))]
}

type Playback = { original: string; written: string; frames: readonly string[]; phase: number }

/** Swap separately drawn raster frames only. Never tween the art or hit target. */
export function installCharacterMotion(
  root: HTMLElement,
  _spriteSources: ReadonlySet<string> = new Set(),
  spriteRoles: ReadonlyMap<string, string> = new Map(),
  spriteFrames: ReadonlyMap<string, readonly string[]> = new Map(),
): () => void {
  const doc = root.ownerDocument
  const view = doc.defaultView
  const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)')
  const playing = new Map<HTMLImageElement, Playback>()
  let timer: number | undefined
  let sequence = 0
  let pending = false
  let disposed = false
  const epoch = Date.now()

  function write(image: HTMLImageElement, entry: Playback, index: number) {
    const source = entry.frames[index]
    if (image.getAttribute('src') !== source) image.setAttribute('src', source)
    entry.written = source
    image.dataset.gmSpriteFrame = String(index)
  }
  function remove(image: HTMLImageElement, entry: Playback, restore: boolean) {
    if (restore && image.getAttribute('src') === entry.written) image.setAttribute('src', entry.original)
    delete image.dataset.gmMotion
    delete image.dataset.gmMotionRole
    delete image.dataset.gmSpriteFrame
    playing.delete(image)
  }
  function syncTimer() {
    const enabled = !disposed && playing.size > 0 && !doc.hidden && !reduced?.matches
    if (!enabled && timer !== undefined) { view?.clearInterval(timer); timer = undefined }
    if (enabled && timer === undefined) timer = view?.setInterval(tick, 80)
  }
  function tick() {
    for (const [image, entry] of playing) {
      if (!image.isConnected) { remove(image, entry, true); continue }
      // React may have changed this reused image before MutationObserver runs.
      if (image.getAttribute('src') !== entry.written) { scheduleScan(); continue }
      write(image, entry, spriteFrameIndex(Date.now() - epoch + entry.phase))
    }
    syncTimer()
  }
  function scan() {
    pending = false
    if (disposed) return
    for (const [image, entry] of playing) if (!image.isConnected) remove(image, entry, true)
    for (const image of root.querySelectorAll<HTMLImageElement>('img[src]')) {
      const source = image.getAttribute('src') ?? ''
      const current = playing.get(image)
      const ghost = Boolean(image.closest('[title*="영혼"]'))
      if (current && source === current.written && !ghost) continue
      if (current) remove(image, current, ghost)
      if (ghost) continue
      const frames = spriteFrames.get(source)
      if (!frames || frames.length !== 4) continue
      const entry = { original: source, written: source, frames, phase: (sequence++ * 337) % 3200 }
      playing.set(image, entry)
      image.dataset.gmMotion = 'frames'
      const role = spriteRoles.get(source) ?? mercenaryMotionRole(source)
      if (role) image.dataset.gmMotionRole = role
      write(image, entry, 0)
    }
    syncTimer()
  }
  function scheduleScan() {
    if (pending || disposed) return
    pending = true
    queueMicrotask(scan)
  }
  function syncAvailability() {
    root.dataset.gmMotionHidden = String(doc.hidden)
    root.dataset.gmMotionReduced = String(Boolean(reduced?.matches))
    if (reduced?.matches) for (const [image, entry] of playing) write(image, entry, 0)
    syncTimer()
  }
  const Observer = view?.MutationObserver
  const observer = Observer ? new Observer(scheduleScan) : null
  observer?.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'title'] })
  doc.addEventListener('visibilitychange', syncAvailability)
  reduced?.addEventListener('change', syncAvailability)
  syncAvailability()
  scan()
  return () => {
    disposed = true
    observer?.disconnect()
    for (const [image, entry] of playing) remove(image, entry, true)
    syncTimer()
    doc.removeEventListener('visibilitychange', syncAvailability)
    reduced?.removeEventListener('change', syncAvailability)
    delete root.dataset.gmMotionHidden
    delete root.dataset.gmMotionReduced
  }
}
