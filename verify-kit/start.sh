#!/bin/sh
# HEOM verification kit: start on macOS or Linux.  Run:  sh start.sh
cd "$(dirname "$0")" || exit 1
PY=$(command -v python3 || command -v python) || { echo "Python 3 not found. Install it, then run this again. Meanwhile open app/index.html to see the recorded results."; exit 1; }
[ -x .venv/bin/python ] || { echo "First run: making a private Python folder for the kit (.venv)..."; "$PY" -m venv .venv || exit 1; }
.venv/bin/python -c "import qutip, numpy" 2>/dev/null || { echo "Installing QuTiP and numpy (first time only, needs internet, a few minutes)..."; .venv/bin/python -m pip install -q -r requirements.txt || echo "Could not install QuTiP. The app still opens, but only Replay mode will work."; }
exec .venv/bin/python server.py
