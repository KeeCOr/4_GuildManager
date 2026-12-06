const { app, BrowserWindow, shell, ipcMain } = require('electron')
const { createSaveStore, registerSaveIpc } = require('./saveStore')
const path = require('path')
const http = require('http')
const fs = require('fs')
const { readStartupOptions } = require('./startupOptions')
const hiddenRequested = app.commandLine.hasSwitch('start-hidden')
function failHidden(error) {
  process.stderr.write('HIDDEN_STARTUP_FAILED ' + (error && error.message ? error.message : String(error)) + '\n')
  process.exit(1)
}
let startup
try {
  startup = readStartupOptions(app.commandLine, process.argv)
  if (startup.userData) app.setPath('userData', startup.userData)
} catch (error) {
  if (!hiddenRequested) throw error
  failHidden(error)
}
function failAsync(error) {
  if (!startup || !startup.hidden) throw error
  failHidden(error)
}

let staticServer = null
let trustedWindow = null
let trustedUrl = null

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}

function createStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = decodeURIComponent((req.url || '/').split('?')[0])
      const relative = rawUrl === '/' ? 'index.html' : rawUrl.replace(/^\/+/, '')
      const resolved = path.resolve(rootDir, relative)

      if (!resolved.startsWith(rootDir)) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }

      fs.readFile(resolved, (error, data) => {
        if (error) {
          res.writeHead(404)
          res.end('Not found')
          return
        }
        res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(resolved).toLowerCase()] || 'application/octet-stream' })
        res.end(data)
      })
    })

    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      staticServer = server
      resolve(server.address().port)
    })
  })
}

async function createWindow() {
  const win = new BrowserWindow({
    show: !startup.hidden,
    paintWhenInitiallyHidden: true,
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    title: 'GuildManager',
    backgroundColor: '#03030a',
    webPreferences: {
      backgroundThrottling: !startup.hidden,
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  if (startup.hidden) win.webContents.setAudioMuted(true)
  const distDir = path.join(__dirname, 'dist')
  const port = await createStaticServer(distDir)
  trustedWindow = win
  trustedUrl = `http://127.0.0.1:${port}/index.html`
  await win.loadURL(trustedUrl)
  win.setMenuBarVisibility(false)
  if (startup.hidden) console.log('HIDDEN_STARTUP ' + JSON.stringify({ visible: win.isVisible(), focused: win.isFocused(), userData: app.getPath('userData'), version: app.getVersion() }))

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  registerSaveIpc(ipcMain, createSaveStore(app.getPath('userData')), event =>
    event.sender === trustedWindow?.webContents && event.senderFrame === trustedWindow?.webContents.mainFrame && event.senderFrame?.url === trustedUrl)
  return createWindow()
}).catch(failAsync)
app.on('window-all-closed', () => app.quit())
app.on('before-quit', () => {
  if (staticServer) staticServer.close()
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow().catch(failAsync)
})
