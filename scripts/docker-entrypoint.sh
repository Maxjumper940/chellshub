#!/bin/sh
set -eu
DATA_DIR="${DATA_DIR:-/data}"
mkdir -p "$DATA_DIR/uploads"
if [ "$(id -u)" = "0" ]; then
  chown -R nextjs:nodejs "$DATA_DIR"
  if command -v runuser >/dev/null 2>&1; then
    exec runuser --preserve-environment -u nextjs -- node server.js
  fi
  exec su -s /bin/sh -p nextjs -c "exec node server.js"
fi
exec node server.js
