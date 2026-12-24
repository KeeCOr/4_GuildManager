import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {importTs} from './helpers/loadTs.mjs'

const mod = () => importTs('../src/utils/townBattle.ts', import.meta.url)
const roster = async () => (await importTs('../src/data/mercenaries.ts', import.meta.url)).initialMercenaries.map(m => ({...m}))
const T0 = 1_700_000_000_000
const NONE = new Set()

async function launched(opts = {}) {
  const m = await mod(); const mercs = await roster()
  let town = m.createTownState()
  if (opts.forged) { town = {...town, smithy: {status: 'ready', startedAt: T0, completesAt: T0}}; town = m.buyForge(town, 999).town }
  const r = m.launchTownContract(town, mercs, opts.ids ?? ['m1', 'm2', 'm3'], NONE, T0, opts.seed ?? 42, 'd-1')
  assert.equal(r.ok, true)
  const reserved = mercs.map(x => r.dispatch.units.some(u => u.id === x.id) ? {...x, status: '파견중'} : x)
  return {m, town: r.town, dispatch: r.dispatch, mercs: reserved}
}

test('smithy build charges once, cancel refunds fully, completion uses persisted timestamp', async () => {
  const m = await mod(); let t = m.createTownState()
  assert.equal(m.startSmithyBuild(t, m.SMITHY_BUILD_COST - 1, T0).ok, false)
  const b = m.startSmithyBuild(t, 380, T0); assert.equal(b.goldDelta, -m.SMITHY_BUILD_COST); t = b.town
  assert.equal(m.startSmithyBuild(t, 380, T0).ok, false)
  assert.equal(m.refreshTown(t, T0 + m.SMITHY_BUILD_MS - 1).smithy.status, 'building')
  const c = m.cancelSmithyBuild(t, T0 + 1000); assert.equal(c.goldDelta, m.SMITHY_BUILD_COST); assert.equal(c.town.smithy.status, 'empty')
  const done = m.refreshTown(t, T0 + m.SMITHY_BUILD_MS); assert.equal(done.smithy.status, 'ready')
  assert.equal(m.cancelSmithyBuild(t, T0 + m.SMITHY_BUILD_MS).ok, false)
  assert.ok(380 - m.SMITHY_BUILD_COST - m.FORGE_COST >= 200, 'starting gold keeps a reserve after build + forge')
})

test('forge requires a finished smithy, holds one charge, and is consumed into the launch snapshot', async () => {
  const m = await mod(); const mercs = await roster(); let t = m.createTownState()
  assert.equal(m.buyForge(t, 999).ok, false)
  t = {...t, smithy: {status: 'ready', startedAt: T0, completesAt: T0}}
  const f = m.buyForge(t, 999); assert.equal(f.goldDelta, -m.FORGE_COST); t = f.town
  assert.equal(m.buyForge(t, 999).ok, false)
  const plain = m.snapshotMerc(mercs[0], false)
  const r = m.launchTownContract(t, mercs, ['m1', 'm2'], NONE, T0, 1, 'x')
  assert.equal(r.town.forgeCharges, 0); assert.equal(r.dispatch.forged, true)
  assert.ok(r.dispatch.units[0].atk > plain.atk)
})

test('forging measurably improves real battle outcomes for the same seeds', async () => {
  const m = await mod(); const mercs = (await roster()).slice(0, 3)
  let plain = 0, forged = 0
  for (let s = 1; s <= 120; s++) {
    if (m.simulateTownBattle({units: [...mercs.map(x => m.snapshotMerc(x, false)), ...m.TOWN_ENEMIES], seed: s}).outcome === 'win') plain++
    if (m.simulateTownBattle({units: [...mercs.map(x => m.snapshotMerc(x, true)), ...m.TOWN_ENEMIES], seed: s}).outcome === 'win') forged++
  }
  assert.ok(forged > plain, `forged ${forged} vs plain ${plain}`)
  assert.ok(plain > 0 && plain < 120, 'unforged starting party can both win and lose')
})

test('battle is deterministic, bounded, and final HP equals the event-accumulated HP', async () => {
  const {m, dispatch} = await launched({seed: 77})
  const a = m.simulateTownBattle(dispatch), b = m.simulateTownBattle(JSON.parse(JSON.stringify(dispatch)))
  assert.deepEqual(a, b)
  assert.ok(a.events.length <= m.TOWN_MAX_EVENTS && a.rounds <= m.TOWN_MAX_ROUNDS)
  const hp = Object.fromEntries(dispatch.units.map(u => [u.id, u.hp]))
  for (const e of a.events) if ((e.type === 'attack' || e.type === 'heal') && e.target) {
    hp[e.target] += e.type === 'heal' ? e.amount : -e.amount; hp[e.target] = Math.max(0, hp[e.target])
    assert.equal(hp[e.target], e.hpAfter)
  }
  assert.deepEqual(hp, a.finalHp)
  assert.equal(a.events.at(-1).type, 'end')
  assert.equal(a.outcome === 'win', dispatch.units.filter(u => u.side === 'enemy').every(u => a.finalHp[u.id] === 0))
})

