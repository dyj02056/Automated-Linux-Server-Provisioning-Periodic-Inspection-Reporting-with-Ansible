#!/usr/bin/env bash
# Fault 07: stop chronyd and skew the clock (target db01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "time-drift" "$@"
OFFSET=${FAULT_TIME_OFFSET_SEC:-30}
fault_run systemctl stop chronyd
# 호스트 시계는 컨테이너와 공유되므로 시계 변경 명령을 쓰지 않는다. 대신 chronyd 를 중지하고
# zabbix_agent 의 chrony.offset UserParameter 가 읽는 모의 오프셋 파일을 둔다.
OVERRIDE=/var/tmp/fault-lab/chrony_offset
fault_guard_path "$OVERRIDE"
fault_sh "mkdir -p /var/tmp/fault-lab && echo ${OFFSET} > ${OVERRIDE}"
fault_state_set offset "$OFFSET"
fault_arm_timeout "$FAULT_LIB_DIR/07-time-drift/recover.sh"
fault_log "injected: chronyd stopped + simulated chrony.offset=${OFFSET}s (host clock untouched). Expect 'Time offset > 1s'"
