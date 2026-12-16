#!/usr/bin/env bash
# Recover fault 03: stop the leaking process
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "memory-leak" "$@"
fault_cancel_timeout
fault_kill_pidfile pids
fault_state_clear
fault_log "recovered: leak process stopped, memory released"