test('warrior guard redirects hits with reduction and cleric heals lowest ally without overheal', async () => {
  const m = await mod(); const base = (await roster())
  const cleric = {...base[1], id: 'c1', name: '성직자', class: '성직자'}
  let guardHits = 0, heals = 0
  for (let s = 1; s <= 40; s++) {
    const units = [m.snapshotMerc(base[0], false), m.snapshotMerc(cleric, false), m.snapshotMerc(base[2], false), ...m.TOWN_ENEMIES]
    const r = m.simulateTownBattle({units, seed: s})
    for (const e of r.events) {
      if (e.type === 'attack' && e.reason.startsWith('guarded:')) { guardHits++; assert.equal(e.target, 'm1') }
      if (e.type === 'heal') { heals++; assert.ok(e.amount >= 0); assert.ok(e.hpAfter <= units.find(u => u.id === e.target).maxHp) }
    }
  }
  assert.ok(guardHits > 0, 'guard actually intercepted damage'); assert.ok(heals > 0, 'cleric healed')
})

test('no settlement before completesAt; due settlement pays once and is idempotent', async () => {
  const {m, town, mercs} = await launched({seed: 5})
  assert.equal(m.settleTownDispatch(town, mercs, T0 + m.TOWN_CONTRACT_MS - 1), null)
  const s = m.settleTownDispatch(town, mercs, T0 + m.TOWN_CONTRACT_MS)
  assert.ok(s); assert.equal(s.town.dispatch, null); assert.equal(s.town.history[0].dispatchId, 'd-1')
  assert.equal(m.settleTownDispatch(s.town, mercs, T0 + 10 * m.TOWN_CONTRACT_MS), null)
  const reloaded = m.normalizeTownState(JSON.parse(JSON.stringify({...s.town, dispatch: town.dispatch})), T0 + 1e9)
  assert.equal(reloaded.town.dispatch, null, 'a save holding both the dispatch and its receipt never re-pays')
})

test('settlement reports real deltas: win pays reward minus wages, failure costs fame, nobody dies', async () => {
  const m = await mod()
  let sawWin = false, sawFail = false
  for (let seed = 1; seed <= 40 && !(sawWin && sawFail); seed++) {
    const {town, mercs} = await launched({seed})
    const s = m.settleTownDispatch(town, mercs, T0 + m.TOWN_CONTRACT_MS)
    const wages = 4 + 4 + 10
    if (s.result.outcome === 'win') { sawWin = true; assert.equal(s.goldDelta, m.TOWN_CONTRACT_REWARD_GOLD - wages); assert.equal(s.oreDelta, 2); assert.equal(s.fameDelta, 3) }
    else { sawFail = true; assert.equal(s.goldDelta, 0); assert.equal(s.fameDelta, -1) }
    const after = m.applyMercSettlement(mercs, s.mercUpdates)
    for (const u of s.mercUpdates) {
      const merc = after.find(x => x.id === u.id)
      assert.notEqual(merc.status, '영혼'); assert.ok(merc.hp >= 1)
      assert.equal(merc.status, s.result.finalHp[u.id] === 0 ? '부상' : '대기중')
    }
  }
  assert.ok(sawWin && sawFail)
})

test('settlement never revives souls or touches unrelated mercs', async () => {
  const {m, town, mercs} = await launched({seed: 9})
  const withSoul = mercs.map(x => x.id === 'm2' ? {...x, status: '영혼', hp: 0} : x)
  const extra = {...mercs[0], id: 'zz', status: '대기중', hp: 55}
  const s = m.settleTownDispatch(town, [...withSoul, extra], T0 + m.TOWN_CONTRACT_MS)
  assert.ok(!s.mercUpdates.some(u => u.id === 'm2' || u.id === 'zz'))
  const after = m.applyMercSettlement([...withSoul, extra], s.mercUpdates)
  assert.equal(after.find(x => x.id === 'm2').status, '영혼'); assert.deepEqual(after.find(x => x.id === 'zz'), extra)
})

test('crystal instant completion settles early with the identical seeded outcome', async () => {
  const {m, town, mercs, dispatch} = await launched({seed: 31})
  const natural = m.simulateTownBattle(dispatch)
  const s = m.settleTownDispatch(town, mercs, T0 + 1000, true)
  assert.deepEqual(s.result, natural); assert.equal(s.receipt.instant, true)
  assert.equal(m.settleTownDispatch(s.town, mercs, T0 + 2000, true), null)
})

