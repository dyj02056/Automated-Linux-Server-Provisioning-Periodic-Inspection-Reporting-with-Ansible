#!/usr/bin/env bash
# Fault 05: busy-loop on every CPU, bounded by timeout (target web01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "cpu-runaway" "$@"
NCPU=$(nproc 2>/dev/null || echo 1)
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] start $NCPU x: timeout ${FAULT_TTL}s sh -c 'while :; do :; done' (background)"
else
  PIDS=""
  for _ in $(seq 1 "$NCPU"); do
    nohup timeout "$FAULT_TTL" sh -c 'while :; do :; done' >/dev/null 2>&1 &
    PIDS="$PIDS $!"
  done
  fault_state_set pids "$PIDS"
  fault_log "busy loops started: $PIDS"
fi
fault_arm_timeout "$FAULT_LIB_DIR/05-cpu-runaway/recover.sh"
fault_log "injected: CPU saturated. Expect 'CPU utilization > 90% for 5m'"
