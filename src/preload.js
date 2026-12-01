const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('app', {
  login: () => ipcRenderer.invoke('login'),
  installEngine: () => ipcRenderer.invoke('install-engine'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  getFolder: () => ipcRenderer.invoke('get-folder'),
  openFolder: () => ipcRenderer.invoke('open-folder'),
  fetchCourse: (url) => ipcRenderer.invoke('fetch-course', url),
  download: (payload) => ipcRenderer.invoke('download-lessons', payload),
  onLog: (callback) => {
    ipcRenderer.removeAllListeners('log');
    ipcRenderer.on('log', (_event, message) => callback(message));
  }
});
