@echo off
setlocal
title MORES Ecosystem shortcut
set "MORES_DIR=%~dp0"

powershell -NoProfile -Command "$d = $env:MORES_DIR; $s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'MORES Ecosystem.lnk')); $s.TargetPath = Join-Path $d 'Start-MORES.bat'; $s.WorkingDirectory = $d; $s.IconLocation = Join-Path $d 'app\mores.ico'; $s.WindowStyle = 7; $s.Save()"
if errorlevel 1 (
  echo Could not create the shortcut. You can still open Start-MORES.bat directly.
) else (
  echo Done. MORES Ecosystem is on your desktop. Keep this folder where it is.
)
pause
endlocal
