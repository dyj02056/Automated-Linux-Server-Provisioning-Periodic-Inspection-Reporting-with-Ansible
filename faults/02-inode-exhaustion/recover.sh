#!/usr/bin/env bash
# Recover fault 02: delete the small files
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "inode-exhaustion" "$@"
DIR=/data/.fault-inodes
fault_guard_path "$DIR"
fault_cancel_timeout
fault_sh "if [ -d '$DIR' ]; then find '$DIR' -type f -delete; rmdir '$DIR'; fi"
fault_state_clear
fault_log "recovered: $DIR removed"
