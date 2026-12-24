@echo off
rem Puts each extension together: the shared code plus the files only that browser needs.
rem Run it after changing anything in shared, firefox-extension or chromium-extension, then reload the extension.
set "ROOT=%~dp0"
for %%B in (firefox-extension chromium-extension) do (
  robocopy "%ROOT%shared" "%ROOT%build\%%B" /MIR >nul
  robocopy "%ROOT%%%B" "%ROOT%build\%%B" /E >nul
  if errorlevel 8 exit /b 1
)
echo Built build\firefox-extension and build\chromium-extension
