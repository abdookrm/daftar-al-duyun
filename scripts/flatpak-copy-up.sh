#!/usr/bin/env bash
# Flatpak updates retire runtime deploys with rename(2). On runner hosts whose
# overlayfs cannot rename directories from the image layer, that fails with
# EXDEV. Copy the image's Flatpak installations into the writable layer only
# when the rename probe shows that the host needs it.
set -euo pipefail

rename_dir() {
  python3 - "$1" "$2" <<'PY'
import errno
import os
import sys

try:
    os.rename(sys.argv[1], sys.argv[2])
except OSError as exc:
    sys.exit(18 if exc.errno == errno.EXDEV else 1)
PY
}

for dir in /var/lib/flatpak "${HOME:-/root}/.local/share/flatpak"; do
  [ -d "$dir" ] || continue

  probe=""
  for candidate in "$dir/runtime" "$dir/app" "$dir/repo"; do
    if [ -d "$candidate" ]; then
      probe="$candidate"
      break
    fi
  done
  if [ -z "$probe" ]; then
    echo "$dir: no Flatpak installation to copy up"
    continue
  fi

  status=0
  rename_dir "$probe" "$probe.rename-probe" || status=$?
  case "$status" in
    0)
      rename_dir "$probe.rename-probe" "$probe"
      echo "$dir: directories rename in place"
      ;;
    18)
      echo "$dir: EXDEV detected; copying the Flatpak installation into the writable layer"
      rm -rf "$dir.copy-up"
      cp -a "$dir" "$dir.copy-up"
      rm -rf "$dir"
      mv "$dir.copy-up" "$dir"
      rename_dir "$probe" "$probe.rename-probe"
      rename_dir "$probe.rename-probe" "$probe"
      echo "$dir: copy-up complete"
      ;;
    *)
      echo "::error::$dir: rename probe failed with status $status"
      exit 1
      ;;
  esac
done
