@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"
echo [i] OVERDRIVE dev console - http://localhost:8123

REM ---- 1. dev server -----------------------------------------------
echo [1/3] Dev server
set "PYTHON="
for /f "delims=" %%i in ('where python 2^>nul') do if not defined PYTHON set "PYTHON=%%i"
if not defined PYTHON if exist "%USERPROFILE%\miniconda3\python.exe" set "PYTHON=%USERPROFILE%\miniconda3\python.exe"
if not defined PYTHON set "PYTHON=python"
echo   python: !PYTHON!

REM A previous run may still own the port. Reuse it instead of launching a
REM second server that would fail to bind while this console claims success.
netstat -ano | findstr "LISTENING" | findstr ":8123" >nul
if !errorlevel! equ 0 (
    echo   port 8123 already served - reusing the running server
) else (
    start "" cmd /c ""!PYTHON!" -m http.server 8123 --directory "%~dp0." > "%~dp0server.log" 2>&1"
    echo   started on http://localhost:8123
)

REM ---- 2. validation ------------------------------------------------
echo [2/3] Validation
set "NODE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"
if defined NODE (
    for /f "delims=" %%a in ('"!NODE!" --version 2^>nul') do echo   node %%a
    for %%T in (world physics walk sim) do (
        if exist "test\%%T.mjs" (
            "!NODE!" test\%%T.mjs >nul 2>&1
            if !errorlevel! equ 0 (echo   %%T: OK) else (echo   %%T: FAILED - run node test\%%T.mjs for details)
        )
    )
) else (
    echo   node not found - validation skipped
)

REM ---- 3. ready -----------------------------------------------------
echo [3/3] Ready
echo   Build studio: START ENGINE / BUILD ^& DRIVE / EXPLORE ON FOOT
echo   On foot: WASD walk, SHIFT sprint, C/V recolor, H back in the car
echo   Stop server: netstat -ano ^| findstr :8123, then taskkill /f /pid PID
start "" http://localhost:8123
pause
