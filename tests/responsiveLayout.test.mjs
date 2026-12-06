import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const css = readFileSync(path.join(root, 'src/index.css'), 'utf8')
const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))

test('small screens constrain the onboarding panel inside the visible viewport', () => {
  assert.match(css, /\.gm-intro\s*\{[^}]*width:\s*min\(300px,\s*calc\(var\(--gm-width,\s*100vw\)\s*-\s*16px\)\)\s*!important/s)
})

test('small-screen HUD resource pills wrap instead of clipping the final value', () => {
  assert.match(css, /\.gm-hud\s*>\s*\.ml-auto\s*\{[^}]*flex-wrap:\s*wrap/s)
  assert.match(css, /\.gm-hud\s*>\s*\.ml-auto\s*\{[^}]*max-width:\s*100%/s)
})

test('contract layout browser verification is an opt-in declared command', () => {
  assert.equal(manifest.scripts['test:contract-layout-runtime'], 'node scripts/verify-contract-layout-runtime.mjs')
})

function runRuntimeVerifier(environment, verifierRoot = root) {
  const env = { ...process.env, ...environment }
  const result = spawnSync(process.execPath, ['scripts/verify-contract-layout-runtime.mjs'], {
    cwd: verifierRoot,
    env,
    encoding: 'utf8',
  })
  return { result, output: `${result.stdout || ''}${result.stderr || ''}` }
}

function withRuntimeFixture(callback) {
  const fixtureRoot = mkdtempSync(path.join(tmpdir(), 'gm-contract-layout-preflight-'))
  mkdirSync(path.join(fixtureRoot, 'scripts'), { recursive: true })
  copyFileSync(
    path.join(root, 'scripts', 'verify-contract-layout-runtime.mjs'),
    path.join(fixtureRoot, 'scripts', 'verify-contract-layout-runtime.mjs'),
  )
  try {
    return callback(fixtureRoot)
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
}

test('runtime verifier rejects a missing local esbuild binding before probing the browser CLI', () => {
  withRuntimeFixture(fixtureRoot => {
    const { result, output } = runRuntimeVerifier({
      AGENT_BROWSER_BIN: '__gm_missing_agent_browser__',
      ESBUILD_BINARY_PATH: '',
    }, fixtureRoot)
    assert.equal(result.status, 1)
    assert.match(output, /local declared node_modules esbuild binding/)
    assert.doesNotMatch(output, /agent-browser CLI/)
    assert.equal(existsSync(path.join(fixtureRoot, 'runtime-evidence')), false)
  })
})

test('runtime verifier rejects an external esbuild path before probing the browser CLI', () => {
  withRuntimeFixture(fixtureRoot => {
    const { result, output } = runRuntimeVerifier({
      AGENT_BROWSER_BIN: '__gm_missing_agent_browser__',
      ESBUILD_BINARY_PATH: path.join(root, 'tools', 'esbuild-0.21.5.exe'),
    }, fixtureRoot)
    assert.equal(result.status, 1)
    assert.match(output, /must resolve to this project's declared node_modules binding/)
    assert.doesNotMatch(output, /agent-browser CLI/)
  })
})
