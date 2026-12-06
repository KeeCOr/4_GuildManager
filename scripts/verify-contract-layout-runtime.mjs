import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const runId = `run-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`
const artifactsRoot = process.env.GM_LAYOUT_ARTIFACT_DIR
  ? path.resolve(process.env.GM_LAYOUT_ARTIFACT_DIR)
  : path.join(root, 'runtime-evidence', 'contract-layout-runs')
const artifacts = path.join(artifactsRoot, runId)
const agentBrowser = process.env.AGENT_BROWSER_BIN
  || (process.platform === 'win32' ? 'agent-browser.cmd' : 'agent-browser')
const session = `gm-contract-layout-runtime-${process.pid}-${Date.now()}`
const summary = {
  generatedAt: new Date().toISOString(),
  session,
  viewport: {},
  focus: {},
  screenshots: [],
  errors: [],
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

function declaredEsbuildBinding() {
  const packageName = `@esbuild/${process.platform}-${process.arch}`
  const binaryName = process.platform === 'win32' ? 'esbuild.exe' : path.join('bin', 'esbuild')
  return path.join(root, 'node_modules', ...packageName.split('/'), binaryName)
}

function samePath(left, right) {
  const normalizedLeft = path.resolve(left)
  const normalizedRight = path.resolve(right)
  return process.platform === 'win32'
    ? normalizedLeft.toLowerCase() === normalizedRight.toLowerCase()
    : normalizedLeft === normalizedRight
}

function requireProjectEsbuild() {
  const expectedPath = declaredEsbuildBinding()
  const configuredPath = process.env.ESBUILD_BINARY_PATH?.trim()
  if (configuredPath && !samePath(configuredPath, expectedPath)) {
    throw new Error([
      "Contract-layout runtime verification ESBUILD_BINARY_PATH must resolve to this project's declared node_modules binding.",
      `Expected ${JSON.stringify(expectedPath)}; received ${JSON.stringify(path.resolve(configuredPath))}.`,
      'Default npm test intentionally does not invoke browser runtime QA.',
    ].join(' '))
  }
  if (!existsSync(expectedPath) || !statSync(expectedPath).isFile()) {
    throw new Error([
      'Contract-layout runtime verification could not find the local declared node_modules esbuild binding.',
      `Expected ${JSON.stringify(expectedPath)}.`,
      'Run npm ci from this project root before the opt-in runtime command.',
      'Default npm test intentionally does not invoke browser runtime QA.',
    ].join(' '))
  }
  return expectedPath
}

const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex')

async function runAgent(args, { allowFailure = false } = {}) {
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.env.ComSpec, ['/d', '/c', agentBrowser, ...args], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = value => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      resolve(value)
    }
    const timeout = setTimeout(() => {
      child.kill('SIGKILL')
      finish({ error: new Error('agent-browser command timed out'), status: null, stdout, stderr })
    }, 90_000)
    child.stdout.on('data', chunk => { stdout += String(chunk) })
    child.stderr.on('data', chunk => { stderr += String(chunk) })
    child.once('error', error => finish({ error, status: null, stdout, stderr }))
    child.once('exit', (status, signal) => {
      setTimeout(() => finish({ status, signal, stdout, stderr }), 25)
    })
  })
  if (allowFailure) return result
  if (result.error || result.status !== 0) {
    throw new Error(`agent-browser failed (${args.join(' ')}): ${result.error?.message || result.stderr || result.stdout}`)
  }
  return String(result.stdout || '').trim()
}

async function requireAgentBrowser() {
  const probe = await runAgent(['--help'], { allowFailure: true })
  if (!probe.error && probe.status === 0) return
  const detail = String(probe.error?.message || probe.stderr || probe.stdout || 'no command output').trim()
  throw new Error([
    'Contract-layout runtime verification requires an available agent-browser CLI.',
    `Tried ${JSON.stringify(agentBrowser)}.`,
    'Default npm test intentionally does not require browser tooling.',
    'Provide AGENT_BROWSER_BIN pointing to a runnable agent-browser command (or install/provide that CLI), then run npm run test:contract-layout-runtime.',
    `CLI detail: ${detail}`,
  ].join(' '))
}

