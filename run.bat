@echo off
setlocal

set "ROOT=%~dp0"

if not exist "%ROOT%frontend\package.json" (
    echo Frontend folder or package.json not found.
    echo Expected: "%ROOT%frontend"
    pause
    exit /b 1
)

if not exist "%ROOT%backend\gradlew.bat" (
    echo Backend folder or Gradle wrapper not found.
    echo Expected: "%ROOT%backend"
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo npm is not installed or not available in PATH.
    pause
    exit /b 1
)

where node.exe >nul 2>&1
if errorlevel 1 (
    echo Node.js is not installed or not available in PATH.
    pause
    exit /b 1
)

node.exe -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit((major === 22 && minor >= 22) || (major === 24 && minor >= 11) || major > 24 ? 0 : 1)"
if errorlevel 1 (
    echo Your Node.js version is not supported by the frontend.
    echo Install Node.js 22.22+ or 24.11+, then run this file again.
    pause
    exit /b 1
)

where java >nul 2>&1
if errorlevel 1 (
    echo Java is not installed or not available in PATH.
    pause
    exit /b 1
)

set "ROLLEDOWN_BINDING=%ROOT%frontend\node_modules\@rolldown\binding-win32-x64-msvc\rolldown-binding.win32-x64-msvc.node"
for /f "delims=" %%A in ('node.exe -p "process.arch"') do set "NODE_ARCH=%%A"
if /i "%NODE_ARCH%"=="arm64" set "ROLLEDOWN_BINDING=%ROOT%frontend\node_modules\@rolldown\binding-win32-arm64-msvc\rolldown-binding.win32-arm64-msvc.node"

if not exist "%ROLLEDOWN_BINDING%" (
    echo Installing or repairing frontend dependencies...
    pushd "%ROOT%frontend"
    call npm.cmd ci --include=optional
    if errorlevel 1 (
        popd
        echo Frontend dependencies could not be installed.
        pause
        exit /b 1
    )
    popd
)

if not exist "%ROLLEDOWN_BINDING%" (
    echo The Rolldown native binding is still missing.
    echo Check your npm install output, then try running this file again.
    pause
    exit /b 1
)

echo Starting WILQ frontend and backend...

start "WILQ Frontend" cmd /k "pushd ""%ROOT%frontend"" && call npm.cmd run dev -- --open"
start "WILQ Backend" cmd /k "pushd ""%ROOT%backend"" && call gradlew.bat bootRun"

echo Both applications have been launched in separate terminals.
endlocal
