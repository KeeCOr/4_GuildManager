import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { importTs } from './helpers/loadTs.mjs'

const helperUrl = new URL('../src/utils/hirePortrait.ts', import.meta.url)
const framesDir = new URL('../src/assets/Character/animation/frames/', import.meta.url)
const RACES = ['인간', '엘프', '드워프', '수인']
const GENDERS = ['남', '여']
const CLASSES = ['전사', '궁수', '도적', '마법사', '성직자']

const parseInset = css => {
  const m = /^inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)$/.exec(css)
  assert.ok(m, `not an inset(): ${css}`)
  const [top, right, bottom, left] = m.slice(1).map(Number)
  return { top, right, bottom, left }
}

const alphaBounds = async file => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * info.channels + 3] === 0) continue
    if (x < minX) minX = x; if (x > maxX) maxX = x
    if (y < minY) minY = y; if (y > maxY) maxY = y
  }
  return { width: info.width, height: info.height, minX, minY, maxX, maxY }
}

test('hire portrait crop keeps every painted pixel of all 4 frames for all 40 identities', async () => {
  const { getHirePortraitViewBox } = await importTs(helperUrl.href, import.meta.url)
  let frames = 0
  for (const race of RACES) for (const gender of GENDERS) for (const cls of CLASSES) {
    const key = `${race}_${gender}_${cls}`
    const view = getHirePortraitViewBox(race, gender, cls)
    assert.notEqual(view, 'none', `${key} has no crop`)
    const inset = parseInset(view)
    for (let i = 0; i < 4; i++) {
      const b = await alphaBounds(fileURLToPath(new URL(`${key}-${i}.webp`, framesDir)))
      assert.ok(b.maxX >= 0, `${key}-${i} is fully transparent`)
      const left = b.width * inset.left / 100, right = b.width * (1 - inset.right / 100)
      const top = b.height * inset.top / 100, bottom = b.height * (1 - inset.bottom / 100)
      assert.ok(b.minX >= left && b.maxX + 1 <= right, `${key}-${i} x ${b.minX}..${b.maxX} outside ${left}..${right}`)
      assert.ok(b.minY >= top && b.maxY + 1 <= bottom, `${key}-${i} y ${b.minY}..${b.maxY} outside ${top}..${bottom}`)
      frames++
    }
  }
  assert.equal(frames, 160)
})

test('hire portrait crop is the validated inset and falls back to none for unknown identity', async () => {
  const { getHirePortraitViewBox } = await importTs(helperUrl.href, import.meta.url)
  assert.equal(getHirePortraitViewBox('드워프', '여', '궁수'), 'inset(31.25% 23.3333% 28.75% 24.1666%)')
  assert.equal(getHirePortraitViewBox('오크', '남', '전사'), 'none')
  assert.equal(getHirePortraitViewBox('인간', '남', '광전사'), 'none')
  assert.equal(getHirePortraitViewBox('', '', ''), 'none')
})
