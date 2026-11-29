@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 20 or newer first. & pause & exit /b 1)
if not exist .env (echo GEMINI_API_KEY=YOUR_KEY_HERE> .env & notepad .env)
start "" http://localhost:8787
node --env-file=.env server.mjs
pause
