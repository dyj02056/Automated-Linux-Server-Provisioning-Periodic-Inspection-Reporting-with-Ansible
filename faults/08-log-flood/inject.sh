#!/usr/bin/env bash
# Fault 08: flood /var/log/app.log without rotation (target app01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "log-flood" "$@"
LOG=/var/log/app.log
MB=${FAULT_LOG_MB:-200}
fault_guard_path "$LOG"
BEFORE=$(stat -c %s "$LOG" 2>/dev/null || echo 0)
fault_state_set orig_size "$BEFORE"
MSG="$(date +%FT%T) ERROR app[1234]: upstream timeout retrying request id=abc123 payload=xxxxxxxxxxxxxxxx"
fault_sh "yes '$MSG' | head -c $((MB*1024*1024)) >> $LOG"
fault_arm_timeout "$FAULT_LIB_DIR/08-log-flood/recover.sh"
fault_log "injected: ${MB}MB appended to $LOG. Expect 'Log volume growth > 1GB/h'"
