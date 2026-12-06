import test from 'node:test'
import assert from 'node:assert/strict'
import {importTs} from './helpers/loadTs.mjs'
function fixture(){
 const frames=new Map(),listeners=new Map();let id=0
 const media={matches:false,addEventListener(_,f){this.change=f},removeEventListener(){}}
 const node={dataset:{mercId:'m1',roamAnchor:'1700',roamMin:'1630',roamMax:'1770',roamPaused:'false'},style:{left:'1700px',setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},paused:false,connected:true,matches(){return this.paused}}
 const view={matchMedia:()=>media,requestAnimationFrame(f){frames.set(++id,f);return id},cancelAnimationFrame(i){frames.delete(i)},MutationObserver:class{constructor(f){listeners.set('mutation',f)}observe(){}disconnect(){listeners.delete('mutation')}}}
 const doc={hidden:false,defaultView:view,addEventListener(t,f){listeners.set(t,f)},removeEventListener(t){listeners.delete(t)}}
 const root={ownerDocument:doc,querySelectorAll:()=>node.connected?[node]:[],contains:n=>n.connected}
 const step=time=>{const fs=[...frames.values()];frames.clear();for(const f of fs)f(time)}
 return {root,node,media,doc,frames,listeners,step}
}
test('presentation moves the complete target while hover/selected/drag pause without catch-up',async()=>{
 const {startRoomRoaming}=await importTs('../src/presentation/roomRoaming.ts',import.meta.url);const f=fixture();const stop=startRoomRoaming(f.root)
 const positions=new Set();for(let i=0;i<600;i++){f.step(i*16);positions.add(f.node.style.left)}assert.ok(positions.size>100)
 f.node.paused=true;const before=f.node.style.left;for(let i=600;i<700;i++)f.step(i*16);assert.equal(f.node.style.left,before)
 f.node.paused=false;f.node.dataset.roamPaused='true';for(let i=700;i<800;i++)f.step(i*16);assert.equal(f.node.style.left,before);stop();assert.equal(f.node.style.left,'1700px');assert.equal(f.frames.size,0)
})
test('hidden/reduced preference stop scheduling; removed actor and cleanup release ownership',async()=>{
 const {startRoomRoaming}=await importTs('../src/presentation/roomRoaming.ts',import.meta.url);const f=fixture();const stop=startRoomRoaming(f.root)
 f.doc.hidden=true;f.listeners.get('visibilitychange')();assert.equal(f.frames.size,0)
 f.doc.hidden=false;f.listeners.get('visibilitychange')();assert.equal(f.frames.size,1)
 f.media.matches=true;f.media.change();assert.equal(f.frames.size,0);f.media.matches=false;f.media.change();assert.equal(f.frames.size,1)
 f.node.connected=false;f.listeners.get('mutation')();assert.equal(f.frames.size,0);stop();assert.equal(f.listeners.size,0)
})
