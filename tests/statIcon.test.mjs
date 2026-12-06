import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = relativePath => readFileSync(path.join(root, relativePath), 'utf8')

test('shared stat amount maps combat stats to project raster icons and accessible names', () => {
  const componentPath = path.join(root, 'src/components/StatAmount.tsx')
  assert.equal(existsSync(componentPath), true, 'StatAmount must own the shared icon-plus-number stat presentation')

  const component = source('src/components/StatAmount.tsx')
  for (const [kind, label, asset] of [
    ['attack', '공격력', 'attack-v1.png'],
    ['trap', '함정해제', 'trap-v1.png'],
    ['survival', '생존율', 'survival-v1.png'],
    ['cooperation', '협조성', 'cooperation-v1.png'],
    ['morale', '사기', 'morale-v1.png'],
  ]) {
    assert.match(component, new RegExp(`import ${kind}Icon from '../assets/UI/stats/${asset.replace('.', '\\.')}'`))
    assert.match(component, new RegExp(`${kind}: \\{ label: '${label}', icon: ${kind}Icon \\}`))
    const assetPath = path.join(root, 'src/assets/UI/stats', asset)
    assert.equal(existsSync(assetPath), true, `${kind} icon asset must exist`)
    assert.ok(statSync(assetPath).size > 8_000, `${kind} icon asset must be a non-placeholder raster`)
  }
  assert.match(component, /aria-label=\{`\$\{stat\.label\} \$\{prefix\}\$\{amount\.toLocaleString\('ko-KR'\)\}`\}/)
})

test('quick-comparison stat values use icons instead of repeated Korean stat labels', () => {
  const merchant = source('src/components/MerchantPanel.tsx')
  const equipment = source('src/components/EquipmentModal.tsx')
  const mercCard = source('src/components/MercCard.tsx')
  const app = source('src/App.tsx')
  const expedition = source('src/components/ExpeditionPanel.tsx')

  assert.match(merchant, /<StatAmount kind="attack" amount=\{item\.atkBonus\} prefix="\+"/)
  assert.match(merchant, /<StatAmount kind="trap" amount=\{item\.trapBonus\} prefix="\+"/)
  assert.match(merchant, /<StatAmount kind="survival" amount=\{item\.survBonus\} prefix="\+"/)
  assert.match(equipment, /<StatAmount kind="attack" amount=\{item\.atkBonus\} prefix="\+"/)
  assert.match(equipment, /<StatAmount kind="trap" amount=\{item\.trapBonus\} prefix="\+"/)
  assert.match(equipment, /<StatAmount kind="survival" amount=\{item\.survBonus\} prefix="\+"/)
  assert.match(mercCard, /<StatAmount kind="power" amount=\{combatPower\(merc\)\}/)
  assert.match(mercCard, /<StatAmount kind="trap" amount=\{merc\.trap_disarm\}/)
  assert.match(app, /<StatAmount kind="attack" amount=\{pendingDrop\.atkBonus\} prefix="\+"/)
  assert.match(app, /<StatAmount kind="cooperation" amount=\{m\.traits\.cooperation\}/)
  assert.match(expedition, /<StatAmount kind="power" amount=\{effPower\(m\)\}/)
  assert.match(expedition, /<StatAmount kind="power" amount=\{partyPower\}/)
})
