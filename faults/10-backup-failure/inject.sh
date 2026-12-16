#!/usr/bin/env bash
# Fault 10: make the backup directory unwritable (target db01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "backup-failure" "$@"
DIR=${BACKUP_DIR:-/data/backup}
fault_guard_path "$DIR"
MODE=$(stat -c %a "$DIR" 2>/dev/null || echo 755)
fault_state_set orig_mode "$MODE"
fault_state_set dir "$DIR"
fault_run chmod 000 "$DIR"
fault_sh "chattr +i '$DIR' 2>/dev/null || true"   # root ignores mode bits; immutable flag really blocks writes
fault_arm_timeout "$FAULT_LIB_DIR/10-backup-failure/recover.sh"
fault_log "injected: $DIR locked (was $MODE). Expect 'Backup status is failed'"
