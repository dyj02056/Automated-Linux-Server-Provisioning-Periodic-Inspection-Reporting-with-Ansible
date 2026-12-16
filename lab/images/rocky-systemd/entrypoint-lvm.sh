#!/bin/bash
# 컨테이너 기동 시 loop 디바이스 기반 LVM 데이터 볼륨(/data)을 준비한 뒤 systemd 로 전환한다.
# 실패해도 컨테이너는 계속 기동한다(Ansible lvm role 이 재시도/보정 가능).
set -uo pipefail

IMG="${LVM_IMG:-/var/lib/labdisk/lab-disk.img}"
SIZE_MB="${LVM_SIZE_MB:-1024}"
VG="${LVM_VG:-vg_data}"
LV="${LVM_LV:-lv_data}"
LV_SIZE="${LVM_LV_SIZE:-500M}"   # VG 여유분을 남겨 lvextend 실습 가능
MNT="${LVM_MOUNT:-/data}"

log() { echo "[entrypoint-lvm] $*"; }

setup_lvm() {
  # 이미지 파일(sparse) 준비
  mkdir -p "$(dirname "$IMG")"
  [ -f "$IMG" ] || truncate -s "${SIZE_MB}M" "$IMG" || return 1

  # 재기동 시 이미 연결된 loop 재사용
  LOOP="$(losetup -j "$IMG" | cut -d: -f1 | head -n1)"
  [ -n "$LOOP" ] || LOOP="$(losetup --find --show "$IMG")" || return 1
  log "loop device: $LOOP"

  vgscan --mknodes >/dev/null 2>&1 || true
  pvs "$LOOP" >/dev/null 2>&1 || pvcreate -y "$LOOP" || return 1
  vgs "$VG" >/dev/null 2>&1 || vgcreate "$VG" "$LOOP" || return 1
  vgchange -ay "$VG" >/dev/null 2>&1 || true
  lvs "$VG/$LV" >/dev/null 2>&1 || lvcreate -y -n "$LV" -L "$LV_SIZE" "$VG" || return 1
  vgmknodes "$VG" >/dev/null 2>&1 || true

  DEV="/dev/$VG/$LV"
  blkid "$DEV" >/dev/null 2>&1 || mkfs.ext4 -q "$DEV" || return 1
  mkdir -p "$MNT"
  mountpoint -q "$MNT" || mount "$DEV" "$MNT" || return 1
  log "mounted $DEV on $MNT"
}

if ! setup_lvm; then
  log "WARNING: LVM setup failed (loop/device-mapper unavailable?). Continuing without /data LVM."
  mkdir -p "$MNT"
fi

# ansible 계정 공개키 주입 (선택)
if [ -n "${ANSIBLE_PUBKEY:-}" ]; then
  echo "$ANSIBLE_PUBKEY" > /home/ansible/.ssh/authorized_keys
  chown ansible:ansible /home/ansible/.ssh/authorized_keys
  chmod 600 /home/ansible/.ssh/authorized_keys
fi

exec /sbin/init
