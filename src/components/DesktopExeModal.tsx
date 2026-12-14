import React, { useState } from 'react';
import { Check, Download, MonitorDown, ShieldCheck, Terminal, X } from 'lucide-react';
import { buildZipArchive } from '../utils/zipBuilder';
import { downloadBlobFile } from '../services/localFileService';

export interface DesktopExeModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  onClose: () => void;
  onToast: (msg: string) => void;
}

const ELECTRON_MAIN_CJS = `/**
 * Indopanet Desktop Wrapper (Electron Main Process)
 * Copyright (c) ZeecDev (MIT Open Source Edition)
 */
const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;
let pendingOpenFilePath = null;

function isSupportedModelArg(arg) {
  if (!arg || arg.startsWith('-')) return false;
  const lower = arg.toLowerCase();
  return lower.endsWith('.inp') || lower.endsWith('.json') || lower.endsWith('.geojson') || lower.endsWith('.ejsdb');
}

function readModelFilePayload(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return { filePath, name: path.basename(filePath), content };
  } catch {
    return null;
  }
}

for (const arg of process.argv.slice(1)) {
  if (isSupportedModelArg(arg) && fs.existsSync(arg)) {
    pendingOpenFilePath = arg;
    break;
  }
}

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (mainWindow && !mainWindow.isDestroyed()) {
    const payload = readModelFilePayload(filePath);
    if (payload) mainWindow.webContents.send('indopanet:open-external-file', payload);
  } else {
    pendingOpenFilePath = filePath;
  }
});

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Indopanet Desktop — Simulasi Hidrolika Jaringan Air Indonesia (© ZeecDev)',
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
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: 'Indopanet', submenu: [{ role: 'reload' }, { role: 'toggleDevTools', accelerator: 'F12' }, { type: 'separator' }, { role: 'quit' }] },
    ])
  );
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

ipcMain.handle('indopanet:open-file', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Buka Proyek Indopanet atau Model EPANET (.inp)',
    properties: ['openFile'],
    filters: [
      { name: 'Indopanet & EPANET Files', extensions: ['inp', 'json', 'geojson', 'ejsdb'] },
      { name: 'EPANET Input (.inp)', extensions: ['inp'] },
      { name: 'Indopanet Project (.indopanet.json)', extensions: ['json'] },
    ],
  });
  if (res.canceled || !res.filePaths[0]) return { canceled: true };
  const payload = readModelFilePayload(res.filePaths[0]);
  return payload ? { canceled: false, ...payload } : { canceled: true };
});

ipcMain.handle('indopanet:save-file', async (_event, opts) => {
  const { suggestedName, content, base64, existingPath } = opts || {};
  let targetPath = existingPath;
  if (!targetPath) {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Simpan Berkas Indopanet',
      defaultPath: suggestedName || 'jaringan_indopanet.indopanet.json',
      filters: [
        { name: 'Indopanet Project (.indopanet.json)', extensions: ['json'] },
        { name: 'EPANET Input (.inp)', extensions: ['inp'] },
        { name: 'Excel Workbook (.xlsx)', extensions: ['xlsx'] },
        { name: 'GeoJSON (.geojson)', extensions: ['geojson'] },
        { name: 'CSV (.csv)', extensions: ['csv'] },
      ],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    targetPath = res.filePath;
  }
  if (base64) fs.writeFileSync(targetPath, Buffer.from(base64, 'base64'));
  else fs.writeFileSync(targetPath, String(content ?? ''), 'utf8');
  return { canceled: false, filePath: targetPath, name: path.basename(targetPath) };
});

ipcMain.handle('indopanet:consume-pending-file', async () => {
  if (!pendingOpenFilePath) return null;
  const payload = readModelFilePayload(pendingOpenFilePath);
  pendingOpenFilePath = null;
  return payload;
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
`;

const ELECTRON_PRELOAD_CJS = `const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('indopanetDesktop', {
  isElectron: true,
  platform: process.platform,
  runtime: 'electron-windows',
  copyright: 'Copyright (c) ZeecDev (MIT License)',
  openFileDialog: () => ipcRenderer.invoke('indopanet:open-file'),
  saveFileDialog: (opts) => ipcRenderer.invoke('indopanet:save-file', opts),
  consumePendingFile: () => ipcRenderer.invoke('indopanet:consume-pending-file'),
  onOpenExternalFile: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('indopanet:open-external-file', listener);
    return () => ipcRenderer.removeListener('indopanet:open-external-file', listener);
  },
});
`;

