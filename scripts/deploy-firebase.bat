@echo off
cd /d "%~dp0.."
title Deploy Gudang Farmasi ke Firebase Hosting
echo ========================================================
echo   BUILD ^& DEPLOY GUDANG FARMASI PKM SEKAR KE FIREBASE
echo   Target Project: gudangfarmasi-pkmsekar
echo ========================================================
echo.

echo [1/2] Memulai kompilasi proyek (scripts/build.js)...
node scripts/build.js
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Build gagal! Proses deploy dibatalkan.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/2] Memulai deploy ke Firebase Hosting...
call npx --yes firebase-tools deploy --project gudangfarmasi-pkmsekar
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [INFO] Mencoba eksekusi firebase CLI global...
    call firebase deploy --project gudangfarmasi-pkmsekar
)

echo.
echo ========================================================
echo   PROSES DEPLOY SELESAI!
echo ========================================================
pause
