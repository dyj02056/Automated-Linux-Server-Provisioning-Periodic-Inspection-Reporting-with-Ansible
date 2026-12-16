#!/usr/bin/env bash
# Recover fault 10: restore backup directory permissions
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "backup-failure" "$@"
DIR=$(fault_state_get dir "${BACKUP_DIR:-/data/backup}")
fault_guard_path "$DIR"
fault_cancel_timeout
MODE=$(fault_state_get orig_mode 755)
fault_sh "chattr -i '$DIR' 2>/dev/null || true"
fault_run chmod "$MODE" "$DIR"
fault_state_clear
fault_log "recovered: $DIR mode $MODE"
