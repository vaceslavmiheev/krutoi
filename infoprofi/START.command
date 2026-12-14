#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Установите Python 3 с python.org"
  read -r
  exit 1
fi
python3 server.py
