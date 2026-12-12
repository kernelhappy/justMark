@echo off
rem Double-click: build the release files into dist\<version>\ (exe, installer, portable zip). Installs nothing; quits only
rem a dev copy running from target\release. Older versions' folders are kept; rebuilding a version replaces its files.
cd /d "%~dp0"
rem A dev copy running from target\release (build-release.cmd starts one) locks the exe cargo has to replace: quit it,
rem forced and waited for, as the other scripts do. The installed copy keeps running.
powershell -NoProfile -Command "Get-Process justmark -ErrorAction SilentlyContinue | Where-Object Path -eq \"$PWD\src-tauri\target\release\justmark.exe\" | ForEach-Object { $_.Kill(); $_.WaitForExit(10000) } | Out-Null; exit 0"
rem Same RUSTFLAGS as promote.cmd and build-release.cmd: keeps the user profile path out of the exe, no full rebuild.
set "CARGO_ENCODED_RUSTFLAGS=--remap-path-prefix=%USERPROFILE%=~"
call npx tauri build
if errorlevel 1 (
  echo.
  echo Build failed.
  pause
  exit /b 1
)
for /f "delims=" %%v in ('powershell -NoProfile -Command "(Get-Content -Raw src-tauri\tauri.conf.json | ConvertFrom-Json).version"') do set ver=%%v
set out=dist\%ver%
if not exist "%out%" mkdir "%out%"
copy /y "src-tauri\target\release\justmark.exe" "%out%\" >nul
copy /y "src-tauri\target\release\bundle\nsis\justMark_%ver%_x64-setup.exe" "%out%\" >nul
powershell -NoProfile -Command "Compress-Archive -Force -Path src-tauri\target\release\justmark.exe, LICENSE -DestinationPath '%out%\justMark_%ver%_x64-portable.zip'"
if errorlevel 1 (
  echo.
  echo Copy or zip failed.
  pause
  exit /b 1
)
echo.
dir /b "%out%"
pause
