import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

async function loadMotion() {
  const source = await readFile(new URL('../src/presentation/characterMotion.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2020 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}
function fixture() {
  const listeners = new Map(); const timers = new Map(); let next = 0
  const query = { matches: false, addEventListener(t, fn) { this.change = fn }, removeEventListener() {} }
  const doc = { hidden: false, addEventListener(t, f) { listeners.set(t, f) }, removeEventListener(t) { listeners.delete(t) }, defaultView: {
    matchMedia: () => query, setInterval(fn) { timers.set(++next, fn); return next }, clearInterval(id) { timers.delete(id) },
    MutationObserver: class { constructor(fn) { listeners.set('mutation', fn) } observe() {} disconnect() {} },
  } }
  const image = { dataset: {}, src: 'base.webp', isConnected: true, ghost: false,
    getAttribute(n) { return n === 'src' ? this.src : null }, setAttribute(n, v) { this[n] = v }, closest() { return this.ghost ? {} : null } }
  const root = { ownerDocument: doc, dataset: {}, querySelectorAll: () => [image] }
  return { root, image, doc, query, listeners, timers }
}
const frames = ['frame0.webp','frame1.webp','frame2.webp','frame3.webp']
function install(m, f) { return m.installCharacterMotion(f.root, new Set(['base.webp']), new Map([['base.webp','궁수']]), new Map([['base.webp',frames]])) }

test('frame timeline holds idle, switches distinct drawn frames, then returns without game-time input', async () => {
  const { spriteFrameIndex } = await loadMotion()
  assert.equal(spriteFrameIndex(0), 0)
  assert.equal(spriteFrameIndex(2200), 0)
  assert.deepEqual([2240,2400,2560,2720,2880,3040,3200].map(t => spriteFrameIndex(t)), [1,2,3,2,1,0,0])
})
test('all 40 original identities remain recognised, decorative assets are excluded', async () => {
  const { mercenaryMotionRole, isMercenarySpriteSource } = await loadMotion()
  for (const race of ['인간','엘프','드워프','수인']) for (const gender of ['남','여']) for (const role of ['전사','궁수','도적','마법사','성직자']) {
    const source = `/assets/${encodeURIComponent(`${race}_${gender}_${role}-hash.webp`)}`
    assert.equal(mercenaryMotionRole(source), role); assert.equal(isMercenarySpriteSource(source), true)
  }
  assert.equal(isMercenarySpriteSource('/assets/slot-frame.png'), false)
})
test('switcher owns only image source and metadata; no layout transform or image tween', async () => {
  const m = await loadMotion(); const f = fixture(); const cleanup = install(m,f)
  assert.equal(f.image.src, frames[0]); assert.equal(f.image.dataset.gmMotion, 'frames')
  assert.equal(f.image.dataset.gmMotionRole, '궁수'); assert.equal(f.timers.size,1)
  assert.equal(f.image.style, undefined); assert.equal(f.root.style, undefined)
  cleanup(); assert.equal(f.image.src,'base.webp'); assert.equal(f.timers.size,0)
})
test('hidden tab stops scheduling; reduced motion shows idle and stays stopped until reenabled', async () => {
  const m = await loadMotion(); const f = fixture(); const cleanup = install(m,f)
  f.doc.hidden = true; f.listeners.get('visibilitychange')(); assert.equal(f.timers.size,0)
  f.doc.hidden = false; f.listeners.get('visibilitychange')(); assert.equal(f.timers.size,1)
  f.query.matches = true; f.query.change(); assert.equal(f.timers.size,0); assert.equal(f.image.src,frames[0])
  f.query.matches = false; f.query.change(); assert.equal(f.timers.size,1); cleanup()
})
test('observer recognises its own frame writes, while React identity changes replace the old frame set', async () => {
  const m = await loadMotion(); const f = fixture(); const cleanup = install(m,f)
  f.listeners.get('mutation')(); await Promise.resolve(); assert.equal(f.timers.size,1)
  f.image.src='unrelated.png'; f.listeners.get('mutation')(); await Promise.resolve()
  assert.equal(f.image.src,'unrelated.png'); assert.equal(f.image.dataset.gmMotion,undefined); assert.equal(f.timers.size,0)
  cleanup(); assert.equal(f.image.src,'unrelated.png')
})
test('souls and removed images stop playback and are never substituted with another identity', async () => {
  const m = await loadMotion(); const f = fixture(); const cleanup = install(m,f)
  f.image.ghost=true; f.listeners.get('mutation')(); await Promise.resolve()
  assert.equal(f.image.src,'base.webp'); assert.equal(f.image.dataset.gmMotion,undefined)
  f.image.ghost=false; f.listeners.get('mutation')(); await Promise.resolve(); assert.equal(f.image.src,frames[0])
  f.image.isConnected=false; for(const fn of f.timers.values()) fn(); assert.equal(f.timers.size,0); cleanup()
})
