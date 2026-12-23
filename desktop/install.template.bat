@echo off
setlocal
title MORES Ecosystem
set "MORES_SELF=%~f0"
echo Putting MORES Ecosystem on your desktop...

powershell -NoProfile -Command "$ErrorActionPreference = 'Stop'; $o = [StringComparison]::Ordinal; $t = [IO.File]::ReadAllText($env:MORES_SELF); $i = '::MORES-' + 'ICON::'; $h = '::MORES-' + 'PAGE::'; $a = $t.IndexOf($i, $o); $b = $t.IndexOf($h, $o); if ($a -lt 0 -or $b -lt 0) { throw 'This file is incomplete. Download it again.' }; $d = Join-Path $env:LOCALAPPDATA 'MORES-Ecosystem'; [void][IO.Directory]::CreateDirectory($d); $ico = Join-Path $d 'mores.ico'; $page = Join-Path $d 'MORES-Ecosystem.html'; [IO.File]::WriteAllBytes($ico, [Convert]::FromBase64String($t.Substring($a + $i.Length, $b - $a - $i.Length).Trim())); [IO.File]::WriteAllText($page, $t.Substring($b + $h.Length).TrimStart()); $exe = ''; foreach ($n in 'msedge.exe', 'chrome.exe') { foreach ($r in 'HKLM:', 'HKCU:') { if (-not $exe) { $k = Get-ItemProperty ($r + '\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\' + $n) -ErrorAction SilentlyContinue; if ($k) { $p = ([string]$k.'(default)').Trim([char]34); if ($p -and (Test-Path -LiteralPath $p)) { $exe = $p } } } } }; $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'MORES Ecosystem.lnk'; $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk); if ($exe) { $s.TargetPath = $exe; $c = [string][char]37 + '3A'; $u = 'file:///' + ((($page -split '[\\/]') | Where-Object { $_ } | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/').Replace($c, ':'); $s.Arguments = '--app=' + $u } else { $s.TargetPath = $page }; $s.WorkingDirectory = $d; $s.IconLocation = $ico + ',0'; $s.Save(); if (-not (Test-Path -LiteralPath $lnk)) { throw 'Windows did not keep the desktop icon.' }; Write-Host ('Done. The icon is here: ' + $lnk); Start-Process -FilePath $lnk"
if errorlevel 1 (
  echo.
  echo It did not work. Please send a photo of this window.
) else (
  echo The app is opening now. Next time, use the MORES Ecosystem icon on your desktop.
)
echo.
pause
exit /b
