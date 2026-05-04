@echo off
setlocal enabledelayedexpansion

echo.
echo  ============================================================
echo   ENIGMA Simulator — Launcher
echo  ============================================================
echo.

:: ── 1. Check for Node.js ────────────────────────────────────────────────────
where node >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Node.js was not found on this system.
    echo.
    echo  Please install Node.js from https://nodejs.org
    echo  The LTS version is recommended.
    echo.
    echo  After installation, restart this script.
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -e "process.stdout.write(process.version)"') do set NODE_VER=%%v
echo  Node.js found: %NODE_VER%

:: ── 2. Check Node version (require v14+) ────────────────────────────────────
for /f "tokens=1 delims=." %%m in ("%NODE_VER:v=%") do set NODE_MAJOR=%%m
if %NODE_MAJOR% LSS 14 (
    echo.
    echo  [ERROR] Node.js v14 or higher is required.
    echo  Current version: %NODE_VER%
    echo  Please update at https://nodejs.org
    echo.
    pause
    exit /b 1
)

:: ── 3. Check serve.js exists ────────────────────────────────────────────────
if not exist "%~dp0serve.js" (
    echo.
    echo  [ERROR] serve.js not found next to this launcher.
    echo  Make sure all Enigma files are in the same folder.
    echo.
    pause
    exit /b 1
)

:: ── 4. Check if Enigma is already running on ports 3000-3009 ────────────────
set EXISTING_PORT=
for /l %%p in (3000,1,3009) do (
    if "!EXISTING_PORT!"=="" (
        node -e "const h=require('http'); const r=h.get('http://localhost:%%p/',res=>{ process.stdout.write('%%p'); process.exit(0); }); r.on('error',()=>process.exit(1)); setTimeout(()=>process.exit(1),400);" >nul 2>&1
        if not errorlevel 1 (
            set EXISTING_PORT=%%p
        )
    )
)

if not "!EXISTING_PORT!"=="" (
    echo  Enigma is already running at http://localhost:!EXISTING_PORT!
    echo  Opening browser…
    start "" "http://localhost:!EXISTING_PORT!"
    echo.
    goto :done
)

:: ── 5. Start server and capture the port it bound to ────────────────────────
echo.
echo  Starting server…

set TMPOUT=%TEMP%\enigma_port_%RANDOM%.txt
start "" /b cmd /c "node "%~dp0serve.js" > "%TMPOUT%" 2>&1 & type "%TMPOUT%" & pause"

:: Wait for the PORT: token (up to 5 seconds)
set PORT_LINE=
set /a WAIT=0
:waitloop
timeout /t 1 /nobreak >nul
set /a WAIT+=1
if exist "%TMPOUT%" (
    for /f "tokens=*" %%L in ('findstr /b "PORT:" "%TMPOUT%" 2^>nul') do set PORT_LINE=%%L
)
if "!PORT_LINE!"=="" if %WAIT% LSS 5 goto waitloop

:: ── 6. Parse the port ────────────────────────────────────────────────────────
if "!PORT_LINE!"=="" (
    echo  [ERROR] Server did not start in time.
    echo  Check the server window for details.
    echo.
    pause
    exit /b 1
)

set PORT_VAL=!PORT_LINE:PORT:=!
if "!PORT_VAL!"=="NONE" (
    echo.
    echo  [ERROR] Ports 3000-3009 are all in use.
    echo  Please free a port and try again.
    echo.
    pause
    exit /b 1
)

echo  Server bound to port !PORT_VAL!

:: ── 7. Open the browser ──────────────────────────────────────────────────────
set URL=http://localhost:!PORT_VAL!
echo  Opening browser at !URL!
start "" "!URL!"

echo.
echo  The server is running in the background.
echo  Close the black server window (or press Ctrl+C in it) to stop.
echo.

:done
endlocal
