import type { SaveSlotData } from '../types'

export const SAVE_KEY = 'sma_guild_saves'
export interface DesktopSaveBridge {
  load(): Promise<string | null>
  save(raw: string): Promise<void>
}
declare global { interface Window { gmDesktopSaves?: DesktopSaveBridge } }
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

function parseSlots(raw: string | null): (SaveSlotData | null)[] | null {
  if (raw === null) return null
  try {
    const slots = JSON.parse(raw)
    return Array.isArray(slots) && slots.length === 3 && slots.every(s => s === null || (typeof s === 'object' && !Array.isArray(s))) ? slots : null
  } catch { return null }
}

export async function loadInitialSaveSlots(bridge?: DesktopSaveBridge, storage?: StoragePort): Promise<(SaveSlotData | null)[]> {
  if (bridge) {
    // An I/O error is not an absent save. Stop startup instead of offering empty slots.
    const saved = parseSlots(await bridge.load())
    if (saved) return saved
  }
  try { return parseSlots(storage?.getItem(SAVE_KEY) ?? null) ?? [null, null, null] } catch { return [null, null, null] }
}

export async function persistSaveSlots(slots: (SaveSlotData | null)[], bridge?: DesktopSaveBridge, storage?: StoragePort): Promise<void> {
  const raw = JSON.stringify(slots)
  if (bridge) {
    await bridge.save(raw)
    try { storage?.setItem(SAVE_KEY, raw) } catch { /* The desktop file is authoritative. */ }
  } else {
    if (!storage) throw new Error('저장소에 접근할 수 없습니다.')
    storage.setItem(SAVE_KEY, raw)
  }
}
