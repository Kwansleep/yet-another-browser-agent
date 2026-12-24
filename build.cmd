@echo off
rem Puts each extension together: the shared code plus the files only that browser needs.
rem Run it after changing anything in src, then reload the extension. The Linux version is build.sh.
set "ROOT=%~dp0"
for %%B in (firefox chromium) do (
  robocopy "%ROOT%src\shared" "%ROOT%%%B-extension" /MIR >nul
  robocopy "%ROOT%src\%%B" "%ROOT%%%B-extension" /E >nul
  if errorlevel 8 exit /b 1
)
echo Built firefox-extension and chromium-extension
