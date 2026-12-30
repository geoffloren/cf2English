@echo off
cd /d "%~dp0"
set "runtime=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%runtime%" set "runtime=node.exe"
curl.exe -fs --max-time 3 http://127.0.0.1:4173/src/main.js -o NUL
if errorlevel 1 (
  start "Game server - keep this window open" /min "%runtime%" server.js
  timeout /t 1 /nobreak >NUL
)
start "" http://127.0.0.1:4173/
