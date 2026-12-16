#!/usr/bin/env bash
# Recover fault 01: remove the fill file
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "disk-full" "$@"
TARGET=/data/.fault-fill.img
fault_guard_path "$TARGET"
fault_cancel_timeout
fault_run rm -f -- "${TARGET:?}"
fault_state_clear
fault_log "recovered: $TARGET removed"
