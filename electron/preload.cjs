// Preload script — runs in renderer context before page loads
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  parsePdf: (buffer) => ipcRenderer.invoke('parse-pdf', buffer),
  scrapeJobs: (config) => ipcRenderer.invoke('scrape-jobs', config),

  // Theme APIs
  getTheme: () => ipcRenderer.invoke('theme:get'),
  setThemeSource: (source) => ipcRenderer.invoke('theme:set-source', source), // 'light' | 'dark' | 'system'
  onThemeChanged: (callback) => ipcRenderer.on('theme-changed', (_event, value) => callback(value)),

  // Window Focus APIs
  onWindowBlur: (callback) => ipcRenderer.on('window-blur', callback),
  onWindowFocus: (callback) => ipcRenderer.on('window-focus', callback),

  savePdfToDisk: (buffer, filename) => ipcRenderer.invoke('save-pdf-to-disk', { buffer, filename }),

  // Job applications (tracker board): a small index plus one file per application
  applications: {
    list: () => ipcRenderer.invoke('applications:list'),
    get: (id) => ipcRenderer.invoke('applications:get', id),
    save: (record) => ipcRenderer.invoke('applications:save', record),
    update: (id, patch) => ipcRenderer.invoke('applications:update', id, patch),
    remove: (ids) => ipcRenderer.invoke('applications:remove', ids),
  },

  // Master career profile
  profile: {
    get: () => ipcRenderer.invoke('profile:get'),
    set: (profile) => ipcRenderer.invoke('profile:set', profile),
    clear: () => ipcRenderer.invoke('profile:clear'),
  },

  // Gemini API key, stored encrypted by the main process
  apiKey: {
    get: () => ipcRenderer.invoke('api-key:get'), // { available, key }
    set: (key) => ipcRenderer.invoke('api-key:set', key),
    clear: () => ipcRenderer.invoke('api-key:clear'),
  },
})
