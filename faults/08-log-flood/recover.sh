#!/usr/bin/env bash
# Recover fault 08: truncate app.log back to its original size
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "log-flood" "$@"
LOG=/var/log/app.log
fault_guard_path "$LOG"
fault_cancel_timeout
ORIG=$(fault_state_get orig_size 0)
fault_run truncate -s "$ORIG" "$LOG"
fault_state_clear
fault_log "recovered: $LOG truncated to ${ORIG} bytes"
