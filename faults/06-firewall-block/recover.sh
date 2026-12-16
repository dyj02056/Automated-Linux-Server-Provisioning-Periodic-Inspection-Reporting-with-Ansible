#!/usr/bin/env bash
# Recover fault 06: re-add http and persist
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "firewall-block" "$@"
fault_cancel_timeout
fault_run firewall-cmd --add-service=http
fault_run firewall-cmd --runtime-to-permanent
fault_state_clear
fault_log "recovered: http service allowed"
