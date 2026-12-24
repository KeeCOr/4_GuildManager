import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {importTs} from './helpers/loadTs.mjs'

const mod = () => importTs('../src/utils/townBattle.ts', import.meta.url)
const roster = async () => (await importTs('../src/data/mercenaries.ts', import.meta.url)).initialMercenaries.map(m => ({...m}))
const T0 = 1_700_000_000_000
const NONE = new Set()
const IDS = ['m1', 'm2', 'm3']
const json = v => JSON.parse(JSON.stringify(v))

/** Applies an action result to a plain wallet exactly like the App bridge does (reject negatives). */
function apply(r, wallet) {
  assert.equal(r.ok, true, r.message)
  const next = {gold: wallet.gold + r.goldDelta, ore: wallet.ore + r.oreDelta}
  assert.ok(next.gold >= 0 && next.ore >= 0)
  return {town: r.town, wallet: next}
}
const reserve = (mercs, d) => mercs.map(x => d.units.some(u => u.id === x.id) ? {...x, status: '파견중'} : x)
async function winningSeed(m, mercs, town = m.createTownState()) {
  for (let s = 1; s < 500; s++) {
    const r = m.launchTownContract(town, mercs, IDS, NONE, T0, s, 'probe')
    if (m.simulateTownBattle(r.dispatch).outcome === 'win') return s
  }
  throw new Error('no winning seed')
}

test('engine v1 parity: v1 golden fingerprint unchanged, and v2 without supply equals v1', async () => {
  const m = await mod(); const mercs = await roster()
  const v1 = [], v2 = []
  for (let s = 1; s <= 60; s++) {
    const r = m.launchTownContract(m.createTownState(), mercs, IDS, NONE, T0, s, 'g' + s)
    assert.equal(r.dispatch.engineVersion, 2); assert.equal(r.dispatch.supply, null)
    const legacy = {...r.dispatch, engineVersion: 1}; delete legacy.supply
    v1.push(m.simulateTownBattle(legacy)); v2.push(m.simulateTownBattle(r.dispatch))
  }
  // Fingerprint captured from the delivered 1.4.9 engine before this change (39/60 wins).
  assert.equal(createHash('sha256').update(JSON.stringify(v1)).digest('hex'), '35152a308b673e5c835891d7012519f5d8de548da2b38252c7988d97ac1d3a2b')
  assert.deepEqual(v2, v1)
})

test('resource loop: first patrol ore funds both buildings; later patrol ore funds crafting and upgrades', async () => {
  const m = await mod(); let mercs = await roster()
  let town = m.createTownState(); let wallet = {gold: 380, ore: 0}
  const blocked = m.startSiteWork(town, 'depot', wallet, T0)
  assert.equal(blocked.ok, false); assert.match(blocked.message, /마력 광석 부족.*순찰/)
  const seed = await winningSeed(m, mercs)
  const l = m.launchTownContract(town, mercs, IDS, NONE, T0, seed, 'p1'); town = l.town; mercs = reserve(mercs, l.dispatch)
  const s = m.settleTownDispatch(town, mercs, T0 + m.TOWN_CONTRACT_MS)
  town = s.town; wallet = {gold: wallet.gold + s.goldDelta, ore: wallet.ore + s.oreDelta}
  assert.equal(wallet.ore, 2)
  let t = T0 + m.TOWN_CONTRACT_MS
  ;({town, wallet} = apply(m.startSiteWork(town, 'depot', wallet, t), wallet))
  assert.equal(m.startSiteWork(town, 'market', wallet, t).ok, false, 'one shared queue')
  town = m.refreshTown(town, t + m.SITE_BUILD_MS); assert.equal(town.depot, 1); assert.equal(town.job, null)
  ;({town, wallet} = apply(m.startSiteWork(town, 'market', wallet, t + m.SITE_BUILD_MS), wallet))
  town = m.refreshTown(town, t + 2 * m.SITE_BUILD_MS)
  assert.equal(town.market, 1); assert.equal(town.marketStock, m.MARKET_OPENING_STOCK)
  assert.equal(wallet.ore, 0); assert.equal(wallet.gold, 380 + s.goldDelta - 80 - 100)
  const noOre = m.craftSupply(town, 'medkit', wallet); assert.equal(noOre.ok, false); assert.match(noOre.message, /순찰/)
  // Second patrol: +2 ore and market restock (+1, opening stock 1 → 2).
  mercs = mercs.map(x => ({...x, status: '대기중', condition: 100, hp: 100}))
  const l2 = m.launchTownContract(town, mercs, IDS, NONE, t, seed, 'p2'); mercs = reserve(mercs, l2.dispatch)
  const s2 = m.settleTownDispatch(l2.town, mercs, t + m.TOWN_CONTRACT_MS)
  town = s2.town; wallet = {gold: wallet.gold + s2.goldDelta, ore: wallet.ore + s2.oreDelta}
  assert.equal(town.marketStock, 2)
  ;({town, wallet} = apply(m.craftSupply(town, 'medkit', wallet), wallet))
  assert.equal(town.supplies.medkit, 1); assert.equal(wallet.ore, 1)
})

