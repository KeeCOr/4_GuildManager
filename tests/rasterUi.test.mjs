import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { importTs } from './helpers/loadTs.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const req = createRequire(new URL('../package.json', import.meta.url))

// Bundles real component source (images as data URLs) into CJS so ReactDOMServer can render actual markup.
let bundled
async function components() {
  if (bundled) return bundled
  const esbuild = req('esbuild')
  const out = await esbuild.build({
    stdin: { contents: "export { MercAvatar } from './src/components/MercAvatar'\nexport { StatRadar } from './src/components/StatRadar'", resolveDir: root, loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic',
    loader: { '.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl' },
    external: ['react', 'react-dom', 'react/jsx-runtime'], logLevel: 'silent',
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', out.outputFiles[0].text)(req, module, module.exports)
  bundled = module.exports
  return bundled
}

async function render(el) {
  const { renderToStaticMarkup } = req('react-dom/server')
  return renderToStaticMarkup(el)
}
const h = (...a) => req('react').createElement(...a)

const merc = (over = {}) => ({
  id: 'm-1', name: '테스트', race: '인간', class: '전사', grade: 'B', element: '불', status: '대기중',
  traits: { gender: '남' }, stats: { 공격력: 80, 함정해제: 50, 생존율: 70, 협조성: 40 }, ...over,
})

test('avatar renders raster images and no SVG for every grade, ghost state and size', async () => {
  const { MercAvatar } = await components()
  for (const grade of ['S', 'A', 'B', 'C', 'D']) {
    for (const status of ['대기중', '영혼']) {
      for (const size of [30, 36, 56, 72]) {
        const html = await render(h(MercAvatar, { m: merc({ grade, status }), size }))
        assert.doesNotMatch(html, /<svg|<image|svg\+xml/i)
        const imgs = html.match(/<img /g) ?? []
        assert.equal(imgs.length, 2, 'portrait + frame')
        assert.match(html, /data:image\/webp/)
        assert.match(html, /data:image\/png/)
        assert.match(html, new RegExp(`${grade}등급`), 'grade readable, not colour only')
        assert.match(html, /전사/)
        assert.match(html, new RegExp(`width:${size}px;height:${size}px`))
        assert.equal(/영혼/.test(html), status === '영혼')
      }
    }
  }
})

test('avatar with missing sprite stays intelligible with class text and the frame image', async () => {
  const { MercAvatar } = await components()
  const html = await render(h(MercAvatar, { m: merc({ race: '없는종족', class: '마법사' }), size: 44 }))
  assert.doesNotMatch(html, /<svg|data:image\/webp/i)
  assert.match(html, /data:image\/png/)
  assert.match(html, />마법사</)
})

test('stat radar renders without SVG and keeps exact numeric values across changed input', async () => {
  const { StatRadar } = await components()
  for (const stats of [{ 공격력: 80, 함정해제: 50, 생존율: 70, 협조성: 40 }, { 공격력: 0, 함정해제: 135, 생존율: -5, 협조성: 99 }]) {
    const html = await render(h(StatRadar, { mercenary: merc({ stats }) }))
    assert.doesNotMatch(html, /<svg|svg\+xml/i)
    for (const [k, v] of Object.entries(stats)) assert.match(html, new RegExp(`<span>${k}</span><span>${v}</span>`))
    assert.match(html, /gm-slot-frame/, 'frame placeholder visible before the raster is painted')
  }
})

test('radar geometry keeps axis order and clamps only the graphic scale', async () => {
  const { radarPoints, RADAR_AXES } = await importTs('../src/utils/radarGeometry.ts', import.meta.url)
  assert.deepEqual(RADAR_AXES, ['공격력', '함정해제', '생존율', '협조성'])
  const pts = radarPoints({ 공격력: 100, 함정해제: 150, 생존율: 50, 협조성: -20 }, 100, 100, 80)
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`)
  near(pts[0].x, 100); near(pts[0].y, 20)   // attack top
  near(pts[1].x, 180); near(pts[1].y, 100)  // trap right, clamped at 100
  near(pts[2].x, 100); near(pts[2].y, 140)  // survival bottom, half
  near(pts[3].x, 100); near(pts[3].y, 100)  // cooperation left, clamped at 0
  assert.deepEqual(pts.map(p => p.value), [100, 150, 50, -20])
})

test('radar painter returns null instead of throwing when canvas is unavailable', async () => {
  const { paintRadarPng } = await importTs('../src/utils/radarGeometry.ts', import.meta.url)
  assert.equal(paintRadarPng({ 공격력: 1, 함정해제: 2, 생존율: 3, 협조성: 4 }, null), null)
})
