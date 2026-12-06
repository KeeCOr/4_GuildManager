import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'

const root = fileURLToPath(new URL('../', import.meta.url))
const req = createRequire(new URL('../package.json', import.meta.url))
const h = (...args) => req('react').createElement(...args)

async function components() {
  const esbuild = req('esbuild')
  const out = await esbuild.build({
    stdin: {
      contents: "export { MerchantPanel } from './src/components/MerchantPanel'\nexport { SaveSlotScreen } from './src/components/SaveSlotScreen'\nexport { ExpeditionPanel } from './src/components/ExpeditionPanel'",
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    loader: { '.png': 'dataurl' },
    external: ['react', 'react-dom', 'react/jsx-runtime'],
    logLevel: 'silent',
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', out.outputFiles[0].text)(req, module, module.exports)
  return module.exports
}

async function render(element) {
  return req('react-dom/server').renderToStaticMarkup(element)
}

test('merchant cost uses the project gold icon and an accessible numeric amount', async () => {
  const { MerchantPanel } = await components()
  const html = await render(h(MerchantPanel, {
    merchant: {
      departsAt: Date.now() + 60000,
      stock: [{
        id: 'iron-sword', name: '철검', icon: '⚔', grade: 'C', buyCost: 200,
        powerBonus: 1, atkBonus: 1, trapBonus: 0, survBonus: 0, moraleBonus: 0,
      }],
    },
    gold: 1000,
    guildInventory: [],
    onBuy: () => {},
    onClose: () => {},
  }))

  assert.match(html, /aria-label="금화 240"/)
  assert.match(html, /data:image\/png/)
  assert.doesNotMatch(html, />240G</)
})

test('save slot gold summary uses the project gold icon and an accessible numeric amount', async () => {
  const { SaveSlotScreen } = await components()
  const html = await render(h(SaveSlotScreen, {
    slots: [{
      name: '첫 번째 길드',
      timestamp: Date.now(),
      mercs: [],
      campaignState: { gold: 380, fame: 5 },
      activeQuests: [],
    }],
    onSelectSlot: () => {},
    onClearSlot: () => {},
  }))

  assert.match(html, /aria-label="금화 380"/)
  assert.match(html, /data:image\/png/)
  assert.doesNotMatch(html, /💰 380G/)
})

test('expedition result uses project icons for both gold and crystals', async () => {
  const { ExpeditionPanel } = await components()
  const html = await render(h(ExpeditionPanel, {
    expedition: {
      assignedMercIds: [],
      completesAt: Date.now() - 1,
      npcScores: [100, 90],
      result: { rank: 1, total: 3, goldReward: 520, fameReward: 40, crystalReward: 7, xpReward: 80 },
    },
    mercs: [],
    onClose: () => {},
    onClaim: () => {},
  }))

  assert.match(html, /aria-label="금화 520"/)
  assert.match(html, /aria-label="수정 7"/)
  assert.equal((html.match(/data:image\/png/g) ?? []).length >= 2, true)
  assert.doesNotMatch(html, />520G</)
  assert.doesNotMatch(html, /💎 7/)
  assert.doesNotMatch(html, /<p class="text-xs"[^>]*>금화<\/p>/)
  assert.doesNotMatch(html, /<p class="text-xs"[^>]*>수정<\/p>/)
})

test('main dashboard resource pills keep numeric values and accessible resource names without unit suffixes', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')

  assert.doesNotMatch(app, /id: 'gold', iconSrc: UI_ICONS\.gold, v: `\$\{state\.gold\}G`/)
  assert.match(app, /id: 'gold', iconSrc: UI_ICONS\.gold, v: `\$\{state\.gold\}`, label: `금화 \$\{state\.gold\}`/)
  assert.match(app, /aria-label=\{label\}/)
})

test('recurring action costs use the shared icon amount component', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')

  assert.match(app, /<ResourceAmount kind="gold" amount=\{ARRIVAL_REFRESH_COST\}/)
  assert.match(app, /<ResourceAmount kind="crystal" amount=\{PREMIUM_REFRESH_COST\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{selectedRoomOperation\.nextCost\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{quest\.reward\.gold\} prefix="\+"/)
})

test('resource values in dungeon, roster, arrivals, and timed actions use the shared icon amount component', async () => {
  const [app, dungeon, mercCard] = await Promise.all([
    readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/DungeonPanel.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/MercCard.tsx', import.meta.url), 'utf8'),
  ])

  assert.match(dungeon, /<ResourceAmount kind="gold" amount=\{floorGold\}/)
  assert.match(mercCard, /<ResourceAmount kind="gold" amount=\{MISSION_PAY_PER_DAY\[merc\.grade\] \?\? 15\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{slot\.campaignState\.gold\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{m\.cost\}/)
  assert.match(app, /<ResourceAmount kind="crystal" amount=\{1\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{reviveCost\(m\)\}/)
})

test('remaining cost and reward controls keep resource icons instead of G or emoji suffixes', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')

  assert.match(app, /reward: \{ gold: 100, fame: 0, crystals: 1 \}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{cost\}/)
  assert.match(app, /<ResourceAmount kind="crystal" amount=\{3\} prefix="-"/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{offer\.cost\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{tier\.cost\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{pendingDrop\.buyCost\}/)
})

test('income, compensation, and follow-up reward summaries use resource icons', async () => {
  const [app, followup] = await Promise.all([
    readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ContractFollowupNotice.tsx', import.meta.url), 'utf8'),
  ])

  assert.match(app, /<ResourceAmount kind="gold" amount=\{followupBonusFor\(contractFollowup, quest\.id\)\} prefix="\+"/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{wageCost\} prefix="-"/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{Math\.abs\(net\)\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{MISSION_PAY_PER_DAY\[selectedMercDetail\.grade\] \?\? 4\}/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{selectedMercDetail\.deathCost\}/)
  assert.match(followup, /<ResourceAmount kind="gold" amount=\{r\.paidGold\}/)
  assert.match(followup, /<ResourceAmount kind="gold" amount=\{r\.bonusGold\} prefix="\+"/)
})

test('the dining-room daily income uses the shared gold amount instead of a G suffix', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')

  assert.match(app, /const dailyIncome = room === '식당' \? calcDiningSalesIncome/)
  assert.match(app, /<ResourceAmount kind="gold" amount=\{selectedRoomOperation\.dailyIncome\} prefix="\+"/)
})