test('market: buy/sell spread is positive at both levels, stock bounds trades, no gold minting', async () => {
  const m = await mod()
  for (const level of [1, 2]) {
    const p = m.MARKET_PRICES[level]; assert.ok(p.buy > p.sell)
    let town = {...m.createTownState(), market: level, marketStock: 1}; let wallet = {gold: 1000, ore: 0}
    for (let i = 0; i < 20; i++) {
      const b = m.tradeOre(town, 'buy', wallet); if (!b.ok) break
      ;({town, wallet} = apply(b, wallet))
      ;({town, wallet} = apply(m.tradeOre(town, 'sell', wallet), wallet))
    }
    assert.equal(wallet.gold, 1000 - 20 * (p.buy - p.sell)); assert.equal(wallet.ore, 0)
    town = {...town, marketStock: 0}
    assert.equal(m.tradeOre(town, 'buy', wallet).ok, false)
    town = {...town, marketStock: p.cap}
    assert.equal(m.tradeOre(town, 'sell', {gold: 0, ore: 9}).ok, false, 'full stall rejects sales')
    assert.equal(m.tradeOre({...town, marketStock: 0}, 'buy', {gold: p.buy - 1, ore: 0}).ok, false)
  }
  assert.equal(m.MARKET_PRICES[1].cap, 3); assert.equal(m.MARKET_PRICES[2].cap, 5)
  assert.equal(m.tradeOre(m.createTownState(), 'buy', {gold: 999, ore: 0}).ok, false, 'needs a market')
})

test('craft caps inventory and selection requires stock', async () => {
  const m = await mod(); let town = {...m.createTownState(), depot: 1}; let wallet = {gold: 999, ore: 99}
  for (let i = 0; i < m.SUPPLY_STOCK_CAP; i++) ({town, wallet} = apply(m.craftSupply(town, 'guard', wallet), wallet))
  assert.equal(m.craftSupply(town, 'guard', wallet).ok, false)
  assert.equal(wallet.gold, 999 - 3 * m.SUPPLY_CRAFT_GOLD); assert.equal(wallet.ore, 99 - 3 * m.SUPPLY_CRAFT_ORE)
  assert.equal(m.selectSupply(town, 'medkit').ok, false)
  assert.equal(m.selectSupply(town, 'guard').town.selectedSupply, 'guard')
  assert.equal(m.craftSupply(m.createTownState(), 'medkit', wallet).ok, false, 'needs a depot')
})

