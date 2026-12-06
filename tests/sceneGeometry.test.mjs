import test from 'node:test'
import assert from 'node:assert/strict'
import { importTs } from './helpers/loadTs.mjs'
const geo = await importTs('../src/utils/sceneGeometry.ts', import.meta.url)
const { deriveRoomAgents, ROOM_AGENT_SLOTS } = await importTs('../src/utils/roomAgents.ts', import.meta.url)

test('default scene fit keeps the complete three-floor region visible across supported windows', () => {
  for (const [w,h] of [[1424,773],[1184,573],[1024,680],[800,490],[640,460]]) {
    const fit=geo.fitSceneToViewport(w,h), r=geo.SCENE_REQUIRED
    const a=geo.worldToViewport(fit,r.x,r.y), b=geo.worldToViewport(fit,r.x+r.w,r.y+r.h)
    assert.ok(a.x>=-0.01 && a.y>=-0.01, JSON.stringify({w,h,a}))
    assert.ok(b.x<=w+0.01 && b.y<=h+0.01, JSON.stringify({w,h,b}))
  }
})
test('all floor slots keep complete actors inside their room, and back slots clear opaque furniture', () => {
  for (const [room,slots] of Object.entries(ROOM_AGENT_SLOTS)) {
    const r=geo.ROOM_ZONES[room]
    for (const slot of slots) {
      const b=geo.agentBox(slot.x,slot.y)
      assert.ok(b.x>=r.x && b.x+b.w<=r.x+r.w && b.y>=r.y && b.y+b.h<=r.y+r.h, `${room}:${slot.action}`)
      if(slot.depth==='back') assert.ok(geo.FOREGROUND_RECTS.every(f=>geo.overlapArea(b,f)===0), `${room}:${slot.action} is occluded`)
    }
  }
})
test('camera focus resolves a room center through the same world transform', () => {
  const f=geo.fitSceneToViewport(1184,573), r=geo.ROOM_ZONES['식당']
  const q=geo.worldToViewport(f,r.x+r.w/2,r.y+r.h/2)
  const [x,y]=geo.focusOriginFor(f,r,1184,573).split(' ').map(parseFloat)
  assert.ok(Math.abs(x-q.x/1184*100)<0.1)
  assert.ok(Math.abs(y-q.y/573*100)<0.1)
  assert.equal(geo.roomAtWorldPoint(r.x+r.w/2,r.y+r.h/2),'식당')
  assert.equal(geo.roomAtWorldPoint(0,0),null)
})
test('one idle occupant yields one actor with deterministic y-order and scales with the world', () => {
  const mercs=Object.keys(geo.ROOM_ZONES).map((room,i)=>({id:`q${i}`,room,status:'대기중'}))
  const actors=deriveRoomAgents(mercs,new Set())
  assert.equal(new Set(actors.map(a=>a.merc.id)).size,3)
  assert.equal(actors.length,3)
  for(const actor of actors) assert.equal(actor.zIndex,actor.slot.y)
  assert.ok(geo.AGENT_SIZE.height*geo.fitSceneToViewport(1424,773).scale>geo.AGENT_SIZE.height*geo.fitSceneToViewport(800,490).scale)
})