async function openMutedBrowser(url) {
  const args = ['--session', session, '--args', '--mute-audio,--autoplay-policy=user-gesture-required', 'open', url]
  let result = await runAgent(args, { allowFailure: true })
  const firstDetail = String(result.error?.message || result.stderr || result.stdout || '')
  if ((result.error || result.status !== 0) && firstDetail.includes('net::ERR_ABORTED')) {
    await pause(250)
    result = await runAgent(args, { allowFailure: true })
  }
  if (result.error || result.status !== 0) {
    throw new Error(`agent-browser failed (${args.join(' ')}): ${result.error?.message || result.stderr || result.stdout}`)
  }
  return String(result.stdout || '').trim()
}

function parseAgentJson(output) {
  const lines = output.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    try {
      const parsed = JSON.parse(lines[index])
      return typeof parsed === 'string' ? JSON.parse(parsed) : parsed
    } catch {
      // Continue past CLI status output until the last JSON value is found.
    }
  }
  throw new Error(`agent-browser eval returned no JSON: ${output}`)
}

async function evaluate(script) {
  const encoded = Buffer.from(script, 'utf8').toString('base64')
  return parseAgentJson(await runAgent(['--session', session, 'eval', '-b', encoded]))
}

async function waitFor(description, predicate, timeoutMs = 12_000) {
  const deadline = Date.now() + timeoutMs
  let last = null
  while (Date.now() < deadline) {
    last = await evaluate(`(() => JSON.stringify({ ready: Boolean(${predicate}) }))()`)
    if (last.ready) return
    await pause(100)
  }
  const diagnostics = await evaluate(`(() => JSON.stringify({
    text: document.body.innerText.slice(0, 2400),
    buttons: [...document.querySelectorAll('button')].map(button => button.innerText).filter(Boolean).slice(0, 40),
    roleButtons: [...document.querySelectorAll('[role="button"]')].map(control => control.innerText).filter(Boolean).slice(0, 40),
  }))()`)
  throw new Error(`Timed out waiting for ${description}; last state: ${JSON.stringify(last)}; diagnostics: ${JSON.stringify(diagnostics)}`)
}

async function findOpenPort() {
  const listener = net.createServer()
  await new Promise((resolve, reject) => {
    listener.once('error', reject)
    listener.listen(0, '127.0.0.1', resolve)
  })
  const address = listener.address()
  assert.ok(address && typeof address !== 'string', 'runtime test must reserve a TCP port')
  const port = address.port
  await new Promise(resolve => listener.close(resolve))
  return port
}

async function waitForServer(url, output) {
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // Vite is still starting.
    }
    await pause(100)
  }
  throw new Error(`Timed out waiting for Vite at ${url}\n${output.join('')}`)
}

