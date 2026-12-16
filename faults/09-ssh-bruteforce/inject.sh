#!/usr/bin/env bash
# Fault 09: emit repeated failed-SSH-login records via logger (target web01)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
fault_init "ssh-bruteforce" "$@"
N=${FAULT_SSH_FAILS:-40}
SRC=203.0.113.50   # TEST-NET-3, documentation range only
fault_sh "for i in \$(seq 1 $N); do logger -p authpriv.info -t sshd \"Failed password for invalid user admin from $SRC port \$((40000+i)) ssh2\"; done"
fault_state_set src "$SRC"
fault_arm_timeout "$FAULT_LIB_DIR/09-ssh-bruteforce/recover.sh"
fault_log "injected: $N failed logins from $SRC. Expect 'SSH failed logins > 20 in 5m'"
