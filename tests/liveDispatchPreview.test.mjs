import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { buildSync } from 'esbuild'

const source = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const ast = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
function declaration(name) {
  let result
  function visit(node) {
    if (node.name?.getText(ast) === name) {
      if (ts.isFunctionDeclaration(node)) result = node.getText(ast)
      if (ts.isVariableDeclaration(node)) result = 'const ' + name + ' = ' + node.initializer.getText(ast) + ';'
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.ok(result, name)
  return result
}
const actualImports = ast.statements.filter(n => ts.isImportDeclaration(n) && [
  './utils/power', './utils/elements', './data/classTraits', './data/combatTraits', './data/mercenaries',
  './utils/contractRotation', './utils/learningQuests', './utils/contractFollowup', './presentation/journeyPresentation',
].includes(n.moduleSpecifier.text) && !n.importClause?.isTypeOnly).map(n => n.getText(ast))
const functions = ['calcChemistryScore', 'calcQuestDurationMs', 'calcSuccessRate', 'calcMercDeathRisk', 'QUEST_BASE_TIMES_MIN']
if (/function getLiveDispatchRisk\b/.test(source)) functions.push('getLiveDispatchRisk')
function riskProp(node) {
  if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(ast)==='LiveDispatchPreview') {
    return node.attributes.properties.find(p=>p.name?.getText(ast)==='readRisk')?.initializer?.expression?.getText(ast)
  }
  return ts.forEachChild(node,riskProp)
}
const riskCallback=riskProp(ast)
const previewAvailable = fs.existsSync(new URL('../src/utils/liveDispatchPreview.ts', import.meta.url))
const code = [
  ...actualImports, ...functions.map(declaration),
  previewAvailable ? "export {buildLiveDispatchPreview} from './utils/liveDispatchPreview'" : "export const buildLiveDispatchPreview = () => null",
  'export {initialMercenaries, ALL_QUESTS, createLearningProgress, createContractFollowup, calcSuccessRate, calcMercDeathRisk};',
  'export function readActualCardRisk(quest,party){const readRisk='+riskCallback+';return readRisk(party)}',
  'export function launch(env) {',
  'const {mercs, state, pendingAssign, setLearningProgress, setPendingAssign, setActiveQuests, setMercs, setNextMoraleDropAt, telemetryRef, followupRef, updateContractFollowup, guildAudio, log, questPool, activeQuests, startJourney, setShowQuestModal}=env;',
  'const MORALE_DROP_INTERVAL_MS=300000;',
  declaration('launchQuest'), 'launchQuest(questPool[0]); }',
].join('\n')
const bundle = buildSync({stdin:{contents:code, loader:'ts', resolveDir:new URL('../src',import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/,'')}, bundle:true,write:false,platform:'node',format:'esm'}).outputFiles[0].text
const engine = await import('data:text/javascript;base64,' + Buffer.from(bundle).toString('base64'))
function acceptedContract() {
  const day=4, quest=engine.ALL_QUESTS[0]
  const mercs=Array.from({length:7}, (_,i)=>({...structuredClone(engine.initialMercenaries[i % engine.initialMercenaries.length]), id:'test'+i, condition:42, lastContractDay:day, status:'대기중'}))
  mercs[4].condition=17
  mercs[5].status='부상'
  const env={state:{day,gold:570,crystals:4}, mercs, pendingAssign:{[quest.id]:['test0','test1'], pending:['test3']}, questPool:[quest.id,'other'], activeQuests:[], progress:engine.createLearningProgress(), followupRef:{current:engine.createContractFollowup()}, logs:[], dispatches:[], audio:[], nextMorale:0}
  for (const [setter,key] of Object.entries({setLearningProgress:'progress',setPendingAssign:'pendingAssign',setMercs:'mercs',setActiveQuests:'activeQuests'})) env[setter]=update=>{env[key]=update(env[key])}
  env.updateContractFollowup=next=>{env.followupRef.current=next}
  env.setNextMoraleDropAt=next=>{env.nextMorale=next}
  env.log=line=>env.logs.push(line)
  env.telemetryRef={current:{dispatch:active=>env.dispatches.push(active)}}
  env.showQuestModal=true
  env.setShowQuestModal=value=>{env.showQuestModal=value}
  env.startJourney=()=>{}
  env.guildAudio={play:sound=>env.audio.push(sound)}
  engine.launch(env)
  const snapshot=()=>structuredClone({state:env.state, mercs:env.mercs, activeQuests:env.activeQuests, pending:env.pendingAssign, progress:env.progress, followup:env.followupRef.current, logs:env.logs, dispatches:env.dispatches, audio:env.audio, nextMorale:env.nextMorale})
  const readRisk=party=>engine.readActualCardRisk(quest,party)
  const input={contract:env.activeQuests[0],progress:env.progress,roster:env.mercs,day,deployedIds:new Set(['test0','test1','test6']),pendingIds:new Set(Object.values(env.pendingAssign).flat()), outgoingId:'test0',incomingId:'test2',readRisk}
  return {env,snapshot,input,readRisk}
}
test('a real accepted first dispatch permits one hypothetical replacement with one repeat cost and no state, clock or RNG effects',()=>{
  const {env,input,snapshot,readRisk}=acceptedContract()
  assert.equal(env.dispatches.length,1)
  assert.equal(input.contract.assignedMercIds.length,2)
  assert.equal(env.mercs[0].condition,34)
  assert.equal(env.mercs[1].condition,34)
  assert.ok(input.contract.completesAt>0 && input.contract.dispatchId)
  const before=snapshot()
  const random=Math.random, now=Date.now
  let rng=0, clock=0
  try {
    Math.random=()=>{rng++; return 0.5}
    Date.now=()=>{clock++; return 1}
    const result=engine.buildLiveDispatchPreview(input)
    assert.ok(result,'accepted in-flight first contract must offer its comparison')
    assert.deepEqual(result.candidates.map(m=>m.id),['test2'])
    assert.deepEqual(result.currentRisk,readRisk(env.mercs.slice(0,2)))
    assert.deepEqual(result.alternate.party.map(m=>[m.id,m.condition]),[['test2',34],['test1',34]])
    assert.deepEqual(result.alternate.risk,readRisk([{...env.mercs[2],condition:34},env.mercs[1]]))
    for (const id of ['test0','test3','test4','test5','test6','absent','']) {
      assert.equal(engine.buildLiveDispatchPreview({...input,incomingId:id}).alternate,null,id)
    }
    assert.equal(engine.buildLiveDispatchPreview({...input,outgoingId:'absent'}).alternate,null)
    assert.deepEqual(snapshot(),before)
    assert.deepEqual([rng,clock],[0,0])
  } finally {Math.random=random;Date.now=now}
})
test('real card probability identifies the highest individual and preserves exact ties',()=>{
  const {input}=acceptedContract()
  const quest=engine.ALL_QUESTS.find(q=>q.deathRisk>=0.12)
  const readRisk=party=>engine.readActualCardRisk(quest,party)
  const a={...input.roster[0],name:'선두',condition:15}
  const b={...input.roster[1],name:'동료',condition:99}
  const ordinary=[a,b]
  const amounts=ordinary.map(m=>engine.calcMercDeathRisk(quest,m,ordinary))
  assert.notEqual(amounts[0],amounts[1])
  const risk=readRisk(ordinary)
  assert.equal(risk.maxDeath,Math.max(...amounts))
  assert.deepEqual(risk.highestRiskNames,ordinary.filter((_,i)=>amounts[i]===risk.maxDeath).map(m=>m.name))
  const twin={...a,id:'twin',name:'동률'}
  assert.deepEqual(readRisk([a,twin]).highestRiskNames,['선두','동률'])
  const invalid=readRisk([{...a,stats:{...a.stats,생존율:NaN}},twin])
  assert.ok(!Number.isFinite(invalid.maxDeath))
  assert.deepEqual(invalid.highestRiskNames,[])
})
test('empty eligible roster is honest and unresolved first-party identity is required',()=>{
  const {input}=acceptedContract()
  const empty=engine.buildLiveDispatchPreview({...input,pendingIds:new Set([...input.pendingIds,'test2'])})
  assert.ok(empty,'the in-flight party remains readable with no eligible alternate')
  assert.deepEqual(empty.candidates,[])
  assert.equal(empty.alternate,null)
  for (const progress of [{...input.progress,firstQuestId:'other'},{...input.progress,firstPartyIds:[]},{...input.progress,firstPartyIds:['test1','test0']},{...input.progress,result:{questId:input.contract.questId}},{...input.progress,secondDispatch:true}]) {
    assert.equal(engine.buildLiveDispatchPreview({...input,progress}),null)
  }
  assert.equal(engine.buildLiveDispatchPreview({...input,roster:input.roster.slice(1)}),null)
})

test('only accepted dispatch returns to the guild so the real doorway cue is visible',()=>{const{env}=acceptedContract();assert.equal(env.showQuestModal,false);assert.equal(env.activeQuests.length,1);env.showQuestModal=true;env.pendingAssign={};engine.launch(env);assert.equal(env.showQuestModal,true);assert.equal(env.activeQuests.length,1)});
