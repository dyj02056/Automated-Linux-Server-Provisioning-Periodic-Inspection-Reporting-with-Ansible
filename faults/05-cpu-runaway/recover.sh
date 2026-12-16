#!/usr/bin/env bash
# Recover fault 05: kill the busy loops
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "cpu-runaway" "$@"
fault_cancel_timeout
fault_kill_pidfile pids
fault_state_clear
fault_log "recovered: busy loops stopped"
