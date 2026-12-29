@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18+ required. See README.md. No files changed.
  pause
  exit /b 1
)
node "%~dp0install.mjs"
set "rc=%errorlevel%"
if not "%~1"=="--batch" pause
exit /b %rc%
