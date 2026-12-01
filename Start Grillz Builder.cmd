@echo off
REM Double-click this file to run the grillz builder on this computer.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing for the first time. This takes a minute...
  call npm install --no-audit --no-fund
)
echo.
echo The builder will open at http://localhost:3000/grillz-builder
echo Keep this window open while you use it. Close it to stop.
echo.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000/grillz-builder"
call npm run dev
