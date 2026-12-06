import test from 'node:test'
import assert from 'node:assert/strict'
import { importTs } from './helpers/loadTs.mjs'

function fixture() {
  const listeners = new Map(), media = { matches: false, addEventListener(t, fn) { this.change = fn }, removeEventListener() {} }
  const doc = { hidden: false, defaultView: { matchMedia: () => media }, addEventListener(t, fn) { listeners.set(t, fn) }, removeEventListener(t) { listeners.delete(t) }, createElement() {
    const el = { style: {}, dataset: {}, removed: false, setAttribute() {}, remove() { this.removed = true }, animate(frames, timing) {
      this.frames = frames; this.timing = timing
      return this.animation = { callbacks: {}, cancel() { this.cancelled = true }, addEventListener(t, fn) { this.callbacks[t] = fn } }
    } }; return el
  } }
  const host = { ownerDocument: doc, children: [], append(...els) { this.children.push(...els) } }
  return { host, doc, media, listeners }
}

test('success uses bounded gold sparks; failure has one restrained ring, without damage numbers', async () => {
  const { playCombatOutcome } = await importTs('../src/presentation/combatOutcome.ts', import.meta.url)
  for (const success of [true, false]) {
    const f = fixture(); const dispose = playCombatOutcome(f.host, success)
    assert.equal(f.host.children.length, success ? 9 : 1)
    assert.ok(f.host.children.every(el => el.timing.iterations === 1 && el.timing.duration <= 900))
    assert.ok(f.host.children.every(el => el.dataset.outcome === (success ? 'success' : 'failure')))
    for (const el of f.host.children) el.animation.callbacks.finish()
    assert.ok(f.host.children.every(el => el.removed))
    dispose()
  }
})

test('hidden/reduced motion suppresses effects, and enabling either cancels all active effects', async () => {
  const { playCombatOutcome } = await importTs('../src/presentation/combatOutcome.ts', import.meta.url)
  for (const flag of ['hidden', 'reduced']) {
    const blocked = fixture()
    if (flag === 'hidden') blocked.doc.hidden = true; else blocked.media.matches = true
    playCombatOutcome(blocked.host, true)()
    assert.equal(blocked.host.children.length, 0)
    const active = fixture(); const dispose = playCombatOutcome(active.host, true)
    if (flag === 'hidden') { active.doc.hidden = true; active.listeners.get('visibilitychange')() }
    else { active.media.matches = true; active.media.change() }
    assert.ok(active.host.children.every(el => el.removed && el.animation.cancelled))
    dispose()
  }
})

test('unmount cleanup cancels every animation and does not resume it later', async () => {
  const { playCombatOutcome } = await importTs('../src/presentation/combatOutcome.ts', import.meta.url)
  const f = fixture(); const dispose = playCombatOutcome(f.host, true)
  dispose(); dispose()
  assert.equal(f.listeners.size, 0)
  assert.ok(f.host.children.every(el => el.removed && el.animation.cancelled))
})
