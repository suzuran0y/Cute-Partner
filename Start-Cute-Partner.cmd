@echo off
setlocal
powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0apps\desktop\launch.ps1"
exit /b %errorlevel%
