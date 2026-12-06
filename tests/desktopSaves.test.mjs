import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import Module from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { importTs } from './helpers/loadTs.mjs'

const require = createRequire(import.meta.url)
const electronDir = path.resolve(new URL('../electron/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const TRUSTED_EVENT = { senderFrame: { url: 'http://127.0.0.1:51234/index.html' } }

function loadWithFakeElectron(file, fakeElectron) {
  const resolved = require.resolve(path.join(electronDir, file))
  for (const key of Object.keys(require.cache)) if (key.startsWith(electronDir)) delete require.cache[key]
  const original = Module._load
  Module._load = function (request, ...rest) { return request === 'electron' ? fakeElectron : original.call(this, request, ...rest) }
  try { return require(resolved) } finally { Module._load = original }
}

function fakeIpcMain() {
  const handlers = new Map()
  return { handlers, handle: (channel, fn) => { handlers.set(channel, fn) } }
}

// One "process lifetime": a fresh main-side store + IPC registration + preload bridge, sharing only the userData dir.
function bootDesktopInstance(userDataDir) {
  const { createSaveStore, registerSaveIpc } = loadWithFakeElectron('saveStore.js', {})
  const ipcMain = fakeIpcMain()
  registerSaveIpc(ipcMain, createSaveStore(userDataDir))
  const exposed = {}
  loadWithFakeElectron('preload.js', {
    contextBridge: { exposeInMainWorld: (key, api) => { exposed[key] = api } },
    ipcRenderer: { invoke: async (channel, ...args) => ipcMain.handlers.get(channel)(TRUSTED_EVENT, ...args) },
  })
  return { exposed, ipcMain }
}

async function tempDir() { return mkdtemp(path.join(tmpdir(), 'gm-saves-')) }

const slots = (name) => [{ name, day: 3, timestamp: 1, mercs: [], activeQuests: [] }, null, null]

test('store writes atomically and a new process reads the same slots after exit', async () => {
  const dir = await tempDir()
  try {
    const run = promisify(execFile)
    const modulePath = path.join(electronDir, 'saveStore.js')
    await run(process.execPath, ['-e', 'require(process.argv[1]).createSaveStore(process.argv[2]).write(process.argv[3]).catch(e=>{console.error(e);process.exitCode=1})', modulePath, dir, JSON.stringify(slots('Day 3'))])
    const { stdout } = await run(process.execPath, ['-e', 'require(process.argv[1]).createSaveStore(process.argv[2]).read().then(raw=>process.stdout.write(raw))', modulePath, dir])
    assert.deepEqual(JSON.parse(stdout), slots('Day 3'))
    assert.deepEqual((await readdir(dir)).filter(f => f.endsWith('.tmp')), [])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('store returns null when no desktop file exists yet', async () => {
  const dir = await tempDir()
  try {
    assert.equal(await loadWithFakeElectron('saveStore.js', {}).createSaveStore(dir).read(), null)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('concurrent save requests finish in order without leaving partial data', async () => {
  const dir = await tempDir()
  try {
    const store = loadWithFakeElectron('saveStore.js', {}).createSaveStore(dir)
    await Promise.all([store.write(JSON.stringify(slots('first'))), store.write(JSON.stringify(slots('last')))])
    assert.deepEqual(JSON.parse(await store.read()), slots('last'))
    assert.deepEqual((await readdir(dir)).filter(f => f.endsWith('.tmp')), [])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('store rejects malformed payloads and keeps the existing good file', async () => {
  const dir = await tempDir()
  try {
    const store = loadWithFakeElectron('saveStore.js', {}).createSaveStore(dir)
    await store.write(JSON.stringify(slots('good')))
    for (const bad of ['{not json', '{"a":1}', JSON.stringify([1, 2]), 42]) {
      await assert.rejects(store.write(bad))
    }
    assert.deepEqual(JSON.parse(await store.read()), slots('good'))
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('store backs up a corrupt existing file before replacing it', async () => {
  const dir = await tempDir()
  try {
    const store = loadWithFakeElectron('saveStore.js', {}).createSaveStore(dir)
    await writeFile(store.file, '{corrupt', 'utf8')
    await store.write(JSON.stringify(slots('new')))
    const backups = (await readdir(dir)).filter(f => f.includes('corrupt'))
    assert.equal(backups.length, 1)
    assert.equal(await readFile(path.join(dir, backups[0]), 'utf8'), '{corrupt')
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('IPC rejects calls from untrusted origins', async () => {
  const dir = await tempDir()
  try {
    const { ipcMain } = bootDesktopInstance(dir)
    await assert.rejects(async () => ipcMain.handlers.get('gm-saves:load')({ senderFrame: { url: 'https://evil.example/' } }))
    await assert.rejects(async () => ipcMain.handlers.get('gm-saves:save')({ senderFrame: { url: 'file:///x' } }, '[]'))
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('preload exposes only narrow load/save APIs', async () => {
  const dir = await tempDir()
  try {
    const { exposed } = bootDesktopInstance(dir)
    assert.deepEqual(Object.keys(exposed), ['gmDesktopSaves'])
    assert.deepEqual(Object.keys(exposed.gmDesktopSaves).sort(), ['load', 'save'])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('renderer saves survive a desktop restart through preload, IPC and file store', async () => {
  const { loadInitialSaveSlots, persistSaveSlots } = await importTs('../src/utils/saveStorage.ts', import.meta.url)
  const dir = await tempDir()
  try {
    const first = bootDesktopInstance(dir)
    // the new random-port origin has empty localStorage after restart
    await persistSaveSlots(slots('Day 7'), first.exposed.gmDesktopSaves, memoryStorage())
    const second = bootDesktopInstance(dir)
    assert.deepEqual(await loadInitialSaveSlots(second.exposed.gmDesktopSaves, memoryStorage()), slots('Day 7'))
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('main window keeps isolation, uses the preload and registers save IPC under userData', async () => {
  const dir = await tempDir()
  const created = []
  const appHandlers = {}
  const ipcMain = fakeIpcMain()
  let ready
  const whenReadyPromise = new Promise(resolve => { ready = resolve })
  class FakeWindow {
    constructor(options) { this.options = options; created.push(this); this.webContents = { mainFrame: { url: '' }, setWindowOpenHandler() {} } }
    loadURL(url) { this.url = url; this.webContents.mainFrame.url = url; return Promise.resolve() }
    setMenuBarVisibility() {}
    static getAllWindows() { return created }
  }
  const fake = {
    app: { commandLine: { getSwitchValue: () => '', hasSwitch: () => false }, whenReady: () => whenReadyPromise, on: (name, fn) => { appHandlers[name] = fn }, getPath: name => name === 'userData' ? dir : assert.fail(name) },
    BrowserWindow: FakeWindow, shell: { openExternal() {} }, ipcMain,
  }
  try {
    loadWithFakeElectron('main.js', fake)
    ready()
    await new Promise(resolve => setTimeout(resolve, 100))
    assert.equal(created.length, 1)
    const prefs = created[0].options.webPreferences
    assert.equal(prefs.contextIsolation, true)
    assert.equal(prefs.nodeIntegration, false)
    assert.equal(prefs.preload, path.join(electronDir, 'preload.js'))
    assert.deepEqual([...ipcMain.handlers.keys()].sort(), ['gm-saves:load', 'gm-saves:save'])
    const event = { sender: created[0].webContents, senderFrame: created[0].webContents.mainFrame }
    await ipcMain.handlers.get('gm-saves:save')(event, JSON.stringify(slots('main')))
    assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'guild-saves.json'), 'utf8')), slots('main'))
    // A different window on localhost and a child frame are both denied.
    await assert.rejects(ipcMain.handlers.get('gm-saves:load')(TRUSTED_EVENT), /Untrusted/)
    await assert.rejects(ipcMain.handlers.get('gm-saves:load')({ sender: created[0].webContents, senderFrame: { url: created[0].url } }), /Untrusted/)
  } finally {
    appHandlers['before-quit']?.()
    await rm(dir, { recursive: true, force: true })
  }
})

test('electron packaging includes the preload bridge and save store', async () => {
  const pkg = JSON.parse(await readFile(path.join(electronDir, 'package.json'), 'utf8'))
  for (const file of ['main.js', 'preload.js', 'saveStore.js', 'startupOptions.js']) assert.ok(pkg.build.files.includes(file), file)
})

function memoryStorage(initial = {}) {
  const data = { ...initial }
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v) }, data }
}
