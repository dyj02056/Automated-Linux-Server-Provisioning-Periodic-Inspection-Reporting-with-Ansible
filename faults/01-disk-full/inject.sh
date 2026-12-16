#!/usr/bin/env bash
# Fault 01: fill the /data LV with fallocate (target web01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "disk-full" "$@"
TARGET=/data/.fault-fill.img
fault_guard_path "$TARGET"
AVAIL_KB=$(df -Pk /data 2>/dev/null | awk 'NR==2{print $4}' || true)
AVAIL_KB=${AVAIL_KB:-102400}
SIZE_KB=$(( AVAIL_KB - 10240 ))   # leave ~10MB so the fs is ~100% but alive
[ "$SIZE_KB" -gt 0 ] || SIZE_KB=1
fault_run fallocate -l "${SIZE_KB}K" "$TARGET"
fault_state_set file "$TARGET"
fault_arm_timeout "$FAULT_LIB_DIR/01-disk-full/recover.sh"
fault_log "injected: /data filled (${SIZE_KB}KB). Expect Zabbix 'Disk usage on /data > 90%'"
