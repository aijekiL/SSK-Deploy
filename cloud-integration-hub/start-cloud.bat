@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-cloud.ps1" %*
set "SSK_START_EXIT=%ERRORLEVEL%"
if not "%SSK_START_EXIT%"=="0" echo Cloud startup failed. Check the message above and the logs folder.
pause
exit /b %SSK_START_EXIT%