test('snapshot is frozen: later equipment/stat changes do not alter the in-flight battle', async () => {
  const {m, dispatch, mercs} = await launched({seed: 3})
  const before = m.simulateTownBattle(dispatch)
  mercs[0].stats = {...mercs[0].stats, 공격력: 999}; mercs[0].equipment = {...mercs[0].equipment, weapon: 'anything'}
  assert.deepEqual(m.simulateTownBattle(dispatch), before)
})

test('party reservation: only idle, unreserved, rested mercs may join; one dispatch at a time; 5-minute minimum', async () => {
  const m = await mod(); const mercs = await roster(); const t = m.createTownState()
  assert.equal(m.launchTownContract(t, mercs, ['m1'], NONE, T0, 1, 'a').ok, false)
  assert.equal(m.launchTownContract(t, mercs, ['m1', 'm2'], new Set(['m2']), T0, 1, 'a').ok, false)
  assert.equal(m.launchTownContract(t, mercs.map(x => x.id === 'm1' ? {...x, status: '부상'} : x), ['m1', 'm2'], NONE, T0, 1, 'a').ok, false)
  assert.equal(m.launchTownContract(t, mercs.map(x => x.id === 'm1' ? {...x, condition: 19} : x), ['m1', 'm2'], NONE, T0, 1, 'a').ok, false)
  const r = m.launchTownContract(t, mercs, ['m1', 'm2'], NONE, T0, 1, 'a')
  assert.equal(r.dispatch.completesAt - r.dispatch.launchedAt, m.TOWN_CONTRACT_MS); assert.ok(m.TOWN_CONTRACT_MS >= 5 * 60 * 1000)
  assert.equal(m.launchTownContract(r.town, mercs, ['m3', 'm1'], NONE, T0, 1, 'b').ok, false)
  assert.deepEqual(m.townPartyIds(r.town), ['m1', 'm2'])
})

test('legacy and corrupt saves restore an empty plot and no extra quest; in-flight dispatch round-trips', async () => {
  const m = await mod()
  for (const raw of [undefined, null, 5, 'x', {}, {version: 2}]) {
    const r = m.normalizeTownState(raw, T0); assert.deepEqual(r.town, m.createTownState()); assert.deepEqual(r.droppedMercIds, [])
  }
  const {town} = await launched({seed: 8})
  const rt = m.normalizeTownState(JSON.parse(JSON.stringify(town)), T0 + 1000)
  assert.deepEqual(rt.town.dispatch, town.dispatch)
  const tampered = {...town, dispatch: {...town.dispatch, completesAt: town.dispatch.launchedAt + 1000}}
  const bad = m.normalizeTownState(JSON.parse(JSON.stringify(tampered)), T0)
  assert.equal(bad.town.dispatch, null); assert.deepEqual(bad.droppedMercIds, ['m1', 'm2', 'm3'])
  const huge = {...town, dispatch: {...town.dispatch, units: town.dispatch.units.map(u => ({...u, atk: 99999}))}}
  assert.equal(m.normalizeTownState(huge, T0).town.dispatch, null)
  const forgedNoSmithy = m.normalizeTownState({...m.createTownState(), forgeCharges: 1}, T0)
  assert.equal(forgedNoSmithy.town.forgeCharges, 0)
  const building = {...m.createTownState(), smithy: {status: 'building', startedAt: T0, completesAt: T0 + m.SMITHY_BUILD_MS}}
  assert.equal(m.normalizeTownState(building, T0 + m.SMITHY_BUILD_MS + 1).town.smithy.status, 'ready', 'offline construction completes on load')
  const longHistory = {...m.createTownState(), history: Array.from({length: 50}, (_, i) => ({dispatchId: 'h' + i, outcome: 'win', settledAt: i, goldDelta: 99999, lines: []})), log: Array.from({length: 500}, () => 'x')}
  const n = m.normalizeTownState(longHistory, T0).town
  assert.ok(n.history.length <= m.TOWN_MAX_HISTORY && n.log.length <= m.TOWN_MAX_LOG); assert.ok(n.history.every(h => h.goldDelta <= m.TOWN_CONTRACT_REWARD_GOLD))
})

test('viewer reveal is presentation-only and never exposes the end before completesAt', async () => {
  const m = await mod(); const d = {launchedAt: 0, completesAt: 300000}
  assert.equal(m.revealedEventCount(50, d, 0), 0)
  assert.ok(m.revealedEventCount(50, d, 299999) < 50)
  assert.equal(m.revealedEventCount(50, d, 300000), 50)
})

test('App bridges town state through save/load, deployed set and a single settlement path', async () => {
  const src = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.match(src, /town: townState/)
  assert.match(src, /normalizeTownState\(data\.town/)
  assert.match(src, /\.\.\.townPartyIds\(townState\)/)
  assert.equal((src.match(/settleTownDispatch\(/g) || []).length, 1, 'one settlement call site')
  const types = await readFile(new URL('../src/types.ts', import.meta.url), 'utf8')
  assert.match(types, /town\?: import\('\.\/utils\/townBattle'\)\.TownState/)
})
