@echo off
title Indopanet Windows .exe Builder - Copyright (c) ZeecDev (MIT)
echo =====================================================================
echo   INDOPANET DESKTOP INSTALLER BUILDER (.exe)
echo   Simulasi Hidrolika Jaringan Air Minum Indonesia
echo   Copyright (c) ZeecDev - Lisensi MIT Open Source (100%% Gratis/Lokal)
echo =====================================================================
echo.
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [GALAT] Node.js tidak ditemukan. Pasang Node.js LTS terlebih dahulu dari https://nodejs.org
  pause
  exit /b 1
)
echo [1/3] Memasang dependensi proyek...
call npm install
if %errorlevel% neq 0 (
  echo [GALAT] npm install gagal.
  pause
  exit /b 1
)
echo [2/3] Mengompilasi bundel aplikasi web (Vite)...
call npm run build
if %errorlevel% neq 0 (
  echo [GALAT] Vite build gagal.
  pause
  exit /b 1
)
echo [3/3] Mengemas Windows Installer & Portable (.exe) via Electron Builder...
call npx --yes electron-builder --win
if %errorlevel% neq 0 (
  echo [GALAT] Pengemasan .exe gagal.
  pause
  exit /b 1
)
echo.
echo [SELESAI] File installer Indopanet .exe tersedia di folder: release\
explorer release
pause
