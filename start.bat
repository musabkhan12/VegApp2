@echo off
title Sabzi shop
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js first: https://nodejs.org & pause & exit /b 1)
echo Closing any older copy of the shop...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$c = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $p = Get-Process -Id $c.OwningProcess; $ok = $false; try { $ok = (Invoke-RestMethod http://localhost:3000/api/health -TimeoutSec 3).ok } catch {}; if ($p.ProcessName -eq 'node' -and $ok) { Stop-Process -Id $p.Id -Force; Start-Sleep -Seconds 1 } else { Write-Host 'Another program is using port 3000. Close it first.' } }"
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
node --env-file-if-exists=.env server.js
pause
