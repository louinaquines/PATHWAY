@echo off
title PATHWAY Automatic Testing
cd /d "%~dp0"

echo [1/5] Unpacking the test scripts...
powershell -NoProfile -Command "Expand-Archive -Force '%~dp0selenium_tests.zip' '%~dp0'"
if not exist "%~dp0screenshots" mkdir "%~dp0screenshots"

set PY=python
where python >nul 2>nul || set PY=py

echo [2/5] Installing test tools (first time only)...
%PY% -m pip install --quiet selenium pillow python-docx

echo [3/5] Starting the student app in another window (keep it open)...
start "PATHWAY student app - keep open" cmd /k "cd /d "%~dp0..\PATHWAY-master" && npx expo start --web --port 8082"

echo [4/5] Waiting 60 seconds for the student app to load...
timeout /t 60

echo [5/5] Running all test cases...
cd /d "%~dp0selenium_tests"
%PY% run_all.py %*

echo.
echo DONE. Screenshots folder: %~dp0screenshots
echo Appendix with screenshots: %~dp0PATHWAY-Appendix-D-E-Testing-FILLED.docx
pause
