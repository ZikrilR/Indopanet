const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('indopanetDesktop', {
  isElectron: true,
  platform: process.platform,
  runtime: 'electron-windows',
  copyright: 'Copyright (c) ZeecDev (MIT License)',
  openFileDialog: () => ipcRenderer.invoke('indopanet:open-file'),
  saveFileDialog: (opts) => ipcRenderer.invoke('indopanet:save-file', opts),
  consumePendingFile: () => ipcRenderer.invoke('indopanet:consume-pending-file'),
  readBundledAsset: (relPath) => ipcRenderer.invoke('indopanet:read-bundled-asset', relPath),
  onOpenExternalFile: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('indopanet:open-external-file', listener);
    return () => ipcRenderer.removeListener('indopanet:open-external-file', listener);
  },
});
