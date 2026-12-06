import assert from 'node:assert/strict'
import test from 'node:test'
import { importTs } from './helpers/loadTs.mjs'

const mod = () => importTs('../src/utils/saveStorage.ts', import.meta.url)
const slots = (name) => [{ name }, null, null]
function memoryStorage(initial = {}, { failWrites = false } = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { if (failWrites) throw new Error('QuotaExceededError'); data[k] = String(v) },
  }
}
const bridge = (raw, { failSave = false } = {}) => ({
  saved: [],
  async load() { if (raw instanceof Error) throw raw; return raw },
  async save(json) { if (failSave) throw new Error('disk full'); this.saved.push(json) },
})

test('web build keeps loading from same-origin localStorage', async () => {
  const { loadInitialSaveSlots, SAVE_KEY } = await mod()
  assert.deepEqual(await loadInitialSaveSlots(undefined, memoryStorage({ [SAVE_KEY]: JSON.stringify(slots('web')) })), slots('web'))
})

test('desktop file wins over localStorage when present', async () => {
  const { loadInitialSaveSlots, SAVE_KEY } = await mod()
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify(slots('legacy')) })
  assert.deepEqual(await loadInitialSaveSlots(bridge(JSON.stringify(slots('file'))), storage), slots('file'))
})

test('absent or malformed desktop file falls back to legacy localStorage', async () => {
  const { loadInitialSaveSlots, SAVE_KEY } = await mod()
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify(slots('legacy')) })
  for (const raw of [null, '{broken', '{"not":"array"}']) {
    assert.deepEqual(await loadInitialSaveSlots(bridge(raw), storage), slots('legacy'))
  }
})

test('nothing anywhere yields three empty slots', async () => {
  const { loadInitialSaveSlots, SAVE_KEY } = await mod()
  assert.deepEqual(await loadInitialSaveSlots(bridge(null), memoryStorage({ [SAVE_KEY]: 'garbage' })), [null, null, null])
})

test('loading never writes anything back', async () => {
  const { loadInitialSaveSlots } = await mod()
  const b = bridge(null)
  const storage = memoryStorage()
  await loadInitialSaveSlots(b, storage)
  assert.deepEqual(b.saved, [])
  assert.deepEqual(storage.data, {})
})

test('desktop save awaits the file write and mirrors to localStorage', async () => {
  const { persistSaveSlots, SAVE_KEY } = await mod()
  const b = bridge(null)
  const storage = memoryStorage()
  await persistSaveSlots(slots('x'), b, storage)
  assert.deepEqual(b.saved, [JSON.stringify(slots('x'))])
  assert.equal(storage.data[SAVE_KEY], JSON.stringify(slots('x')))
})

test('save failures surface as rejections instead of false success', async () => {
  const { persistSaveSlots } = await mod()
  await assert.rejects(persistSaveSlots(slots('x'), bridge(null, { failSave: true }), memoryStorage()), /disk full/)
  await assert.rejects(persistSaveSlots(slots('x'), undefined, memoryStorage({}, { failWrites: true })), /Quota/)
})

test('save does not resolve or mirror before the desktop write is acknowledged', async () => {
  const { persistSaveSlots } = await mod()
  let acknowledge
  const done = new Promise(resolve => { acknowledge = resolve })
  const storage = memoryStorage()
  let resolved = false
  const saving = persistSaveSlots(slots('pending'), { save: () => done }, storage).then(() => { resolved = true })
  await Promise.resolve()
  assert.equal(resolved, false)
  assert.deepEqual(storage.data, {})
  acknowledge()
  await saving
  assert.equal(resolved, true)
})

test('a failing localStorage mirror does not fail a successful desktop write', async () => {
  const { persistSaveSlots } = await mod()
  const b = bridge(null)
  await persistSaveSlots(slots('x'), b, memoryStorage({}, { failWrites: true }))
  assert.equal(b.saved.length, 1)
})

test('App awaits persistence before reporting save success and restores bonus queue on load', async () => {
  const { readFile } = await import('node:fs/promises')
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
  const main = await readFile(new URL('../src/main.tsx', import.meta.url), 'utf8')
  assert.match(app, /await persistSaveSlots\(/)
  assert.match(app, /저장 실패/)
  assert.match(app, /pendingBonusOffers,/)
  assert.match(app, /setPendingBonusOffers\(restorePendingBonusOffers\(data\.pendingBonusOffers\)\)/)
  assert.match(main, /loadInitialSaveSlots\(/)
  assert.match(main, /initialSaveSlots=/)
})


test('desktop read failure cannot turn a good save into empty or legacy slots', async () => {
 const {loadInitialSaveSlots,SAVE_KEY}=await mod()
 const b=bridge(new Error('EACCES: temporarily unreadable'))
 const legacy=memoryStorage({[SAVE_KEY]:JSON.stringify(slots('stale legacy'))})
 await assert.rejects(loadInitialSaveSlots(b,legacy),/EACCES/)
 assert.deepEqual(b.saved,[])
})
