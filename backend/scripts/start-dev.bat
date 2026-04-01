@echo off
cd /d "%~dp0.."
echo ========================================
echo    KHOI DONG BACKEND + NGROK
echo ========================================

echo [1/4] Khoi dong ngrok...
start "ngrok" cmd /c "ngrok http 3001"

timeout /t 3 /nobreak > nul

echo [2/4] Lay URL ngrok...
curl -s http://localhost:4040/api/tunnels > temp_ngrok.json 2>nul
if not exist temp_ngrok.json (
  echo Loi: Khong lay duoc thong tin ngrok. Hay chay "ngrok http 3001" truoc trong cua so khac.
  pause
  exit /b 1
)

echo [3/4] Cap nhat .env...
node scripts/update-ngrok-env.js
if errorlevel 1 (
  del temp_ngrok.json 2>nul
  pause
  exit /b 1
)

del temp_ngrok.json 2>nul

echo [4/4] Khoi dong NestJS...
npm run start:dev
