import test from 'node:test'
import assert from 'node:assert/strict'
import {importTs} from './helpers/loadTs.mjs'
const mod=()=>importTs('../src/utils/sceneNavigation.ts',import.meta.url)
test('camera drag is bounded against transformed world edges at base and focused zoom',async()=>{
 const {clampScenePan}=await mod()
 const view={width:1200,height:700},fit={scale:0.55,x:-800,y:-70}
 for(const scale of [1,1.8,2.35])for(const origin of ['center center','35% 70%']){
  const p=clampScenePan({x:99999,y:-99999},fit,view,{scale,origin})
  const [ox,oy]=origin==='center center'?[600,350]:[420,490]
  const left=ox+(fit.x-ox)*scale+p.x,top=oy+(fit.y-oy)*scale+p.y
  assert.ok(left<=0.001&&left+2752*fit.scale*scale>=1200-0.001)
  assert.ok(top<=0.001&&top+1536*fit.scale*scale>=700-0.001)
 }
})
test('small image axes stay centered, invalid viewport cannot produce NaN',async()=>{const {clampScenePan}=await mod();assert.deepEqual(clampScenePan({x:900,y:-900},{scale:0.1,x:0,y:0},{width:1000,height:700},{scale:1,origin:'center center'}),{x:362.4,y:273.2});assert.deepEqual(clampScenePan({x:3,y:4},{scale:1,x:0,y:0},{width:0,height:0},{scale:1,origin:'center center'}),{x:0,y:0})})
test('roaming bounds stay in rooms, avoid back-layer foreground and keep neighbors separate',async()=>{
 const {roomRoamRange,roomRoamPosition}=await mod();const {ROOM_AGENT_SLOTS}=await importTs('../src/utils/roomAgents.ts',import.meta.url);const geo=await importTs('../src/utils/sceneGeometry.ts',import.meta.url)
 for(const [room,slots] of Object.entries(ROOM_AGENT_SLOTS))for(const slot of slots){const range=roomRoamRange(room,slot,slots);for(let t=0;t<35000;t+=137){const x=roomRoamPosition('merc-'+slot.x,slot.x,range,t);const b=geo.agentBox(x,slot.y),z=geo.ROOM_ZONES[room];assert.ok(b.x>=z.x-0.01&&b.x+b.w<=z.x+z.w+0.01);if(slot.depth==='back')assert.ok(geo.FOREGROUND_RECTS.every(f=>geo.overlapArea(b,f)===0));assert.equal(x,roomRoamPosition('merc-'+slot.x,slot.x,range,t))}}
})
test('room paths actually travel, include rests and never alter the source anchor',async()=>{const {roomRoamPosition}=await mod();const range={min:1600,max:1740};const values=Array.from({length:300},(_,i)=>roomRoamPosition('m1',1670,range,i*100));assert.ok(Math.max(...values)-Math.min(...values)>80);assert.ok(values.some((x,i)=>i>0&&x===values[i-1]));assert.equal(roomRoamPosition('m1',1670,{min:1670,max:1670},1000),1670)})