const ELECTRON_BUILDER_YML = `appId: dev.zeecdev.indopanet
productName: Indopanet
copyright: Copyright (c) 2026 ZeecDev (MIT License)
directories:
  output: release
files:
  - dist/**/*
  - electron/**/*
  - package.json
fileAssociations:
  - ext: inp
    name: EPANET Hydraulic Network
    description: Berkas Model Jaringan EPANET 2.2 (.inp)
  - ext: indopanet
    name: Indopanet Project
    description: Berkas Proyek Hidrolika Indopanet
win:
  target:
    - target: nsis
      arch:
        - x64
    - target: portable
      arch:
        - x64
nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  createDesktopShortcut: true
  createStartMenuShortcut: true
  shortcutName: Indopanet Hidrolika Air Minum
portable:
  artifactName: Indopanet-Portable-\${version}-x64.exe
`;

const BUILD_BAT = `@echo off
title Indopanet Windows .exe Builder - Copyright (c) ZeecDev (MIT)
echo =====================================================================
echo   INDOPANET DESKTOP INSTALLER BUILDER (.exe)
echo   Simulasi Hidrolika Jaringan Air Minum Indonesia
echo   Copyright (c) ZeecDev - Lisensi MIT Open Source
echo =====================================================================
echo.
call npm install
if %errorlevel% neq 0 pause & exit /b 1
call npm run build:exe
if %errorlevel% neq 0 pause & exit /b 1
echo [SELESAI] File .exe tersedia pada folder release\\
explorer release
pause
`;

const MIT_LICENSE_TXT = `MIT License

Copyright (c) 2026 ZeecDev — Indopanet

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

const README_EXE_TXT = `INDOPANET DESKTOP WINDOWS (.EXE) PACKAGING KIT — © ZEECDEV (MIT)
=================================================================

1. Paket ZIP ini berisi konfigurasi Electron + electron-builder siap pakai:
   - electron/main.cjs
   - electron/preload.cjs
   - electron-builder.yml
   - Build-Indopanet-Exe.bat
   - LICENSE-MIT.txt

2. Cara mengompilasi installer Windows (.exe) secara lokal di PC Windows:
   a. Ekstrak isi kit ini ke folder sumber kode Indopanet Anda (atau jalankan di repositori proyek).
   b. Pastikan Node.js LTS (>= v20) terpasang.
   c. Klik dua kali "Build-Indopanet-Exe.bat" atau jalankan di terminal:
        npm install && npm run build:exe
   d. Hasil kompilasi Installer NSIS (.exe) dan Portable (.exe) akan muncul di folder:
        release\\Indopanet Setup x64.exe
        release\\Indopanet-Portable-x64.exe

