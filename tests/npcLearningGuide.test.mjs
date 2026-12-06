import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { importTs } from './helpers/loadTs.mjs'
const load = () => importTs('../src/utils/npcLearningGuide.ts', import.meta.url)
const loadQ = () => importTs('../src/utils/learningQuests.ts', import.meta.url)
const fail = { questId: 'q', questName: 'q', success: false, lines: ['부상: A'] }
const ok = { ...fail, success: true }
test('reception guide follows actual saved learning state without completing it', async () => {
 const { getReceptionSpeech } = await load()
 const m = await importTs('../src/utils/learningQuests.ts', import.meta.url)
 let p = m.createLearningProgress(); const before = JSON.stringify(p)
 assert.match(getReceptionSpeech(p).line, /용병/)
 assert.equal(JSON.stringify(p), before)
 p = m.advanceLearningProgress(p, {type:'rosterViewed'})
 assert.match(getReceptionSpeech(p).line, /계약/)
 p = m.advanceLearningProgress(p, {type:'partyPrepared'})
 assert.match(getReceptionSpeech(p).line, /파견/)
 p = m.advanceLearningProgress(p, {type:'dispatched',questId:'q',participantIds:['m']})
 assert.match(getReceptionSpeech(p).line, /기다/)
 p = m.advanceLearningProgress(p, {type:'questFinished',result:{questId:'q',questName:'q',success:false,lines:[]}})
 assert.match(getReceptionSpeech(p).line, /실패/)
 assert.equal(p.resultRead, false)
})
test('returning completed guild gets review copy without resetting progress', async () => {
 const { getReceptionSpeech } = await load()
 const m = await importTs('../src/utils/learningQuests.ts', import.meta.url)
 const p = {...m.createLearningProgress(),rosterViewed:true,partyPrepared:true,firstQuestId:'q',firstPartyIds:['m'],result:{questId:'q',questName:'q',success:true,lines:[]},resultRead:true,conditionReviewed:true,secondDispatch:true}
 const before = JSON.stringify(p)
 assert.match(getReceptionSpeech(p).line, /다음 계약/)
 assert.equal(getReceptionSpeech(p).speaker, '길드 접수 담당')
 assert.equal(JSON.stringify(p), before)
})
test('contextual cue appears only on the surface where the current lesson is practised', async () => {
 const { getReceptionCue } = await load(); const m = await loadQ()
 let p = m.createLearningProgress()
 assert.match(getReceptionCue(p, 'roster').line, /카드/)
 assert.equal(getReceptionCue(p, 'quest'), null)
 assert.equal(getReceptionCue(p, 'result'), null)
 assert.equal(getReceptionCue(p, 'roster').action, undefined)
 p = m.advanceLearningProgress(p, { type: 'rosterViewed' })
 // Transition: NPC stays on the roster and points to the real next surface.
 const toQuest = getReceptionCue(p, 'roster')
 assert.match(toQuest.line, /계약/)
 assert.equal(toQuest.action, 'openQuest'); assert.ok(toQuest.cta)
 assert.match(getReceptionCue(p, 'quest').line, /편성/)
 assert.equal(getReceptionCue(p, 'quest').action, undefined)
 p = m.advanceLearningProgress(p, { type: 'partyPrepared' })
 assert.match(getReceptionCue(p, 'quest').line, /파견/)
 p = m.advanceLearningProgress(p, { type: 'dispatched', questId: 'q', participantIds: ['m'] })
 assert.equal(getReceptionCue(p, 'quest').mood, 'waiting')
 assert.equal(getReceptionCue(p, 'result'), null)
 const failed = m.advanceLearningProgress(p, { type: 'questFinished', result: fail })
 assert.equal(getReceptionCue(failed, 'result').mood, 'failure')
 assert.equal(getReceptionCue(failed, 'result').action, undefined)
 // Result arrived while the contract panel is open: lead to the real result screen.
 const toResult = getReceptionCue(failed, 'quest')
 assert.equal(toResult.mood, 'failure'); assert.equal(toResult.action, 'openResult'); assert.ok(toResult.cta)
 const won = m.advanceLearningProgress(p, { type: 'questFinished', result: ok })
 assert.equal(getReceptionCue(won, 'result').mood, 'success')
 const read = m.advanceLearningProgress(won, { type: 'resultRead', questId: 'q' })
 assert.match(getReceptionCue(read, 'roster').line, /컨디션/)
 assert.equal(getReceptionCue(won, 'quest').mood, 'success')
 const checked = m.advanceLearningProgress(read, { type: 'conditionReviewed' })
 assert.match(getReceptionCue(checked, 'quest').line, /다음 계약/)
 const toRedispatch = getReceptionCue(checked, 'roster')
 assert.equal(toRedispatch.action, 'openQuest'); assert.ok(toRedispatch.cta)
 const done = m.advanceLearningProgress(checked, { type: 'dispatched', questId: 'q2', participantIds: ['m'] })
 for (const s of ['roster', 'quest', 'result']) assert.equal(getReceptionCue(done, s), null)
})
test('restored saves resume waiting, failure, success and completed speech', async () => {
 const { getReceptionSpeech } = await load(); const m = await loadQ()
 const base = { rosterViewed: true, partyPrepared: true, firstQuestId: 'q', firstPartyIds: ['m'] }
 const restore = v => m.restoreLearningProgress(JSON.parse(JSON.stringify(v)))
 assert.equal(getReceptionSpeech(restore(base)).mood, 'waiting')
 assert.equal(getReceptionSpeech(restore({ ...base, result: fail })).mood, 'failure')
 assert.equal(getReceptionSpeech(restore({ ...base, result: ok })).mood, 'success')
 assert.equal(getReceptionSpeech(restore({ ...base, result: ok, resultRead: true })).mood, 'guide')
 assert.equal(getReceptionSpeech(restore({ ...base, result: ok, resultRead: true, conditionReviewed: true, secondDispatch: true })).mood, 'done')
 assert.ok(getReceptionSpeech(restore({})).next.length > 0)
})
test('reading guide cues and speech never mutates or completes saved progress', async () => {
 const g = await load(); const m = await loadQ()
 const states = [m.createLearningProgress(), m.restoreLearningProgress({ rosterViewed: true }), m.restoreLearningProgress({ rosterViewed: true, partyPrepared: true, firstQuestId: 'q', firstPartyIds: ['m'], result: fail })]
 for (const p of states) {
  Object.freeze(p); const before = JSON.stringify(p); const count = m.learningCompletedCount(p)
  g.getReceptionSpeech(p)
  for (const s of ['roster', 'quest', 'result']) {
   const cue = g.getReceptionCue(p, s)
   // Cue actions only navigate; they are never learning/dispatch/spend events.
   if (cue?.action) assert.ok(['openRoster', 'openQuest', 'openResult'].includes(cue.action))
  }
  assert.equal(JSON.stringify(p), before); assert.equal(m.learningCompletedCount(p), count)
 }
})
test('dedicated receptionist has game-resolution transparent artwork and a visible lower body', async () => {
 const portrait = new URL('../src/assets/UI/tutorial/receptionist-fullbody-local-v3.png', import.meta.url)
 const art = sharp(fileURLToPath(portrait))
 const meta = await art.metadata()
 assert.equal(meta.format, 'png')
 assert.equal(meta.width, 120)
 assert.equal(meta.height, 160)
 assert.equal(meta.hasAlpha, true)
 assert.equal(meta.exif, undefined)
 const stats = await art.stats()
 assert.equal(stats.channels[3].min, 0)
 assert.equal(stats.channels[3].max, 255)
 const raw = await art.ensureAlpha().raw().toBuffer()
 let lowest = -1
 for (let y = 0; y < 160; y++) for (let x = 0; x < 120; x++) if (raw[(y * 120 + x) * 4 + 3] > 0) lowest = Math.max(lowest, y)
 assert.ok(lowest >= 135 && lowest < 158, `feet must be visible with bottom margin: ${lowest}`)
})
