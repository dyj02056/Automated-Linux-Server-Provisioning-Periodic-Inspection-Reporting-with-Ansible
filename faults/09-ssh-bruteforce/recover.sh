#!/usr/bin/env bash
# Recover fault 09: log a recovery marker, drop any block rule for the test source
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "ssh-bruteforce" "$@"
fault_cancel_timeout
SRC=$(fault_state_get src 203.0.113.50)
fault_sh "firewall-cmd --remove-rich-rule=\"rule family=ipv4 source address=$SRC drop\" 2>/dev/null || true"
fault_run logger -p authpriv.info -t sshd "fault-lab: ssh-bruteforce simulation finished"
fault_state_clear
fault_log "recovered: simulation ended (log lines remain as evidence)"
