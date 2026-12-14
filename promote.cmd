@echo off
rem Double-click: quit any justMark (dev or stable), build the installer, install it silently as the stable
rem copy (%LOCALAPPDATA%\justMark) and start it. Later runs update in place, keeping your shortcuts as they are.
rem Copies go to release\installers\ (the setup exe) and release\builds\ (the exe, named with the version).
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
for /f "delims=" %%v in ('powershell -NoProfile -Command "(Get-Content -Raw src-tauri\tauri.conf.json | ConvertFrom-Json).version"') do set ver=%%v
if not exist "release\builds" mkdir "release\builds"
if not exist "release\installers" mkdir "release\installers"
copy /y "src-tauri\target\release\justmark.exe" "release\builds\justMark_%ver%_x64.exe" >nul || echo Could not copy the exe to release\builds.
copy /y "src-tauri\target\release\bundle\nsis\%setup%" "release\installers\" >nul || echo Could not copy the installer to release\installers.
set upd=
if exist "%LOCALAPPDATA%\justMark\justmark.exe" set upd=/UPDATE
"src-tauri\target\release\bundle\nsis\%setup%" /S %upd% /R
