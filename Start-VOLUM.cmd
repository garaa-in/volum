@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
 echo Install the Python environment first. See README.md
 pause
 exit /b 1
)
set "VOLUM_MODE=local"
".venv\Scripts\python.exe" scripts\start.py
if errorlevel 1 pause
