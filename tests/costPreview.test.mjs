import assert from 'node:assert/strict'
import test from 'node:test'
import { importTs } from './helpers/loadTs.mjs'

const mod = () => importTs('../src/utils/costPreview.ts', import.meta.url)
const bonus = () => importTs('../src/utils/specialBonus.ts', import.meta.url)
const merc = (over) => ({ id: 'a', name: 'A', status: '대기중', condition: 50, loyalty: 50, morale: 70, hp: 100, favorability: 50, ...over })

async function offer() {
  const { createSpecialBonusOffer } = await bonus()
  return createSpecialBonusOffer({ questId: 'q', questName: 'Q', rewardGold: 100, conditionDrain: 20, participantIds: ['a', 'b', 'c', 'dead'], notableReasons: ['강적'] })
}

test('bonus preview shows capped before/after condition for paid and withheld choices', async () => {
  const { previewSpecialBonus } = await mod()
  const o = await offer()
  const rows = previewSpecialBonus(o, [merc({ id: 'a', condition: 98 }), merc({ id: 'b', condition: 2 })])
  const a = rows.find(r => r.id === 'a')
  const b = rows.find(r => r.id === 'b')
  assert.deepEqual([a.before, a.paidAfter], [98, 100])
  assert.equal(b.withheldAfter, 0)
})

test('bonus preview flags injured participants as still injured and low condition as dispatch blocked', async () => {
  const { previewSpecialBonus, DISPATCH_MIN_CONDITION } = await mod()
  const o = await offer()
  const rows = previewSpecialBonus(o, [merc({ id: 'a', status: '부상', condition: 70 }), merc({ id: 'b', condition: 9 }), merc({ id: 'c', condition: 40 })])
  const byId = Object.fromEntries(rows.map(r => [r.id, r]))
  assert.equal(byId.a.injured, true)
  assert.equal(byId.a.paidBlocked, true)
  assert.equal(byId.b.withheldAfter < DISPATCH_MIN_CONDITION, true)
  assert.equal(byId.b.withheldBlocked, true)
  assert.equal(byId.c.paidBlocked, false)
})

test('bonus preview skips souls and missing mercs and handles zero survivors', async () => {
  const { previewSpecialBonus } = await mod()
  const o = await offer()
  assert.deepEqual(previewSpecialBonus(o, [merc({ id: 'dead', status: '영혼' })]), [])
  assert.deepEqual(previewSpecialBonus(o, []), [])
})

test('bonus preview stats match the applied decision exactly', async () => {
  const { previewSpecialBonus } = await mod()
  const { applySpecialBonusStats } = await bonus()
  const o = await offer()
  const m = merc({ id: 'a', condition: 33 })
  const [row] = previewSpecialBonus(o, [m])
  assert.equal(row.paidAfter, applySpecialBonusStats(m, o, true).condition)
  assert.equal(row.withheldAfter, applySpecialBonusStats(m, o, false).condition)
})

test('injury recovery explains the 60 threshold and real-day recovery from the infirmary', async () => {
  const { previewInjuryRecovery, INJURY_RECOVERY_THRESHOLD, condRecovery } = await mod()
  assert.equal(INJURY_RECOVERY_THRESHOLD, 60)
  assert.deepEqual([0, 1, 2, 3, 4].map(condRecovery), [0, 8, 15, 25, 40])
  assert.deepEqual(previewInjuryRecovery(10, 0), { threshold: 60, perDay: 1, daysNeeded: 50 })
  assert.deepEqual(previewInjuryRecovery(10, 2), { threshold: 60, perDay: 13, daysNeeded: 4 })
  // already above threshold still waits for the next real-day rollover
  assert.deepEqual(previewInjuryRecovery(75, 1), { threshold: 60, perDay: 6, daysNeeded: 1 })
})

test('revive preview states injured HP10 / condition10 and favorability -20 floored at 0', async () => {
  const { previewRevive, REVIVE_RESULT } = await mod()
  assert.deepEqual(REVIVE_RESULT, { status: '부상', hp: 10, condition: 10, favorabilityLoss: 20 })
  assert.equal(previewRevive(merc({ favorability: 50 }), 1).favorabilityAfter, 30)
  assert.equal(previewRevive(merc({ favorability: 5 }), 1).favorabilityAfter, 0)
  assert.equal(previewRevive(merc({}), 1).recovery.daysNeeded, 9)
})

test('legacy saves without a bonus queue restore as empty and malformed entries are dropped', async () => {
  const { restorePendingBonusOffers } = await bonus()
  const o = await offer()
  assert.deepEqual(restorePendingBonusOffers(undefined), [])
  assert.deepEqual(restorePendingBonusOffers('x'), [])
  assert.deepEqual(restorePendingBonusOffers([o, null, { id: 1 }]), [o])
})

test('App uses the shared helpers instead of duplicating cost arithmetic', async () => {
  const { readFile } = await import('node:fs/promises')
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.match(app, /previewSpecialBonus\(offer, mercs\)/)
  assert.match(app, /previewInjuryRecovery\(/)
  assert.match(app, /previewRevive\(/)
  assert.match(app, /REVIVE_RESULT\.hp/)
  assert.doesNotMatch(app, /const condRecovery\s*=/)
})

test('browser title reports the actual package version', async () => {
  const { readFile } = await import('node:fs/promises')
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.match(html, new RegExp(`<title>Medieval Mercenary Manager v${pkg.version.replace(/\./g, '\\.')}</title>`))
})
