@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 20 or newer to use this development helper.
  echo The extension itself does not need Node.js.
  pause
  exit /b 1
)
node "%~dp0tools\save_snapshot.mjs"
if errorlevel 1 (
  echo The draft was not saved successfully. Read the message above.
  pause
  exit /b 1
)
echo.
echo Continue editing Working Draft. The saved copy stays local.
pause
