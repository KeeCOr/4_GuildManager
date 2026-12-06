import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { importTs } from './helpers/loadTs.mjs'

const mod = () => importTs('../src/utils/quest.ts', import.meta.url)
const data = () => importTs('../src/data/quests.ts', import.meta.url)
const RUNS = 300

function byId(quests) { return new Map(quests.map(q => [q.id, q])) }

test('pool keeps original count, unique ids and never offers active or locked contracts', async () => {
  const { drawQuestPool } = await mod()
  const quests = byId((await data()).ALL_QUESTS)
  for (const [hall, fame, count] of [[1, 0, 5], [2, 40, 7], [3, 100, 9], [4, 400, 12]]) {
    for (let i = 0; i < RUNS; i++) {
      const pool = drawQuestPool(hall, ['q20', 'q24'], fame, [])
      assert.ok(pool.length <= count)
      assert.equal(new Set(pool).size, pool.length)
      assert.ok(!pool.includes('q20') && !pool.includes('q24'))
      for (const id of pool) assert.ok(!quests.get(id).requiredQuestId, `${id} leaked past its prerequisite`)
    }
  }
})

test('completed prerequisites unlock their follow-up contracts through the same generator', async () => {
  const { drawQuestPool } = await mod()
  let seen = false
  for (let i = 0; i < RUNS && !seen; i++) seen = drawQuestPool(4, [], 400, ['q2']).includes('q13')
  assert.ok(seen)
})

test('a new low-level guild is offered one growth and one specialist contract when eligible', async () => {
  const { drawQuestPool, questOfferPurpose } = await mod()
  const quests = byId((await data()).ALL_QUESTS)
  for (let i = 0; i < RUNS; i++) {
    const pool = drawQuestPool(1, [], 0, [])
    const purposes = pool.map(id => questOfferPurpose(quests.get(id)))
    assert.ok(purposes.includes('growth'), pool.join(','))
    assert.ok(purposes.includes('specialist'), pool.join(','))
  }
})

test('purpose thresholds use existing quest fields and never double-label a contract', async () => {
  const { questOfferPurpose, GROWTH_OFFER_MAX_DEATH_RISK, SPECIALIST_OFFER_MIN_CONDITION_DRAIN } = await mod()
  assert.equal(GROWTH_OFFER_MAX_DEATH_RISK, 0.03)
  assert.equal(SPECIALIST_OFFER_MIN_CONDITION_DRAIN, 20)
  const base = { deathRisk: 0.01, conditionDrain: 5, trapFocus: false }
  assert.equal(questOfferPurpose(base), 'growth')
  assert.equal(questOfferPurpose({ ...base, deathRisk: 0.04 }), null)
  assert.equal(questOfferPurpose({ ...base, trapFocus: true }), 'specialist')
  assert.equal(questOfferPurpose({ ...base, conditionDrain: 20 }), 'specialist')
})

test('higher guilds still receive a low-risk training contract from unlocked lower tiers', async () => {
  const { drawQuestPool, questOfferPurpose } = await mod()
  const quests = byId((await data()).ALL_QUESTS)
  for (let i = 0; i < RUNS; i++) {
    const pool = drawQuestPool(1, [], 400, [])
    assert.ok(pool.some(id => questOfferPurpose(quests.get(id)) === 'growth'), pool.join(','))
  }
})

test('missing categories are omitted instead of inventing a contract', async () => {
  const { drawQuestPool, questOfferPurpose } = await mod()
  const all = (await data()).ALL_QUESTS
  const quests = byId(all)
  const specialists = all.filter(q => questOfferPurpose(q) === 'specialist').map(q => q.id)
  for (let i = 0; i < 50; i++) {
    const pool = drawQuestPool(1, specialists, 0, [])
    assert.ok(pool.length > 0)
    assert.ok(pool.every(id => questOfferPurpose(quests.get(id)) !== 'specialist'))
  }
  const everything = all.map(q => q.id)
  assert.deepEqual(drawQuestPool(4, everything, 400, ['q2', 'q3', 'q12', 'q13', 'q15']), [])
})

test('App and save migration use the one shared generator with completed quest ids', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
  const saveLoad = await readFile(new URL('../src/hooks/useSaveLoad.ts', import.meta.url), 'utf8')
  assert.ok(!/function drawQuestPool/.test(app), 'App.tsx must not keep a private copy')
  assert.match(app, /import \{[^}]*drawQuestPool[^}]*\} from '\.\/utils\/quest'/)
  assert.match(saveLoad, /completedQuestIds/)
})
