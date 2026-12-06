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

where java >nul 2>&1
if errorlevel 1 (
    echo Java is not installed or not available in PATH.
    pause
    exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
    echo Installing frontend dependencies...
    pushd "%ROOT%frontend"
    call npm.cmd install
    if errorlevel 1 (
        popd
        echo Frontend dependencies could not be installed.
        pause
        exit /b 1
    )
    popd
)

echo Starting WILQ frontend and backend...

start "WILQ Frontend" cmd /k "pushd ""%ROOT%frontend"" && call npm.cmd run dev"
start "WILQ Backend" cmd /k "pushd ""%ROOT%backend"" && call gradlew.bat bootRun"

echo Both applications have been launched in separate terminals.
endlocal
