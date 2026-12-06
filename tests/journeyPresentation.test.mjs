import test from 'node:test';import assert from 'node:assert/strict';import {importTs} from './helpers/loadTs.mjs';
let getReturnPresentation;try{({getReturnPresentation}=await importTs('../src/presentation/journeyPresentation.ts',import.meta.url))}catch{}
const first={id:'m1',name:'리안',race:'인간',class:'전사',traits:{gender:'남'},status:'파견중',hp:100,condition:90};
const before=[first],safe=[{...first,status:'대기중',condition:70}];
test('an ongoing contract cannot fabricate a return',()=>{assert.equal(getReturnPresentation(before,before,['m1'],true),null)});
test('actual healthy return keeps exact post-contract HP and condition',()=>{const r=getReturnPresentation(before,safe,['m1'],true);assert.equal(r.tone,'safe');assert.equal(r.participants[0].hp,100);assert.equal(r.participants[0].condition,70);assert.equal(r.participants[0].canWalk,true)});
test('a successful mission with an actual injury is a quiet injury report',()=>{const r=getReturnPresentation(before,[{...first,status:'부상',hp:70,condition:35}],['m1'],true);assert.equal(r.tone,'injury');assert.equal(r.participants[0].status,'부상');assert.equal(r.participants[0].hp,70)});
test('death overrides success and the fallen mercenary never walks home alive',()=>{const r=getReturnPresentation(before,[{...first,status:'영혼',hp:0,condition:0}],['m1'],true);assert.equal(r.tone,'loss');assert.equal(r.participants[0].canWalk,false)});
test('failure has no guaranteed success stamp even if the survivor can walk',()=>{assert.equal(getReturnPresentation(before,safe,['m1'],false).tone,'failure')});
test('empty, duplicate, missing or unconfirmed participant identities remain unknown',()=>{for(const ids of [[],['m1','m1'],['missing']])assert.equal(getReturnPresentation(before,safe,ids,true),null);assert.equal(getReturnPresentation(before,[],['m1'],true),null);assert.equal(getReturnPresentation(safe,safe,['m1'],true),null)});
test('presentation projection cannot mutate participants or consume clock/RNG',()=>{const s=JSON.stringify([before,safe]),random=Math.random,now=Date.now;Math.random=Date.now=()=>{throw Error('no game clock or RNG')};try{getReturnPresentation(before,safe,['m1'],true);assert.equal(JSON.stringify([before,safe]),s)}finally{Math.random=random;Date.now=now}});

test('an injured mercenary at zero HP is still injured, never a confirmed death',()=>{const r=getReturnPresentation(before,[{...first,status:'부상',hp:0,condition:10}],['m1'],true);assert.equal(r.tone,'injury');assert.equal(r.participants[0].canWalk,false)});
