@echo off
setlocal
cd /d "%~dp0"

set "APP_URL=http://127.0.0.1:5000"
set "PYTHON=%~dp0myvenv\Scripts\python.exe"
if not exist "%PYTHON%" set "PYTHON=python"

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri '%APP_URL%/healthz' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>nul
if errorlevel 1 start "Healvia Server" /min "%PYTHON%" "%~dp0app.py"

powershell -NoProfile -Command "$url = '%APP_URL%'; for ($i = 0; $i -lt 30; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri ($url + '/healthz') -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process $url; exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 (
    echo Healvia did not start. Check that Python and the requirements are installed.
    pause
)
