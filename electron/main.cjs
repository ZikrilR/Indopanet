/**
 * Indopanet Desktop Wrapper (Electron Main Process)
 * Copyright (c) ZeecDev (MIT Open Source Edition)
 */
const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;
let pendingOpenFilePath = null;
const authorizedPaths = new Set();

function authorizePath(filePath) {
  if (typeof filePath === 'string' && filePath.trim()) {
    authorizedPaths.add(path.resolve(filePath));
  }
}

function isSupportedModelArg(arg) {
  if (!arg || arg.startsWith('-')) return false;
  const lower = arg.toLowerCase();
  return (
    lower.endsWith('.inp') ||
    lower.endsWith('.net') ||
    lower.endsWith('.indopanet') ||
    lower.endsWith('.json') ||
    lower.endsWith('.geojson') ||
    lower.endsWith('.ejsdb')
  );
}

function readModelFilePayload(filePath) {
  try {
    const resolved = path.resolve(filePath);
    authorizePath(resolved);
    if (resolved.toLowerCase().endsWith('.net')) {
      const buf = fs.readFileSync(resolved);
      return {
        filePath: resolved,
        name: path.basename(resolved),
        isBinary: true,
        base64: buf.toString('base64'),
      };
    }
    const content = fs.readFileSync(resolved, 'utf8');
    return {
      filePath: resolved,
      name: path.basename(resolved),
      content,
    };
  } catch {
    return null;
  }
}

for (const arg of process.argv.slice(1)) {
  if (isSupportedModelArg(arg) && fs.existsSync(arg)) {
    pendingOpenFilePath = path.resolve(arg);
    authorizePath(pendingOpenFilePath);
    break;
  }
}

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (!isSupportedModelArg(filePath)) return;
  const resolved = path.resolve(filePath);
  authorizePath(resolved);
  if (mainWindow && !mainWindow.isDestroyed()) {
    const payload = readModelFilePayload(resolved);
    if (payload) mainWindow.webContents.send('indopanet:open-external-file', payload);
  } else {
    pendingOpenFilePath = resolved;
  }
});

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Indopanet Desktop — Simulasi Hidrolika Jaringan Air Indonesia (© ZeecDev)',
    icon: path.join(__dirname, '..', 'dist', 'assets', 'aistudio', 'Gemini_Generated_Image_spnpykspnpykspnp_cb552498.png'),
    backgroundColor: '#f0f9ff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow = win;
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!navigationUrl.startsWith('file://')) {
      event.preventDefault();
    }
  });

  const menu = Menu.buildFromTemplate([
    {
      label: 'Indopanet',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools', accelerator: 'F12' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

ipcMain.handle('indopanet:open-file', async () => {
  const parentWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
  const res = await dialog.showOpenDialog(parentWin, {
    title: 'Buka Proyek Indopanet atau Model EPANET (.inp / .net)',
    properties: ['openFile'],
    filters: [
      { name: 'Indopanet & EPANET Files', extensions: ['inp', 'net', 'indopanet', 'json', 'geojson', 'ejsdb'] },
      { name: 'EPANET Input & Project (.inp / .net)', extensions: ['inp', 'net'] },
      { name: 'Indopanet Project (.indopanet / .idpnet.json)', extensions: ['indopanet', 'json'] },
    ],
  });
  if (res.canceled || !res.filePaths[0]) return { canceled: true };
  const payload = readModelFilePayload(res.filePaths[0]);
  return payload ? { canceled: false, ...payload } : { canceled: true };
});

ipcMain.handle('indopanet:save-file', async (_event, opts) => {
  const { suggestedName, content, base64, existingPath } = opts || {};
  const resolvedExisting =
    typeof existingPath === 'string' && existingPath.trim() ? path.resolve(existingPath) : null;
  let targetPath = resolvedExisting && authorizedPaths.has(resolvedExisting) ? resolvedExisting : null;

  if (!targetPath) {
    const parentWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
    const safeSuggestedName =
      typeof suggestedName === 'string' && suggestedName.trim()
        ? path.basename(suggestedName.trim())
        : 'jaringan_indopanet.idpnet.json';
    const res = await dialog.showSaveDialog(parentWin, {
      title: 'Simpan Berkas Indopanet',
      defaultPath: safeSuggestedName,
      filters: [
        { name: 'Indopanet Project (.idpnet.json)', extensions: ['json'] },
        { name: 'EPANET Input (.inp)', extensions: ['inp'] },
        { name: 'Excel Workbook (.xlsx)', extensions: ['xlsx'] },
        { name: 'GeoJSON (.geojson)', extensions: ['geojson'] },
        { name: 'CSV (.csv)', extensions: ['csv'] },
      ],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    targetPath = path.resolve(res.filePath);
    authorizePath(targetPath);
  }

  try {
    if (typeof base64 === 'string' && base64.length > 0) {
      fs.writeFileSync(targetPath, Buffer.from(base64, 'base64'));
    } else {
      fs.writeFileSync(targetPath, String(content ?? ''), 'utf8');
    }
  } catch (err) {
    return {
      canceled: true,
      error: err instanceof Error ? err.message : 'Gagal menulis berkas ke disk.',
    };
  }
  return {
    canceled: false,
    filePath: targetPath,
    name: path.basename(targetPath),
  };
});

ipcMain.handle('indopanet:consume-pending-file', async () => {
  if (!pendingOpenFilePath) return null;
  const payload = readModelFilePayload(pendingOpenFilePath);
  pendingOpenFilePath = null;
  return payload;
});

ipcMain.handle('indopanet:read-bundled-asset', async (_event, relPath) => {
  if (typeof relPath !== 'string' || !relPath.trim()) return null;
  const distRoot = path.resolve(__dirname, '..', 'dist');
  const normalized = relPath.replace(/^[/\\]+/, '');
  const resolved = path.resolve(distRoot, normalized);
  if (!resolved.startsWith(distRoot + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  try {
    return fs.readFileSync(resolved, 'utf8');
  } catch {
    return null;
  }
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
