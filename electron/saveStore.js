const fs = require('fs/promises')
const path = require('path')

function validate(raw) {
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > 20 * 1024 * 1024) throw new Error('Invalid save data')
  const slots = JSON.parse(raw)
  if (!Array.isArray(slots) || slots.length !== 3 || slots.some(s => s !== null && (typeof s !== 'object' || Array.isArray(s)))) throw new Error('Invalid save slots')
  return raw
}

function createSaveStore(userDataDir) {
  const file = path.join(userDataDir, 'guild-saves.json')
  let writes = Promise.resolve()
  return {
    file,
    async read() {
      await writes.catch(() => {})
      try { return await fs.readFile(file, 'utf8') } catch (error) {
        if (error.code === 'ENOENT') return null
        throw error
      }
    },
    write(raw) {
      const next = writes.catch(() => {}).then(async () => {
        validate(raw)
        await fs.mkdir(userDataDir, { recursive: true })
        try { validate(await fs.readFile(file, 'utf8')) } catch (error) {
          if (error.code !== 'ENOENT') {
            // Preserve invalid previous bytes; permission/read errors must not be hidden.
            if (error instanceof SyntaxError || error.message.startsWith('Invalid save')) {
              await fs.copyFile(file, `${file}.corrupt-${Date.now()}`)
            } else throw error
          }
        }
        const temp = `${file}.tmp`
        try {
          await fs.writeFile(temp, raw, 'utf8')
          await fs.rename(temp, file)
        } finally { await fs.rm(temp, { force: true }).catch(() => {}) }
      })
      writes = next
      return next
    },
  }
}

function registerSaveIpc(ipcMain, store, isTrusted = event => /^http:\/\/127\.0\.0\.1:\d+\/index\.html$/.test(event.senderFrame?.url ?? '')) {
  const check = event => { if (!isTrusted(event)) throw new Error('Untrusted save request') }
  ipcMain.handle('gm-saves:load', async event => { check(event); return store.read() })
  ipcMain.handle('gm-saves:save', async (event, raw) => { check(event); await store.write(raw) })
}

module.exports = { createSaveStore, registerSaveIpc }