test('medkit heals the lowest ally below 40% exactly once; guard kit raises defense; both change real outcomes', async () => {
  const m = await mod(); const mercs = (await roster()).slice(0, 3)
  const units = [...mercs.map(x => m.snapshotMerc(x, false)), ...m.TOWN_ENEMIES]
  let plain = 0, med = 0, guard = 0, medUsed = 0
  for (let s = 1; s <= 150; s++) {
    const a = m.simulateTownBattle({units, seed: s})
    const b = m.simulateTownBattle({units, seed: s, supply: {kind: 'medkit', level: 1, amount: 30}})
    const c = m.simulateTownBattle({units, seed: s, supply: {kind: 'guard', level: 1, amount: 4}})
    plain += a.outcome === 'win'; med += b.outcome === 'win'; guard += c.outcome === 'win'
    const uses = b.events.filter(e => e.type === 'supply')
    assert.ok(uses.length <= 1)
    if (uses.length) {
      medUsed++
      const e = uses[0]; const u = units.find(x => x.id === e.target)
      assert.ok(e.hpAfter - e.amount < u.maxHp * 0.4 && e.hpAfter - e.amount > 0); assert.ok(e.amount <= 30 && e.hpAfter <= u.maxHp)
    } else assert.deepEqual(b, a, 'an unused medkit changes nothing')
    assert.equal(c.events[0].type, 'supply'); assert.equal(c.events[0].reason, 'guard_kit')
    // HP accumulation stays exact with supply events.
    const hp = Object.fromEntries(units.map(u => [u.id, u.hp]))
    for (const e of b.events) if (e.target && e.hpAfter !== null) { hp[e.target] = Math.max(0, hp[e.target] + (e.type === 'attack' ? -e.amount : e.amount)); assert.equal(hp[e.target], e.hpAfter) }
    assert.deepEqual(hp, b.finalHp)
  }
  assert.ok(medUsed > 0)
  assert.ok(med > plain, `medkit ${med} vs ${plain}`); assert.ok(guard > plain, `guard ${guard} vs ${plain}`)
  let l2 = 0
  for (let s = 1; s <= 150; s++) l2 += m.simulateTownBattle({units, seed: s, supply: {kind: 'guard', level: 2, amount: 6}}).outcome === 'win'
  assert.ok(l2 >= guard, 'level-2 guard kit is at least as strong')
})

test('supply consumed only on accepted launch, snapshot frozen against later prep, no refund on return', async () => {
  const m = await mod(); let mercs = await roster()
  let town = {...m.createTownState(), depot: 1, supplies: {medkit: 1, guard: 0}, selectedSupply: 'medkit'}
  for (const bad of [['m1'], ['m1', 'm1'], ['m1', 'zz']]) {
    assert.equal(m.launchTownContract(town, mercs, bad, NONE, T0, 1, 'x').ok, false)
  }
  assert.equal(m.launchTownContract(town, mercs, IDS, new Set(['m2']), T0, 1, 'x').ok, false)
  assert.equal(town.supplies.medkit, 1, 'invalid launches consumed nothing')
  const r = m.launchTownContract(town, mercs, IDS, NONE, T0, 11, 'd1')
  assert.deepEqual(r.dispatch.supply, {kind: 'medkit', level: 1, amount: 30})
  assert.equal(r.town.supplies.medkit, 0); assert.equal(r.town.selectedSupply, 'none')
  assert.equal(m.launchTownContract(r.town, mercs, ['m4', 'm5'], NONE, T0, 1, 'y').ok, false, 'second launch rejected')
  const before = m.simulateTownBattle(r.dispatch)
  // Later preparation: upgrade depot, craft more, change selection — the in-flight battle must not move.
  let later = {...r.town, depot: 2, supplies: {medkit: 3, guard: 3}, selectedSupply: 'guard'}
  assert.deepEqual(m.simulateTownBattle(later.dispatch), before); assert.equal(later.dispatch.supply.level, 1)
  mercs = reserve(mercs, r.dispatch)
  const s = m.settleTownDispatch(later, mercs, T0 + m.TOWN_CONTRACT_MS)
  assert.deepEqual(s.result, before)
  assert.equal(s.town.supplies.medkit, 3, 'no refund on return'); assert.ok(s.receipt.lines.some(l => l.includes('응급 약낭')))
  // Level-2 depot launches carry level-2 strength.
  const l2 = m.launchTownContract({...m.createTownState(), depot: 2, supplies: {medkit: 0, guard: 1}, selectedSupply: 'guard'}, await roster(), IDS, NONE, T0, 1, 'z')
  assert.deepEqual(l2.dispatch.supply, {kind: 'guard', level: 2, amount: 6})
})

