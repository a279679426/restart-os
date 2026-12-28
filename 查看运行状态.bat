@echo off
setlocal
cd /d "%~dp0"
node scripts/windows-control.mjs status
pause