Catatan Transparansi Teknis:
Browser web tidak dapat mengompilasi biner native Windows PE (.exe) secara langsung di memori
tanpa compiler desktop Electron/NSIS. Oleh karena itu tombol "Unduh .exe" menyediakan Kit
Konfigurasi Electron siap-kompilasi beserta skrip otomatis Windows (.bat).
`;

export const DesktopExeModal: React.FC<DesktopExeModalProps> = ({
  isOpen,
  lang = 'id',
  onClose,
  onToast,
}) => {
  const [downloaded, setDownloaded] = useState(false);

  if (!isOpen) return null;

  const isEn = lang === 'en';

  const handleDownloadExeKit = () => {
    const zipBytes = buildZipArchive([
      { path: 'electron/main.cjs', content: ELECTRON_MAIN_CJS },
      { path: 'electron/preload.cjs', content: ELECTRON_PRELOAD_CJS },
      { path: 'electron-builder.yml', content: ELECTRON_BUILDER_YML },
      { path: 'Build-Indopanet-Exe.bat', content: BUILD_BAT },
      { path: 'LICENSE-MIT.txt', content: MIT_LICENSE_TXT },
      { path: 'README-WINDOWS-EXE.txt', content: README_EXE_TXT },
    ]);
    const copy = new Uint8Array(zipBytes.byteLength);
    copy.set(zipBytes);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    downloadBlobFile('Indopanet-Desktop-Exe-Kit-ZeecDev.zip', blob);
    setDownloaded(true);
    onToast(
      isEn
        ? 'Windows .exe Builder Kit (Indopanet-Desktop-Exe-Kit-ZeecDev.zip) downloaded.'
        : 'Paket Builder Windows .exe (Indopanet-Desktop-Exe-Kit-ZeecDev.zip) diunduh.'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Download Windows Desktop App (.exe)' : 'Unduh Aplikasi Desktop Windows (.exe)'}
      className="fixed inset-0 z-[1000] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-sky-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800/80 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-sky-200/80 dark:border-sky-900/60 bg-gradient-to-r from-sky-100/90 to-cyan-50/90 dark:from-slate-950 dark:to-sky-950/40 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MonitorDown className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Indopanet Desktop Windows (.exe) · © ZeecDev
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close Desktop Download' : 'Tutup Unduh Desktop'}
            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 bg-white/85 dark:bg-slate-900/85">
          <div className="p-3 rounded-lg bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 space-y-1.5">
            <div className="font-semibold text-sky-900 dark:text-cyan-200">
              {isEn
                ? '100% Offline Windows Desktop (NSIS Setup & Portable .exe)'
                : '100% Luring di Desktop Windows (NSIS Setup & Portable .exe)'}
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  The entire Indopanet project includes full Electron &amp;{' '}
                  <span className="font-mono">electron-builder.yml</span> configuration targeting Windows x64 NSIS Installer and Portable{' '}
                  <span className="font-mono">.exe</span> builds with zero cloud and zero login.
                </>
              ) : (
                <>
                  Seluruh proyek Indopanet telah dilengkapi konfigurasi resmi Electron &amp;{' '}
                  <span className="font-mono">electron-builder.yml</span> (target Windows x64 NSIS Installer dan Portable <span className="font-mono">.exe</span>) tanpa cloud dan tanpa login.
                </>
              )}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <Terminal className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
              <span>
                {isEn
                  ? 'How to Build the Windows (.exe) Binary Locally'
                  : 'Cara Membangun Biner Windows (.exe) di PC Lokal'}
              </span>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 text-cyan-200 font-mono text-[11px] overflow-x-auto">
{isEn
  ? `# 1. From the Indopanet project folder on Windows:
npm install
npm run build:exe

# 2. Or double-click Build-Indopanet-Exe.bat
# Output: release\\Indopanet-Portable-x64.exe & Setup .exe`
  : `# 1. Dari direktori proyek Indopanet di Windows:
npm install
npm run build:exe

# 2. Atau klik dua kali Build-Indopanet-Exe.bat
# Output: release\\Indopanet-Portable-x64.exe & Setup .exe`}
            </pre>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Technical note: sandboxed web browsers cannot natively link Windows PE (.exe) binaries in memory, so this download provides the complete ready-to-compile Electron packaging kit and Windows .bat builder.'
                : 'Catatan teknis: browser web sandbox tidak mengompilasi biner Windows PE (.exe) secara langsung, sehingga unduhan di bawah mengemas paket konfigurasi Electron + skrip .bat siap kompilasi.'}
            </p>
          </div>

          <div className="p-3 rounded-lg border border-sky-200/80 dark:border-slate-800 bg-sky-50/40 dark:bg-slate-950/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {isEn
                  ? 'Copyright © ZeecDev · MIT Open Source License (100% Free)'
                  : 'Copyright © ZeecDev · Lisensi MIT Open Source (Gratis Penuh)'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 border border-sky-200 dark:border-slate-700 rounded-md hover:bg-sky-50 dark:hover:bg-slate-800 font-medium"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
            <button
              type="button"
              onClick={handleDownloadExeKit}
              className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md shadow-xs"
            >
              {downloaded ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              <span>
                {isEn ? 'Download .exe Builder Kit (.zip)' : 'Unduh Paket Builder .exe (.zip)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
