const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('gmDesktopSaves', {
  load: () => ipcRenderer.invoke('gm-saves:load'),
  save: raw => ipcRenderer.invoke('gm-saves:save', raw),
})
