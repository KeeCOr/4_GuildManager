import assert from 'node:assert/strict'
import test from 'node:test'
import { importTs } from './helpers/loadTs.mjs'
const importTsModule = path => importTs(path.href, import.meta.url)

test('deriveRoomAgents excludes pending and non-idle mercenaries', async () => {
  const { deriveRoomAgents } = await importTsModule(new URL('../src/utils/roomAgents.ts', import.meta.url))
  const mercs = [
    { id: 'b', room: '식당', status: '대기중' },
    { id: 'a', room: '훈련소', status: '대기중' },
    { id: 'pending', room: '식당', status: '대기중' },
    { id: 'away', room: '길드마스터룸', status: '파견중' },
  ]

  const agents = deriveRoomAgents(mercs, new Set(['pending']))

  assert.deepEqual(agents.map(agent => agent.merc.id), ['b', 'a'])
})

test('deriveRoomAgents assigns stable room-aware slots independent of input order', async () => {
  const { deriveRoomAgents } = await importTsModule(new URL('../src/utils/roomAgents.ts', import.meta.url))
  const mercs = [
    { id: 'zeta', room: '훈련소', status: '대기중' },
    { id: 'alpha', room: '훈련소', status: '대기중' },
    { id: 'diner', room: '식당', status: '대기중' },
  ]

  const first = deriveRoomAgents(mercs, new Set())
  const second = deriveRoomAgents([...mercs].reverse(), new Set())
  const slotById = (agents) => Object.fromEntries(agents.map(agent => [agent.merc.id, agent.slot.action]))

  assert.deepEqual(slotById(first), slotById(second))
  assert.notEqual(slotById(first).alpha, slotById(first).diner)
})

test('deriveRoomAgents produces deterministic depth, delay, and facing values', async () => {
  const { deriveRoomAgents } = await importTsModule(new URL('../src/utils/roomAgents.ts', import.meta.url))
  const [agent] = deriveRoomAgents([{ id: 'hero-1', room: '길드마스터룸', status: '대기중' }], new Set())

  assert.equal(agent.zIndex, Math.round(agent.slot.y))
  assert.equal(typeof agent.delay, 'number')
  assert.ok(agent.delay <= 0 && agent.delay > -1.6)
  assert.ok(agent.facing === 1 || agent.facing === -1)
})