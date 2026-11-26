@echo off
setlocal DisableDelayedExpansion
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\install_models_windows.ps1" -Model classifier
set "installer_exit=%errorlevel%"
echo.
pause
exit /b %installer_exit%
