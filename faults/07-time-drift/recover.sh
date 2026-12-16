#!/usr/bin/env bash
# Recover fault 07: restart chronyd and step the clock back
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "time-drift" "$@"
fault_cancel_timeout
fault_run systemctl start chronyd
fault_sh "rm -f /var/tmp/fault-lab/chrony_offset"
fault_state_clear
fault_log "recovered: chronyd running, simulated offset removed"
