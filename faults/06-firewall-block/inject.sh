#!/usr/bin/env bash
# Fault 06: remove the http service from firewalld (target web01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "firewall-block" "$@"
fault_run firewall-cmd --remove-service=http          # runtime only: reload/recover restores
fault_arm_timeout "$FAULT_LIB_DIR/06-firewall-block/recover.sh"
fault_log "injected: port 80 blocked. Expect 'Port 80 is not reachable' while nginx is still up"
