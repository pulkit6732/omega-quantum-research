@echo off
setlocal
cd /d "%~dp0"
title HEOM verification kit
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY (
  echo Python 3 was not found. Install it from https://www.python.org/downloads/ ^(tick "Add python.exe to PATH"^), then double-click this file again.
  echo Meanwhile you can open app\index.html in your browser to look at the recorded results.
  pause & exit /b 1
)
if not exist .venv\Scripts\python.exe (
  echo First run: making a private Python folder for the kit ^(.venv^)...
  %PY% -m venv .venv || (echo Could not create .venv & pause & exit /b 1)
)
.venv\Scripts\python.exe -c "import qutip, numpy" >nul 2>nul && goto run
echo Installing QuTiP and numpy ^(first time only, needs internet, a few minutes^)...
.venv\Scripts\python.exe -m pip install -q -r requirements.txt || echo Could not install QuTiP. The app still opens, but only Replay mode will work.
:run
.venv\Scripts\python.exe server.py
pause
