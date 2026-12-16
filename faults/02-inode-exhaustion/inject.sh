#!/usr/bin/env bash
# Fault 02: exhaust inodes on /data with many empty files (target app01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "inode-exhaustion" "$@"
DIR=/data/.fault-inodes
fault_guard_path "$DIR"
FREE=$(df -Pi /data 2>/dev/null | awk 'NR==2{print $4}' || true)
FREE=${FREE:-50000}
COUNT=${FAULT_INODE_COUNT:-$(( FREE - 50 ))}   # keep a few inodes for the system
[ "$COUNT" -gt 0 ] || COUNT=1
fault_run mkdir -p "$DIR"
fault_sh "seq 1 $COUNT | sed 's|^|$DIR/f|' | xargs -n 5000 touch"
fault_state_set dir "$DIR"
fault_arm_timeout "$FAULT_LIB_DIR/02-inode-exhaustion/recover.sh"
fault_log "injected: ~$COUNT inodes consumed. Expect 'No space left on device' with free blocks"
