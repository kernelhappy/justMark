@echo off
rem Double-click: quit any justMark (dev or stable), build the installer, install it silently as the stable
rem copy (%LOCALAPPDATA%\justMark) and start it. Later runs update in place, keeping your shortcuts as they are.
cd /d "%~dp0"
rem Quit any justMark: only one copy can run, and a running one locks its exe. Forced and waited for: a plain taskkill
rem only asks, and the tray copy didn't go (the build then failed on the locked exe). Open editors close unsaved, as tray Quit does.
taskkill /f /im justmark.exe >nul 2>&1
powershell -NoProfile -Command "Wait-Process justmark -Timeout 10 -ErrorAction SilentlyContinue; exit 0"
rem Keep the user profile path (username) out of the exe's embedded dependency paths. Same flags as
rem build-release.cmd, so switching between the two doesn't force a full rebuild.
set "CARGO_ENCODED_RUSTFLAGS=--remap-path-prefix=%USERPROFILE%=~"
call npx tauri build
if errorlevel 1 (
  echo.
  echo Build failed.
  pause
  exit /b 1
)
for /f "delims=" %%f in ('dir /b /od "src-tauri\target\release\bundle\nsis\*-setup.exe"') do set setup=%%f
set upd=
if exist "%LOCALAPPDATA%\justMark\justmark.exe" set upd=/UPDATE
"src-tauri\target\release\bundle\nsis\%setup%" /S %upd% /R
