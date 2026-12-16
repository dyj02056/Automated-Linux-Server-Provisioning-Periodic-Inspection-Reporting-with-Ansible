#!/usr/bin/env bash
# Fault 07: stop chronyd and skew the clock (target db01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "time-drift" "$@"
OFFSET=${FAULT_TIME_OFFSET_SEC:-30}
fault_run systemctl stop chronyd
fault_sh "date -s \"+${OFFSET} seconds\""
fault_state_set offset "$OFFSET"
fault_arm_timeout "$FAULT_LIB_DIR/07-time-drift/recover.sh"
fault_log "injected: clock +${OFFSET}s with chronyd stopped. Expect 'Time offset > 1s'"
