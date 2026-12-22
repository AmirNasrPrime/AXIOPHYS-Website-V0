#!/bin/bash
# =============================================================================
#  PRIME-CAE — local launcher
#  Double-click this file. It starts a local server in this folder and opens
#  the site. Nothing is installed and nothing leaves the machine.
# =============================================================================
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE" || { echo "Could not enter $HERE"; exit 1; }

printf '\n\033[1m  PRIME-CAE\033[0m  ·  AI-Native Computer-Aided Engineering\n'
printf '  %s\n\n' "$HERE"

# --- locate a Python 3 ------------------------------------------------------
PY=""
for candidate in python3 /usr/bin/python3 /usr/local/bin/python3 /opt/homebrew/bin/python3 python; do
  if command -v "$candidate" >/dev/null 2>&1; then
    if "$candidate" -c 'import sys; sys.exit(0 if sys.version_info[0] == 3 else 1)' >/dev/null 2>&1; then
      PY="$candidate"; break
    fi
  fi
done

if [ -z "$PY" ]; then
  printf '\033[31m  Python 3 was not found on this Mac.\033[0m\n\n'
  printf '  PRIME-CAE needs a tiny local web server to run. Two ways to get one:\n\n'
  printf '    1. Open Terminal and run:  xcode-select --install\n'
  printf '       (installs Apple'"'"'s command line tools, which include Python 3)\n\n'
  printf '    2. Or install Python from  https://www.python.org/downloads/macos/\n\n'
  printf '  Then double-click this file again.\n\n'
  read -r -p "  Press return to close this window. " _
  exit 1
fi

# --- find a free port -------------------------------------------------------
PORT="$("$PY" - <<'PYEOF'
import socket
for p in list(range(8080, 8120)) + [0]:
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", p))
        print(s.getsockname()[1])
        s.close()
        break
    except OSError:
        pass
    finally:
        try: s.close()
        except Exception: pass
PYEOF
)"

if [ -z "$PORT" ]; then
  printf '\033[31m  Could not open a local port.\033[0m\n\n'
  read -r -p "  Press return to close this window. " _
  exit 1
fi

URL="http://localhost:${PORT}/"

printf '  Serving on \033[36m%s\033[0m\n' "$URL"
printf '  Close this window (or press Ctrl-C) to stop the server.\n\n'

# --- open the browser once the server answers -------------------------------
(
  for _ in $(seq 1 40); do
    if "$PY" -c "
import sys,urllib.request
try:
    urllib.request.urlopen('$URL', timeout=1); sys.exit(0)
except Exception:
    sys.exit(1)
" >/dev/null 2>&1; then
      open "$URL"
      exit 0
    fi
    sleep 0.25
  done
  open "$URL"
) &

# --- serve ------------------------------------------------------------------
exec "$PY" preview.py "$PORT"