test('shared queue: cancel refunds exactly once, upgrades keep level-1 services, smithy shares the queue', async () => {
  const m = await mod(); let town = {...m.createTownState(), depot: 1}; let wallet = {gold: 1000, ore: 10}
  ;({town, wallet} = apply(m.startSiteWork(town, 'depot', wallet, T0), wallet))
  assert.equal(town.job.targetLevel, 2); assert.equal(wallet.gold, 850); assert.equal(wallet.ore, 7)
  assert.equal(m.startSmithyBuild(town, wallet.gold, T0).ok, false)
  assert.equal(m.startSiteWork(town, 'market', wallet, T0).ok, false)
  ;({town, wallet} = apply(m.craftSupply(town, 'medkit', wallet), wallet)) // level-1 service during upgrade
  const c = m.cancelConstruction(town, T0 + 1000); ({town, wallet} = apply(c, wallet))
  assert.equal(wallet.gold, 1000 - m.SUPPLY_CRAFT_GOLD); assert.equal(wallet.ore, 10 - m.SUPPLY_CRAFT_ORE)
  assert.equal(m.cancelConstruction(town, T0 + 2000).ok, false, 'second cancel refunds nothing')
  assert.equal(town.depot, 1)
  ;({town, wallet} = apply(m.startSmithyBuild(town, wallet.gold, T0), wallet))
  assert.equal(m.startSiteWork(town, 'market', wallet, T0).ok, false, 'smithy occupies the queue')
  const sc = m.cancelConstruction(town, T0 + 10); assert.equal(sc.goldDelta, m.SMITHY_BUILD_COST); assert.equal(sc.oreDelta, 0)
  ;({town, wallet} = apply(sc, wallet))
  ;({town, wallet} = apply(m.startSiteWork(town, 'depot', wallet, T0), wallet))
  assert.equal(m.cancelConstruction(town, T0 + m.SITE_BUILD_MS).ok, false, 'finished work cannot be cancelled')
  town = m.refreshTown(town, T0 + m.SITE_BUILD_MS); assert.equal(town.depot, 2)
  assert.equal(m.startSiteWork(town, 'depot', wallet, T0).ok, false, 'max level')
  for (const site of ['depot', 'market']) {
    assert.deepEqual(m.SITE_COSTS[site][2], {gold: 150, ore: 3})
  }
  assert.deepEqual(m.SITE_COSTS.depot[1], {gold: 80, ore: 1}); assert.deepEqual(m.SITE_COSTS.market[1], {gold: 100, ore: 1})
  assert.equal(m.SITE_BUILD_MS, 60_000)
})

test('v1 save migrates: active v1 dispatch and replay keep engine v1 and identical outcomes', async () => {
  const m = await mod(); const mercs = await roster()
  const r = m.launchTownContract(m.createTownState(), mercs, IDS, NONE, T0, 21, 'old-live')
  const v1Dispatch = {...json(r.dispatch), engineVersion: 1}; delete v1Dispatch.supply
  const replay = {...v1Dispatch, dispatchId: 'old-done', seed: 7}
  const v1Save = {version: 1, smithy: {status: 'ready', startedAt: T0, completesAt: T0}, forgeCharges: 1, dispatch: v1Dispatch,
    history: [{dispatchId: 'old-done', outcome: 'win', settledAt: T0, instant: false, goldDelta: 132, fameDelta: 3, oreDelta: 2, lines: ['ok'], replay}], log: ['legacy']}
  const expectLive = m.simulateTownBattle(v1Dispatch), expectReplay = m.simulateTownBattle(replay)
  const {town, droppedMercIds} = m.normalizeTownState(json(v1Save), T0 + 1000)
  assert.deepEqual(droppedMercIds, [])
  assert.equal(town.version, 2); assert.equal(town.forgeCharges, 1); assert.equal(town.smithy.status, 'ready')
  assert.equal(town.depot, 0); assert.equal(town.market, 0); assert.equal(town.job, null); assert.deepEqual(town.supplies, {medkit: 0, guard: 0})
  assert.equal(town.dispatch.engineVersion, 1); assert.ok(!('supply' in town.dispatch))
  assert.deepEqual(town.dispatch, v1Dispatch)
  assert.deepEqual(m.simulateTownBattle(town.dispatch), expectLive)
  assert.deepEqual(m.simulateTownBattle(town.history[0].replay), expectReplay)
  const s = m.settleTownDispatch(town, reserve(mercs, v1Dispatch), T0 + m.TOWN_CONTRACT_MS)
  assert.deepEqual(s.result, expectLive); assert.ok(!s.receipt.lines.some(l => l.includes('🧰')))
  // A v1 dispatch claiming a supply is ignored, never applied.
  const sneaky = m.normalizeTownState(json({...v1Save, dispatch: {...v1Dispatch, supply: {kind: 'guard', level: 2, amount: 6}}}), T0)
  assert.ok(!('supply' in sneaky.town.dispatch)); assert.deepEqual(m.simulateTownBattle(sneaky.town.dispatch), expectLive)
})

