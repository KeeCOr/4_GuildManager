import assert from 'node:assert/strict'
import test from 'node:test'
import { importTs } from './helpers/loadTs.mjs'
const mod=()=>importTs('../src/utils/learningQuests.ts',import.meta.url)
const a={id:'a',name:'첫 용병',class:'전사',element:'불',condition:90,status:'대기중'}
const b={id:'b',name:'대체 용병',class:'궁수',element:'물',condition:80,status:'대기중'}
async function first(){const m=await mod();let p=m.createLearningProgress();p=m.advanceLearningProgress(p,{type:'rosterViewed'});p=m.advanceLearningProgress(p,{type:'dispatched',questId:'q1',participantIds:['a'],partySnapshot:m.snapshotLearningParty([a])});return {m,p}}
test('first dispatch stores a detached snapshot and later events never overwrite it',async()=>{
 const {m,p}=await first();const input=[{...a}];const snap=m.snapshotLearningParty(input);input[0].condition=1;assert.equal(snap[0].condition,90)
 const next=m.advanceLearningProgress(p,{type:'dispatched',questId:'q2',participantIds:['b'],partySnapshot:m.snapshotLearningParty([b])});assert.deepEqual(next.firstPartySnapshot,p.firstPartySnapshot)
})
test('comparison distinguishes retained, replaced and unavailable without inventing death causes',async()=>{
 const {m,p}=await first();let c=m.compareLearningParty(p,[{...a,condition:70}],[{...a,condition:70}]);assert.equal(c.retained,1);assert.equal(c.added,0);assert.equal(c.previous[0].beforeCondition,90);assert.equal(c.previous[0].currentCondition,70)
 c=m.compareLearningParty(p,[b],[b]);assert.equal(c.added,1);assert.equal(c.removed,1);assert.equal(c.previous[0].currentStatus,'현재 명단에 없음')
 c=m.compareLearningParty(p,[],[{...a,status:'영혼'}]);assert.equal(c.previous[0].currentStatus,'영혼')
})
test('legacy history shows missing snapshot instead of substituting current historical stats',async()=>{
 const {m,p}=await first();delete p.firstPartySnapshot;const old=m.restoreLearningProgress(p);const c=m.compareLearningParty(old,[{...a,condition:44}],[{...a,condition:44}]);assert.equal(c.hasSnapshot,false);assert.equal(c.previous[0].beforeCondition,null);assert.equal(c.previous[0].currentCondition,44)
})
test('optional decision reason survives save restore and unchanged party still completes',async()=>{
 const {m,p:initial}=await first();let p=m.advanceLearningProgress(initial,{type:'questFinished',result:{questId:'q1',questName:'첫 계약',success:false,lines:['실패 기록']}});p=m.advanceLearningProgress(p,{type:'resultRead',questId:'q1'});p=m.advanceLearningProgress(p,{type:'conditionReviewed'});p=m.advanceLearningProgress(p,{type:'decisionReason',reason:'maintain'});p=m.restoreLearningProgress(JSON.parse(JSON.stringify(p)));assert.equal(p.decisionReason,'maintain');assert.equal(p.firstPartySnapshot[0].condition,90)
 p=m.advanceLearningProgress(p,{type:'dispatched',questId:'q2',participantIds:['a']});assert.equal(p.secondDispatch,true)
})
test('absent reason and total first-party loss never block a valid replacement dispatch',async()=>{
 const {m,p:initial}=await first();let p=initial;for(const event of [{type:'questFinished',result:{questId:'q1',questName:'첫 계약',success:false,lines:['전멸']}},{type:'resultRead',questId:'q1'},{type:'conditionReviewed'},{type:'dispatched',questId:'q2',participantIds:['b']}])p=m.advanceLearningProgress(p,event);assert.equal(p.secondDispatch,true)
})
test('invalid snapshots and reason are discarded without resetting existing learning flags',async()=>{
 const {m,p}=await first();const restored=m.restoreLearningProgress({...p,firstPartySnapshot:[{...a,id:'unrelated'},null],decisionReason:'arbitrary'});assert.deepEqual(restored.firstPartySnapshot,[]);assert.equal(restored.decisionReason,null);assert.equal(restored.firstQuestId,'q1')
})
