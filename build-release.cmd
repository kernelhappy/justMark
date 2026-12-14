@echo off
rem Double-click: quit the tray (a running exe can't be overwritten), build the release exe, start it again.
rem A copy of the exe goes to release\builds\ (named with the version; a rebuild of that version replaces it).
cd /d "%~dp0"
rem Quit any justMark: only one copy can run, and a running one locks its exe. Forced and waited for: a plain taskkill
rem only asks, and the tray copy didn't go (the build then failed on the locked exe). Open editors close unsaved, as tray Quit does.
taskkill /f /im justmark.exe >nul 2>&1
powershell -NoProfile -Command "Wait-Process justmark -Timeout 10 -ErrorAction SilentlyContinue; exit 0"
rem Same RUSTFLAGS as promote.cmd, so switching between the two doesn't force a full rebuild.
set "CARGO_ENCODED_RUSTFLAGS=--remap-path-prefix=%USERPROFILE%=~"
call npx tauri build --no-bundle
if errorlevel 1 (
  echo.
  echo Build failed.
  pause
  exit /b 1
)
rem The copy is only for finding it: the one started stays under target\, which is what makes it a dev exe (it leaves
rem Start at login and the right-click entry pointing at the installed copy).
for /f "delims=" %%v in ('powershell -NoProfile -Command "(Get-Content -Raw src-tauri\tauri.conf.json | ConvertFrom-Json).version"') do set ver=%%v
if not exist "release\builds" mkdir "release\builds"
copy /y "src-tauri\target\release\justmark.exe" "release\builds\justMark_%ver%_x64.exe" >nul || echo Could not copy the exe to release\builds.
start "" "src-tauri\target\release\justmark.exe"
