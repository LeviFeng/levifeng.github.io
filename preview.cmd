@echo off
setlocal
cd /d "%~dp0"
where.exe node >nul 2>nul
if errorlevel 1 goto open
if not exist "node_modules\markdown-it" goto open
node scripts\build.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
:open
if exist "dist\index.html" (
  start "" "%~dp0dist\index.html"
) else (
  echo Install Node.js and run pnpm install and pnpm build first.
  pause
)