test('v2 save round-trips; tampered supply/job/stock fall back to bounded safe defaults', async () => {
  const m = await mod(); const mercs = await roster()
  const base = {...m.createTownState(), depot: 2, market: 1, marketStock: 2, supplies: {medkit: 2, guard: 1}, selectedSupply: 'guard',
    smithy: {status: 'ready', startedAt: T0, completesAt: T0}}
  const r = m.launchTownContract(base, mercs, IDS, NONE, T0, 5, 'v2-live')
  const town = {...r.town, job: {site: 'market', targetLevel: 2, startedAt: T0, completesAt: T0 + m.SITE_BUILD_MS, paidGold: 150, paidOre: 3}}
  const rt = m.normalizeTownState(json(town), T0 + 1000)
  assert.deepEqual(rt.town, town); assert.deepEqual(rt.droppedMercIds, [])
  const badSupply = m.normalizeTownState(json({...town, dispatch: {...town.dispatch, supply: {kind: 'guard', level: 2, amount: 60}}}), T0)
  assert.equal(badSupply.town.dispatch, null); assert.deepEqual(badSupply.droppedMercIds, IDS)
  const badJob = m.normalizeTownState(json({...town, job: {...town.job, paidGold: 9999}}), T0).town
  assert.equal(badJob.job, null, 'inflated refund rejected')
  const wrongStep = m.normalizeTownState(json({...town, job: {...town.job, site: 'depot'}}), T0).town
  assert.equal(wrongStep.job, null, 'depot is already level 2')
  const junk = m.normalizeTownState({...json(town), depot: 7, market: 'x', marketStock: 999, supplies: {medkit: 1e9, guard: -5}, selectedSupply: 'potion'}, T0).town
  assert.equal(junk.depot, 0); assert.equal(junk.market, 0); assert.equal(junk.marketStock, 0)
  assert.deepEqual(junk.supplies, {medkit: m.SUPPLY_STOCK_CAP, guard: 0}); assert.equal(junk.selectedSupply, 'none')
  const both = m.normalizeTownState(json({...town, smithy: {status: 'building', startedAt: T0, completesAt: T0 + m.SMITHY_BUILD_MS}}), T0).town
  assert.equal(both.job, null, 'never two jobs in the shared queue')
  const offline = m.normalizeTownState(json(town), T0 + m.SITE_BUILD_MS + 5).town
  assert.equal(offline.market, 2); assert.equal(offline.job, null, 'offline construction completes on load')
  assert.deepEqual(m.normalizeTownState({version: 99}, T0).town, m.createTownState())
})

test('settlement restocks the market exactly once; replay/reload never restock or re-pay', async () => {
  const m = await mod(); let mercs = await roster()
  const town0 = {...m.createTownState(), market: 1, marketStock: 1}
  const r = m.launchTownContract(town0, mercs, IDS, NONE, T0, 3, 'once'); mercs = reserve(mercs, r.dispatch)
  const s = m.settleTownDispatch(r.town, mercs, T0 + m.TOWN_CONTRACT_MS)
  assert.equal(s.town.marketStock, 2); assert.ok(s.receipt.lines.some(l => l.includes('장터')))
  assert.equal(m.settleTownDispatch(s.town, mercs, T0 + 2 * m.TOWN_CONTRACT_MS), null)
  m.simulateTownBattle(s.town.history[0].replay)
  const reloaded = m.normalizeTownState(json({...s.town, dispatch: r.dispatch}), T0 + 3 * m.TOWN_CONTRACT_MS).town
  assert.equal(reloaded.dispatch, null); assert.equal(reloaded.marketStock, 2)
  const full = m.settleTownDispatch({...r.town, marketStock: 3}, mercs, T0 + m.TOWN_CONTRACT_MS)
  assert.equal(full.town.marketStock, 3, 'restock never exceeds the cap')
  const noMarket = m.settleTownDispatch({...r.town, market: 0, marketStock: 0}, mercs, T0 + m.TOWN_CONTRACT_MS)
  assert.equal(noMarket.town.marketStock, 0)
})

