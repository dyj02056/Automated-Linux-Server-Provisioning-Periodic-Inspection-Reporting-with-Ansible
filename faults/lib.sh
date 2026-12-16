#!/usr/bin/env bash
# Shared helpers for fault injection scripts. Source only, do not execute.
#
# Safety model:
#   * Real actions require FAULT_LAB=1 (set inside the lab containers only).
#   * --dry-run prints every action and changes nothing (no state files, no timers).
#   * Paths touched by faults must pass fault_guard_path (/data, /var/log/app.log,
#     /var/backups, /var/tmp/fault-lab only).
#   * inject.sh arms an auto-recover timer (FAULT_TTL seconds, default 600).

FAULT_TTL="${FAULT_TTL:-600}"
FAULT_STATE_DIR="${FAULT_STATE_DIR:-/var/tmp/fault-lab}"
FAULT_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DRY_RUN=0
FAULT_SLUG=""

fault_log() { printf '%s [%s] %s\n' "$(date '+%F %T')" "${FAULT_SLUG:-fault}" "$*"; }
fault_die() { fault_log "ERROR: $*" >&2; exit 1; }

# fault_init <slug> "$@"  -- parse flags, enforce lab guard
fault_init() {
  FAULT_SLUG="$1"; shift
  local a
  for a in "$@"; do
    case "$a" in
      --dry-run) DRY_RUN=1 ;;
      -h|--help) echo "usage: $0 [--dry-run]   (real run needs FAULT_LAB=1; FAULT_TTL=${FAULT_TTL}s auto-recover)"; exit 0 ;;
      *) fault_die "unknown argument: $a" ;;
    esac
  done
  if [ "$DRY_RUN" -eq 0 ] && [ "${FAULT_LAB:-0}" != "1" ]; then
    fault_die "refusing to act: FAULT_LAB=1 is required (lab containers only). Use --dry-run to preview."
  fi
  if [ "$DRY_RUN" -eq 0 ] && [ ! -e /.dockerenv ] && [ "${FAULT_ALLOW_NON_CONTAINER:-0}" != "1" ]; then
    fault_die "refusing to act: not inside a container (/.dockerenv missing). Lab containers only."
  fi
  if [ "$DRY_RUN" -eq 1 ]; then fault_log "[DRY-RUN] no changes will be made"; fi
  return 0
}

# fault_run cmd args...  -- run or print a command
fault_run() {
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[DRY-RUN] $*"
  else
    fault_log "+ $*"
    "$@"
  fi
}

# fault_sh 'shell snippet'  -- same for compound snippets (pipes, loops)
fault_sh() {
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[DRY-RUN] sh: $1"
  else
    fault_log "+ $1"
    bash -c "$1"
  fi
}

# fault_guard_path <path>  -- only lab-owned locations may be touched
fault_guard_path() {
  local p="$1"
  case "/$p/" in */../*) fault_log "ERROR: path traversal rejected: $p" >&2; return 1 ;; esac
  case "$p" in
    /data|/data/*|/var/log/app.log|/var/backups|/var/backups/*|/var/tmp/fault-lab|/var/tmp/fault-lab/*) return 0 ;;
  esac
  fault_log "ERROR: path outside lab targets: $p" >&2
  return 1
}

fault_state_set() { # key value
  if [ "$DRY_RUN" -eq 1 ]; then echo "[DRY-RUN] state $1=$2"; return 0; fi
  mkdir -p "$FAULT_STATE_DIR"
  printf '%s\n' "$2" > "$FAULT_STATE_DIR/$FAULT_SLUG.$1"
}
fault_state_get() { # key [default]
  local f="$FAULT_STATE_DIR/$FAULT_SLUG.$1"
  if [ -f "$f" ]; then cat "$f"; else printf '%s' "${2:-}"; fi
}
fault_state_clear() {
  if [ "$DRY_RUN" -eq 1 ]; then echo "[DRY-RUN] clear state $FAULT_SLUG.*"; return 0; fi
  rm -f "${FAULT_STATE_DIR:?}/${FAULT_SLUG:?}".* 2>/dev/null || true
}

# fault_arm_timeout <recover.sh>  -- safety net: recover automatically after FAULT_TTL
fault_arm_timeout() {
  local rec="$1"
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[DRY-RUN] arm auto-recover in ${FAULT_TTL}s: bash $rec"
    return 0
  fi
  FAULT_LAB=1 FAULT_FROM_TIMER=1 nohup setsid bash -c "sleep ${FAULT_TTL}; bash '$rec'" >/dev/null 2>&1 &
  fault_state_set timer_pid "$!"
  fault_log "auto-recover armed: ${FAULT_TTL}s (pid $!)"
}

fault_cancel_timeout() {
  if [ "${FAULT_FROM_TIMER:-0}" = "1" ]; then return 0; fi
  if [ "$DRY_RUN" -eq 1 ]; then echo "[DRY-RUN] cancel auto-recover timer"; return 0; fi
  local pid; pid="$(fault_state_get timer_pid)"
  if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; fi
}

# fault_kill_pidfile <key>  -- stop background processes recorded in state
fault_kill_pidfile() {
  if [ "$DRY_RUN" -eq 1 ]; then echo "[DRY-RUN] kill process recorded in state '$1'"; return 0; fi
  local pids pid; pids="$(fault_state_get "$1")"
  for pid in $pids; do kill "$pid" 2>/dev/null || true; done
}
