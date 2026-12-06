import assert from 'node:assert/strict'
import test from 'node:test'
import { importTs } from './helpers/loadTs.mjs'

const mod = () => importTs('../src/utils/learningQuests.ts', import.meta.url)
const result = { questId: 'q1', questName: '첫 계약', success: false, lines: ['부상: 용병 A', '평판 -1'] }

async function throughFirstResult() {
  const m = await mod()
  let p = m.createLearningProgress()
  for (const event of [
    { type: 'rosterViewed' }, { type: 'partyPrepared' },
    { type: 'dispatched', questId: 'q1', participantIds: ['a'] },
    { type: 'questFinished', result },
  ]) p = m.advanceLearningProgress(p, event)
  return { m, p }
}

test('fresh guild starts with roster learning, not already completed room defaults', async () => {
  const m = await mod()
  const p = m.createLearningProgress()
  assert.equal(m.getLearningQuest(p).id, 'roster')
  assert.equal(m.learningCompletedCount(p), 0)
})

test('each actual action advances through preparation and first dispatch', async () => {
  const m = await mod()
  let p = m.createLearningProgress()
  p = m.advanceLearningProgress(p, { type: 'rosterViewed' })
  assert.equal(m.getLearningQuest(p).id, 'prepare')
  p = m.advanceLearningProgress(p, { type: 'partyPrepared' })
  assert.equal(m.getLearningQuest(p).id, 'dispatch')
  p = m.advanceLearningProgress(p, { type: 'dispatched', questId: 'q1', participantIds: ['a'] })
  assert.equal(m.getLearningQuest(p).id, 'result')
  assert.equal(m.getLearningQuest(p).action, 'openQuest')
})

test('closing a window and duplicate events cannot undo completed learning', async () => {
  const { m, p } = await throughFirstResult()
  const again = m.advanceLearningProgress(p, { type: 'rosterViewed' })
  assert.equal(m.learningCompletedCount(again), 3)
  assert.deepEqual(m.restoreLearningProgress(JSON.parse(JSON.stringify(again))), again)
})

test('unrelated results and premature reads do not complete the first result lesson', async () => {
  const m = await mod()
  let p = m.advanceLearningProgress(m.createLearningProgress(), { type: 'dispatched', questId: 'q1', participantIds: ['a'] })
  p = m.advanceLearningProgress(p, { type: 'resultRead', questId: 'q1' })
  p = m.advanceLearningProgress(p, { type: 'questFinished', result: { ...result, questId: 'other' } })
  assert.equal(p.result, null)
  assert.equal(p.resultRead, false)
})

test('failed first contracts still teach result reading instead of blocking on success', async () => {
  const { m, p } = await throughFirstResult()
  assert.equal(m.getLearningQuest(p).action, 'openResult')
  const read = m.advanceLearningProgress(p, { type: 'resultRead', questId: 'q1' })
  assert.equal(m.getLearningQuest(read).id, 'condition')
  assert.equal(read.result.success, false)
})

test('condition review must follow reading the result, and can inspect a replacement mercenary', async () => {
  const { m, p } = await throughFirstResult()
  const early = m.advanceLearningProgress(p, { type: 'conditionReviewed' })
  assert.equal(early.conditionReviewed, false)
  const read = m.advanceLearningProgress(early, { type: 'resultRead', questId: 'q1' })
  const reviewed = m.advanceLearningProgress(read, { type: 'conditionReviewed' })
  assert.equal(m.getLearningQuest(reviewed).id, 'redispatch')
})

test('parallel early dispatches do not finish learning; a later dispatch does so once', async () => {
  const { m, p } = await throughFirstResult()
  let next = m.advanceLearningProgress(p, { type: 'dispatched', questId: 'q2', participantIds: ['b'] })
  assert.equal(next.secondDispatch, false)
  next = m.advanceLearningProgress(next, { type: 'resultRead', questId: 'q1' })
  next = m.advanceLearningProgress(next, { type: 'conditionReviewed' })
  next = m.advanceLearningProgress(next, { type: 'dispatched', questId: 'q3', participantIds: ['b'] })
  assert.equal(m.getLearningQuest(next), null)
  assert.equal(m.learningCompletedCount(next), 6)
  assert.deepEqual(m.advanceLearningProgress(next, { type: 'dispatched', questId: 'q4', participantIds: ['c'] }), next)
})

test('legacy or malformed progress restores safely without sharing another slot state', async () => {
  const m = await mod()
  for (const value of [undefined, null, 'x', [], { firstQuestId: 17, resultRead: true, secondDispatch: true }]) {
    assert.deepEqual(m.restoreLearningProgress(value), m.createLearningProgress())
  }
})

test('pending result, participant ids and condition review survive JSON save round trip', async () => {
  const { m, p } = await throughFirstResult()
  const restored = m.restoreLearningProgress(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(restored.result, result)
  assert.deepEqual(restored.firstPartyIds, ['a'])
  assert.equal(m.getLearningQuest(restored).action, 'openResult')
})

test('empty dispatch cannot create a phantom lesson and results are snapshotted', async () => {
  const m = await mod()
  const p = m.createLearningProgress()
  assert.deepEqual(m.advanceLearningProgress(p, { type: 'dispatched', questId: 'q1', participantIds: [] }), p)
  const { p: ready } = await throughFirstResult()
  const r = { ...result, lines: ['original'] }
  const snapshot = m.advanceLearningProgress({ ...ready, result: null }, { type: 'questFinished', result: r })
  r.lines.push('mutated')
  assert.deepEqual(snapshot.result.lines, ['original'])
})