test('town panel renders plots, costs, ore hint and frozen supply in player language', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const req = createRequire(new URL('../package.json', import.meta.url))
  const out = await req('esbuild').build({
    stdin: {contents: "export { TownPanel } from './src/components/TownPanel'\nexport { describeBattleEvent } from './src/components/BattleViewer'", resolveDir: root, loader: 'ts'},
    bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', loader: {'.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl'},
    external: ['react', 'react-dom', 'react/jsx-runtime'], logLevel: 'silent',
  })
  const module = {exports: {}}
  new Function('require', 'module', 'exports', out.outputFiles[0].text)(req, module, module.exports)
  const {TownPanel, describeBattleEvent} = module.exports
  const m = await mod(); const mercs = await roster()
  const h = req('react').createElement
  const noop = () => {}
  const props = {mercs, deployedIds: new Set(), crystals: 0, now: T0, onClose: noop, onBuild: noop, onCancelBuild: noop, onForge: noop, onSiteWork: noop, onCraft: noop, onSelectSupply: noop, onTrade: noop, onLaunch: noop, onInstant: noop, onWatch: noop}
  const html = req('react-dom/server').renderToStaticMarkup(h(TownPanel, {...props, town: m.createTownState(), gold: 380, ore: 0}))
  for (const s of ['빈 부지 · 보급창', '빈 부지 · 장터', '마력 광석이 1개 부족합니다', '보급로 순찰 성공 시', 'data-testid="depot-build"', '마력 광석 0']) assert.ok(html.includes(s), s)
  assert.doesNotMatch(html.replace(/data:[^"]+/g, ''), /seed|engine|debug|undefined|NaN/i)
  const r = m.launchTownContract({...m.createTownState(), depot: 1, market: 2, marketStock: 5, supplies: {medkit: 1, guard: 0}, selectedSupply: 'medkit'}, mercs, IDS, NONE, T0, 2, 'ui')
  const busy = {...r.town, job: {site: 'depot', targetLevel: 2, startedAt: T0, completesAt: T0 + m.SITE_BUILD_MS, paidGold: 150, paidOre: 3}}
  const html2 = req('react-dom/server').renderToStaticMarkup(h(TownPanel, {...props, town: busy, gold: 500, ore: 4}))
  for (const s of ['휴대 보급: 응급 약낭 1단계', '공사 중: 보급창 2단계 증축', '1단계 기능은 그대로', '진열대가 가득 차', '광석 재고 5/5']) assert.ok(html2.includes(s), s)
  const units = r.dispatch.units
  assert.match(describeBattleEvent({seq: 1, round: 2, type: 'supply', actor: 'medkit', target: 'm1', amount: 30, hpAfter: 50, reason: 'medkit_below_40'}, units), /응급 약낭.*\+30/)
  assert.match(describeBattleEvent({seq: 0, round: 0, type: 'supply', actor: 'guard', target: null, amount: 4, hpAfter: null, reason: 'guard_kit'}, units), /방어 \+4/)
})

test('App routes every town action through one guarded gold+ore bridge and keeps one settlement path', async () => {
  const src = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.equal((src.match(/settleTownDispatch\(/g) || []).length, 1)
  assert.match(src, /townWalletRef\.current = \{ gold: wallet\.gold \+ r\.goldDelta, ore: wallet\.ore \+ r\.oreDelta \}/)
  assert.match(src, /wallet\.gold \+ r\.goldDelta < 0 \|\| wallet\.ore \+ r\.oreDelta < 0/)
  for (const fn of ['startSiteWork', 'craftSupply', 'selectSupply', 'tradeOre', 'cancelConstruction', 'startSmithyBuild', 'buyForge']) assert.match(src, new RegExp(`runTownAction\\([^\\n]*${fn}\\(`), fn)
  assert.doesNotMatch(src, /applyTownAction/)
})