async function clickButton(description, predicate) {
  const result = await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('button')]
    const target = buttons.find(button => ${predicate})
    if (!target) return JSON.stringify({ found: false, buttons: buttons.map(button => button.innerText).filter(Boolean).slice(0, 40) })
    target.click()
    return JSON.stringify({ found: true, text: target.innerText })
  })()`)
  assert.equal(result.found, true, `${description} button was not rendered: ${JSON.stringify(result.buttons)}`)
}

async function clickInteractive(description, predicate) {
  const result = await evaluate(`(() => {
    const controls = [...document.querySelectorAll('button, [role="button"]')]
    const target = controls.find(control => ${predicate})
    if (!target) return JSON.stringify({ found: false, controls: controls.map(control => control.innerText).filter(Boolean).slice(0, 40) })
    target.click()
    return JSON.stringify({ found: true, text: target.innerText })
  })()`)
  assert.equal(result.found, true, `${description} control was not rendered: ${JSON.stringify(result.controls)}`)
}

async function chooseKaigang() {
  const result = await evaluate(`(() => {
    const select = document.querySelector('select[aria-label="학습 편성 용병"]')
    if (!select) return JSON.stringify({ selected: false, reason: 'missing-select' })
    const option = [...select.options].find(candidate => candidate.textContent.includes('카이강'))
    if (!option) return JSON.stringify({ selected: false, reason: 'missing-kaigang-option' })
    select.value = option.value
    select.dispatchEvent(new Event('input', { bubbles: true }))
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return JSON.stringify({ selected: select.value === option.value, value: select.value })
  })()`)
  assert.equal(result.selected, true, `카이강 selection failed: ${JSON.stringify(result)}`)
}

async function chooseFirstAvailableMercenary() {
  const result = await evaluate(`(() => {
    const select = document.querySelector('select[aria-label="학습 편성 용병"]')
    if (!select) return JSON.stringify({ selected: false, reason: 'missing-select' })
    const option = [...select.options].find(candidate => candidate.value && !candidate.disabled)
    if (!option) return JSON.stringify({ selected: false, reason: 'missing-available-option' })
    select.value = option.value
    select.dispatchEvent(new Event('input', { bubbles: true }))
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return JSON.stringify({ selected: select.value === option.value, label: option.textContent, value: select.value })
  })()`)
  assert.equal(result.selected, true, `next-party mercenary selection failed: ${JSON.stringify(result)}`)
  return result
}

async function readContractGeometry() {
  return evaluate(`(() => {
    const box = element => {
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }
    }
    const panel = document.querySelector('.gm-contract-panel')
    const header = panel?.querySelector('.gm-panel-titlebar')
    const list = document.querySelector('[aria-label="수주 가능한 계약 목록"]')
    const select = document.querySelector('select[aria-label="학습 편성 용병"]')
    return JSON.stringify({
      viewport: { width: innerWidth, height: innerHeight },
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth,
      panel: box(panel),
      header: header && {
        box: box(header), role: header.getAttribute('role'), label: header.getAttribute('aria-label'), tabIndex: header.tabIndex,
        clientHeight: header.clientHeight, scrollHeight: header.scrollHeight, scrollTop: header.scrollTop,
        overflowY: getComputedStyle(header).overflowY, maxHeight: getComputedStyle(header).maxHeight,
      },
      list: list && {
        box: box(list), role: list.getAttribute('role'), label: list.getAttribute('aria-label'), tabIndex: list.tabIndex,
        clientHeight: list.clientHeight, scrollHeight: list.scrollHeight, scrollTop: list.scrollTop,
        overflowY: getComputedStyle(list).overflowY,
      },
      select: select && box(select),
    })
  })()`)
}

async function dismissOptionalLootDrop() {
  const result = await evaluate(`(() => {
    const modalOpen = document.body.innerText.includes('전리품 획득!')
    if (!modalOpen) return JSON.stringify({ open: false, dismissed: false })
    const accept = [...document.querySelectorAll('button')]
      .find(button => button.innerText.trim() === '인벤토리에 추가')
    if (!accept) return JSON.stringify({ open: true, dismissed: false })
    accept.click()
    return JSON.stringify({ open: true, dismissed: true })
  })()`)
  if (result.open) {
    assert.equal(result.dismissed, true, 'optional loot dialog must expose its inventory action for isolated QA cleanup')
    await waitFor('optional loot dialog to close', `!document.body.innerText.includes('전리품 획득!')`)
  }
  return result
}

async function readAccessibilitySnapshot() {
  const snapshot = await runAgent(['--session', session, 'snapshot', '-i'])
  const namedRegion = name => {
    const index = snapshot.indexOf(name)
    const excerpt = index < 0 ? null : snapshot.slice(Math.max(0, index - 120), Math.min(snapshot.length, index + name.length + 120)).replace(/\s+/g, ' ')
    return { present: Boolean(excerpt && /region/i.test(excerpt)), excerpt }
  }
  return {
    header: namedRegion('계약 안내와 편성 조작'),
    list: namedRegion('수주 가능한 계약 목록'),
  }
}

async function activeFocus() {
  return evaluate(`(() => {
    const active = document.activeElement
    return JSON.stringify({
      tag: active?.tagName || null,
      label: active?.getAttribute?.('aria-label') || null,
      text: active?.innerText || null,
      inHeader: Boolean(active?.closest?.('.gm-contract-panel .gm-panel-titlebar')),
      inList: Boolean(active?.closest?.('[aria-label="수주 가능한 계약 목록"]')),
    })
  })()`)
}

async function tabUntil(description, predicate, limit = 12) {
  const path = []
  for (let count = 0; count < limit; count += 1) {
    await runAgent(['--session', session, 'press', 'Tab'])
    const focused = await activeFocus()
    path.push(focused)
    if (predicate(focused)) return path
  }
  throw new Error(`${description} was not reached by Tab: ${JSON.stringify(path)}`)
}

async function stopServer(server) {
  if (!server || server.exitCode !== null || server.killed) return
  server.kill('SIGTERM')
  await Promise.race([once(server, 'exit'), pause(5_000)])
  if (server.exitCode === null && !server.killed) server.kill('SIGKILL')
}

let server
let agentBrowserAvailable = false
try {
  const esbuild = requireProjectEsbuild()
  await requireAgentBrowser()
  agentBrowserAvailable = true
  assert.equal(existsSync(esbuild), true, `missing stage esbuild binary: ${esbuild}`)
  mkdirSync(artifacts, { recursive: true })

  const port = await findOpenPort()
  const url = `http://127.0.0.1:${port}/`
  const serverOutput = []
  const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
  const viteConfig = path.join(root, 'vite.config.ts')
  assert.equal(existsSync(viteConfig), true, `missing canonical-compatible Vite config: ${viteConfig}`)
  server = spawn(process.execPath, [viteBin, '--config', viteConfig, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: root,
    env: { ...process.env, ESBUILD_BINARY_PATH: esbuild },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  server.stdout.on('data', chunk => serverOutput.push(String(chunk)))
  server.stderr.on('data', chunk => serverOutput.push(String(chunk)))
  await waitForServer(url, serverOutput)

  await openMutedBrowser(url)
  await waitFor('initial game controls', `document.querySelectorAll('button').length > 6`)
  await evaluate(`(() => { localStorage.clear(); return JSON.stringify({ cleared: true }) })()`)
  await runAgent(['--session', session, 'open', url])
  await waitFor('onboarding CTA', `[...document.querySelectorAll('button')].some(button => button.innerText.trim() === '용병 살펴보기')`)

  await runAgent(['--session', session, 'set', 'viewport', '640', '600'])
  await clickButton('onboarding roster CTA', `button.innerText.trim() === '용병 살펴보기'`)
  await waitFor('Kaigang roster card', `[...document.querySelectorAll('[role="button"]')].some(control => control.closest('.gm-dialog-backdrop') && control.innerText.includes('카이강'))`)
  await clickInteractive('Kaigang roster card', `control.closest('.gm-dialog-backdrop') && control.innerText.includes('카이강')`)
  await waitFor('contract comparison CTA', `[...document.querySelectorAll('button')].some(button => button.innerText.trim() === '계약 비교하기')`)
  await clickButton('contract comparison CTA', `button.innerText.trim() === '계약 비교하기'`)
  await waitFor('learning mercenary select', `document.querySelector('select[aria-label="학습 편성 용병"]')`)
  await chooseKaigang()
  await waitFor('first assignment slot', `[...document.querySelectorAll('[role="button"]')].some(control => control.getAttribute('aria-label')?.includes('선택 용병 배치'))`)
  await clickInteractive('first assignment slot', `control.getAttribute('aria-label')?.includes('선택 용병 배치')`)
  await waitFor('first dispatch action', `[...document.querySelectorAll('button')].some(button => button.innerText.includes('파견하기') && !button.disabled)`)
  await clickButton('first dispatch action', `button.innerText.includes('파견하기') && !button.disabled`)
  await waitFor('contract panel to close after dispatch', `!document.querySelector('.gm-contract-panel')`)
  await clickButton('contract management toolbar', `button.innerText.includes('계약 관리') && !button.closest('.gm-contract-panel')`)
  await waitFor('instant settlement action', `[...document.querySelectorAll('button')].some(button => button.innerText.includes('즉시 완료'))`)
  await clickButton('instant settlement action', `button.innerText.includes('즉시 완료')`)
  await waitFor('result modal', `document.body.innerText.includes('전투 결과')`)
  await evaluate(`(() => {
    const withhold = [...document.querySelectorAll('button')].find(button => button.innerText.trim() === '지급하지 않음')
    if (withhold) withhold.click()
    return JSON.stringify({ withheld: Boolean(withhold) })
  })()`)
  await waitFor('next mercenary review action', `[...document.querySelectorAll('button')].some(button => button.innerText.includes('내용 확인 · 다음 용병 점검'))`)
  await clickButton('next mercenary review action', `button.innerText.includes('내용 확인 · 다음 용병 점검')`)
  await waitFor('returned Kaigang card', `[...document.querySelectorAll('[role="button"]')].some(control => control.closest('.gm-dialog-backdrop') && control.innerText.includes('카이강'))`)
  await clickInteractive('returned Kaigang card', `control.closest('.gm-dialog-backdrop') && control.innerText.includes('카이강')`)
  await waitFor('next contract selection CTA', `[...document.querySelectorAll('button')].some(button => button.innerText.trim() === '다음 계약 선택')`)
  await clickButton('next contract selection CTA', `button.innerText.trim() === '다음 계약 선택'`)
  await waitFor('next-contract select', `document.querySelector('select[aria-label="학습 편성 용병"]')`)
  const nextPartyMercenary = await chooseFirstAvailableMercenary()
  await waitFor('next-contract assignment slot', `[...document.querySelectorAll('[role="button"]')].some(control => control.getAttribute('aria-label')?.includes('선택 용병 배치'))`)
  await clickInteractive('next-contract assignment slot', `control.getAttribute('aria-label')?.includes('선택 용병 배치')`)
  const optionalLootDrop = await dismissOptionalLootDrop()

  let low = await readContractGeometry()
  assert.equal(low.viewport.width, 640, 'low-height scenario must render at 640px width')
  assert.equal(low.viewport.height, 600, 'low-height scenario must render at 600px height')
  assert.equal(low.horizontalOverflow, false, '640×600 contract screen must not create horizontal page overflow')
  assert.ok(low.header, 'contract header must render')
  assert.equal(low.header.role, 'region', 'contract header must expose a named landmark instead of an anonymous scrollport')
  assert.equal(low.header.label, '계약 안내와 편성 조작', 'contract header landmark must keep its accessible name')
  assert.equal(low.header.tabIndex, 0, 'contract header scrollport must accept keyboard focus')
  assert.ok(low.header.scrollHeight > low.header.clientHeight, 'low-height contract header must scroll rather than clip its controls')
  assert.ok(low.list, 'contract list must render a named focus target')
  assert.equal(low.list.role, 'region', 'contract list must expose a named region instead of a generic focusable div')
  assert.equal(low.list.label, '수주 가능한 계약 목록', 'contract list region must keep its accessible name')
  assert.equal(low.list.tabIndex, 0, 'contract list must accept keyboard focus')
  assert.ok(low.list.clientHeight >= 200, `640×600 contract list needs at least 200px, received ${low.list.clientHeight}px`)
  assert.ok(low.list.scrollHeight > low.list.clientHeight, 'contract list must retain a usable scroll range')
  const accessibility = await readAccessibilitySnapshot()
  assert.equal(accessibility.header.present, true, `AX snapshot must expose the named contract header region: ${accessibility.header.excerpt}`)
  assert.equal(accessibility.list.present, true, `AX snapshot must expose the named contract list region: ${accessibility.list.excerpt}`)

  await evaluate(`(() => {
    const header = document.querySelector('.gm-contract-panel .gm-panel-titlebar')
    header.scrollTop = 0
    header.focus()
    return JSON.stringify({ focused: document.activeElement === header, scrollTop: header.scrollTop })
  })()`)
  await runAgent(['--session', session, 'press', 'PageDown'])
  const headerAfterPageDown = (await readContractGeometry()).header
  assert.ok(headerAfterPageDown.scrollTop > 0, 'PageDown on the focused header must scroll the header')

  await evaluate(`(() => {
    const header = document.querySelector('.gm-contract-panel .gm-panel-titlebar')
    header.scrollTop = 0
    header.focus()
    return JSON.stringify({ focused: document.activeElement === header })
  })()`)
  const selectPath = await tabUntil('learning mercenary select', focused => focused.label === '학습 편성 용병')
  const selectVisibility = await evaluate(`(() => {
    const header = document.querySelector('.gm-contract-panel .gm-panel-titlebar')
    const select = document.querySelector('select[aria-label="학습 편성 용병"]')
    const headerBox = header.getBoundingClientRect()
    const selectBox = select.getBoundingClientRect()
    return JSON.stringify({
      focused: document.activeElement === select,
      headerScrollTop: header.scrollTop,
      fullyVisible: selectBox.top >= headerBox.top - 1 && selectBox.bottom <= headerBox.bottom + 1,
    })
  })()`)
  assert.equal(selectVisibility.focused, true, 'Tab traversal must focus the learning mercenary select')
  assert.equal(selectVisibility.fullyVisible, true, 'focused learning mercenary select must be scrolled into the header viewport')
  const listPath = await tabUntil('contract list after header controls', focused => focused.label === '수주 가능한 계약 목록')
  summary.focus = { selectPath, listPath, selectVisibility }
  summary.accessibility = accessibility

  await evaluate(`(() => {
    const list = document.querySelector('[aria-label="수주 가능한 계약 목록"]')
    list.scrollTop = 0
    list.focus()
    return JSON.stringify({ focused: document.activeElement === list, scrollTop: list.scrollTop })
  })()`)
  await runAgent(['--session', session, 'press', 'PageDown'])
  const listAfterPageDown = (await readContractGeometry()).list
  assert.ok(listAfterPageDown.scrollTop > 0, 'PageDown on the focused contract list must scroll the list')
  const pointerX = Math.round(listAfterPageDown.box.left + 8)
  const pointerY = Math.round(listAfterPageDown.box.top + 8)
  await runAgent(['--session', session, 'mouse', 'move', String(pointerX), String(pointerY)])
  await runAgent(['--session', session, 'mouse', 'wheel', '300'])
  const listAfterPointerScroll = (await readContractGeometry()).list
  assert.ok(listAfterPointerScroll.scrollTop > listAfterPageDown.scrollTop, 'wheel input over the rendered contract list must move that list')

  await evaluate(`(() => {
    const header = document.querySelector('.gm-contract-panel .gm-panel-titlebar')
    const list = document.querySelector('[aria-label="수주 가능한 계약 목록"]')
    header.scrollTop = 0
    list.scrollTop = 0
    return JSON.stringify({ reset: true })
  })()`)
  const remainingLootDialog = await evaluate(`JSON.stringify({ open: document.body.innerText.includes('전리품 획득!') })`)
  assert.equal(remainingLootDialog.open, false, 'contract layout screenshot must not be covered by an optional loot dialog')
  const lowShot = path.join(artifacts, 'contract-next-party-640x600.png')
  await runAgent(['--session', session, 'screenshot', lowShot])
  summary.screenshots.push(lowShot)

  await clickButton('building tab', `button.innerText.trim() === '🏗 건물'`)
  await waitFor('building tab contents', `document.body.innerText.includes('건물을 건설·업그레이드하여 길드를 강화하세요.')`)
  const building = await evaluate(`(() => {
    const panel = document.querySelector('.gm-contract-panel')
    const text = document.body.innerText
    return JSON.stringify({
      visible: text.includes('건물을 건설·업그레이드하여 길드를 강화하세요.'),
      hasRecruitProfile: text.includes('RECRUIT PROFILE'),
      horizontalOverflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth,
      panelHeight: panel?.getBoundingClientRect().height || 0,
    })
  })()`)
  assert.equal(building.visible, true, 'building tab must render its action guidance at 640×600')
  assert.equal(building.hasRecruitProfile, true, 'building tab must retain its recruit-profile card')
  assert.equal(building.horizontalOverflow, false, 'building tab must not introduce horizontal overflow at 640×600')
  const buildingShot = path.join(artifacts, 'building-tab-640x600.png')
  await runAgent(['--session', session, 'screenshot', buildingShot])
  summary.screenshots.push(buildingShot)

  await clickButton('contracts tab after building check', `button.innerText.trim() === '📜 계약'`)
  await waitFor('contract list after building check', `document.querySelector('[aria-label="수주 가능한 계약 목록"]')`)
  await runAgent(['--session', session, 'set', 'viewport', '1440', '900'])
  await pause(100)
  const desktop = await readContractGeometry()
  assert.equal(desktop.viewport.width, 1440, 'desktop scenario must render at 1440px width')
  assert.equal(desktop.viewport.height, 900, 'desktop scenario must render at 900px height')
  assert.equal(desktop.horizontalOverflow, false, '1440×900 contract screen must not create horizontal page overflow')
  assert.equal(desktop.header.maxHeight, 'none', 'low-height header cap must not apply at 1440×900')
  assert.equal(desktop.header.overflowY, 'visible', 'desktop header must keep its normal flow')
  assert.ok(desktop.list.clientHeight >= 450, `desktop contract list should keep its roomy layout, received ${desktop.list.clientHeight}px`)
  const desktopShot = path.join(artifacts, 'contract-next-party-1440x900.png')
  await runAgent(['--session', session, 'screenshot', desktopShot])
  summary.screenshots.push(desktopShot)
  summary.viewport.low = { ...low, headerAfterPageDown, listAfterPageDown, listAfterPointerScroll, building, nextPartyMercenary, optionalLootDrop }
  summary.viewport.desktop = desktop

  const browserErrors = await runAgent(['--session', session, 'errors'])
  assert.equal(browserErrors, '', `browser runtime errors: ${browserErrors}`)
  const summaryPath = path.join(artifacts, 'contract-layout-runtime.json')
  writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`)
  const evidenceFiles = [summaryPath, ...summary.screenshots]
  const manifest = {
    kind: 'non-promotion-runtime-evidence',
    runId,
    generatedAt: summary.generatedAt,
    command: 'npm run test:contract-layout-runtime',
    mutedBrowser: true,
    artifacts,
    files: evidenceFiles.map(file => ({ path: file, sha256: sha256(file) })),
  }
  writeFileSync(path.join(artifacts, 'RUN-MANIFEST.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`contract-layout runtime verification passed; evidence: ${artifacts}`)
} finally {
  if (agentBrowserAvailable) await runAgent(['--session', session, 'close'], { allowFailure: true })
  await stopServer(server)
}
