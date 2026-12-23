@echo off
setlocal
title MORES Ecosystem mock-up
set "MORES_PAGE=%~dp0app\MORES-Ecosystem.html"

if not exist "%MORES_PAGE%" (
  echo The app folder is missing. Unzip everything first, then run this file again.
  pause
  exit /b 1
)

rem Opens in its own window with Edge or Chrome. Falls back to your default browser.
powershell -NoProfile -Command "$u = ([uri]$env:MORES_PAGE).AbsoluteUri; foreach ($b in 'msedge','chrome') { try { Start-Process $b -ArgumentList ('--app=' + $u) -ErrorAction Stop; exit 0 } catch {} }; exit 1"
if errorlevel 1 start "" "%MORES_PAGE%"
endlocal
