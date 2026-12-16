#!/usr/bin/env bash
# Fault 03: gradually leak memory with a python allocator (target app01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "memory-leak" "$@"
LEAK_MB=${FAULT_MEM_MB:-0}          # 0 = auto: 90% of MemAvailable
STEP_MB=${FAULT_MEM_STEP_MB:-32}
MAX_SECS=${FAULT_TTL}
PY='import sys,time
mb=int(sys.argv[1]); step=int(sys.argv[2])
if mb<=0:
    for l in open("/proc/meminfo"):
        if l.startswith("MemAvailable:"): mb=int(int(l.split()[1])/1024*0.9)
held=[]; n=0
while n<mb:
    b=bytearray(step*1024*1024)
    for i in range(0,len(b),4096): b[i]=1
    held.append(b); n+=step
    time.sleep(1)
time.sleep(10**6)'
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] timeout ${MAX_SECS}s python3 -c <allocator> $LEAK_MB $STEP_MB  (background, ${STEP_MB}MB/s)"
else
  nohup timeout "$MAX_SECS" python3 -c "$PY" "$LEAK_MB" "$STEP_MB" >/dev/null 2>&1 &
  fault_state_set pids "$!"
  fault_log "leak process started (pid $!)"
fi
fault_arm_timeout "$FAULT_LIB_DIR/03-memory-leak/recover.sh"
fault_log "injected: memory leaking. Expect 'Available memory < 10%'"
