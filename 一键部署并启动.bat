@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Restart OS - Windows Server
set "APP_PORT=11155"
set "CI=true"
echo Restart OS - Native Node.js deployment
echo.
if not exist ".env.local" goto missing_env
where node >nul 2>nul
if errorlevel 1 goto missing_node
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>=24||(a===22&&b>=16)?0:1)"
if errorlevel 1 goto missing_node
where npm >nul 2>nul
if errorlevel 1 goto missing_node
if not exist "node_modules\vinext\package.json" (
  echo [1/3] Installing dependencies. Internet connection required.
  call npm ci --include=dev --ignore-scripts
  if errorlevel 1 goto failed
)
node -e "try{const m=require('./dist/server/restart-deployment.json');process.exit(m.runtime==='node'&&m.version===require('./package.json').version?0:1)}catch{process.exit(1)}"
if errorlevel 1 (
  echo [2/3] Building Node.js version.
  call npm run build:windows
  if errorlevel 1 goto failed
)
echo [2/3] Checking SQLite database.
call npm run db:migrate:windows
if errorlevel 1 goto failed
net session >nul 2>nul
if not errorlevel 1 (
  netsh advfirewall firewall show rule name="RestartOS-%APP_PORT%" >nul 2>nul
  if errorlevel 1 netsh advfirewall firewall add rule name="RestartOS-%APP_PORT%" dir=in action=allow protocol=TCP localport=%APP_PORT% >nul
)
echo [3/3] Starting website.
echo Local:  http://127.0.0.1:%APP_PORT%/
echo Public: http://YOUR_SERVER_IP:%APP_PORT%/
echo Keep this window open. Press Ctrl+C to stop.
call npm run start:windows -- -H 0.0.0.0 -p %APP_PORT%
if errorlevel 1 goto failed
exit /b 0
:missing_env
echo ERROR: .env.local is missing. Extract the entire package.
goto failed
:missing_node
echo ERROR: Install Node.js 24 LTS from https://nodejs.org/ (22.16+ also supported).
goto failed
:failed
echo.
echo Deployment failed. Read the error above.
echo Do not share API keys from .env.local.
pause
exit /b 1
