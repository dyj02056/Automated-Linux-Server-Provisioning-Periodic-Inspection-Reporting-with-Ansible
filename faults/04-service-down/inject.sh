#!/usr/bin/env bash
# Fault 04: stop chronyd (target db01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "service-down" "$@"
fault_run systemctl stop chronyd
fault_arm_timeout "$FAULT_LIB_DIR/04-service-down/recover.sh"
fault_log "injected: chronyd stopped. Expect 'Service chronyd is down' (proc.num[chronyd]=0)"
