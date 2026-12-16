#!/usr/bin/env bash
# Recover fault 04: start chronyd
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "service-down" "$@"
fault_cancel_timeout
fault_run systemctl start chronyd
fault_state_clear
fault_log "recovered: chronyd running"
