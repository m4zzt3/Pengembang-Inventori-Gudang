@echo off
echo ==============================================
echo       AUTOMATIC GIT PUSH TO GITHUB
echo ==============================================
echo.

:: Get commit message from user
set /p commit_msg="Masukkan pesan commit (atau tekan Enter untuk 'Update otomatis'): "

:: Default message if empty
if "%commit_msg%"=="" set commit_msg=Update otomatis

echo.
echo Menambahkan file ke Git...
git add .

echo.
echo Membuat commit dengan pesan: "%commit_msg%"
git commit -m "%commit_msg%"

echo.
echo Melakukan push ke GitHub (branch main)...
git push origin main

echo.
echo ==============================================
echo    Push selesai! Vercel akan otomatis deploy.
echo ==============================================
echo.
pause
