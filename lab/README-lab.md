# 랩 환경 (Docker Compose)

Rocky Linux 9 systemd 컨테이너 3대(`web01`, `app01`, `db01`)를 띄우고 SSH(2201-2203)로 Ansible 이 접속한다.
각 컨테이너는 기동 시 `entrypoint-lvm.sh` 가 loop 디바이스 위에 LVM(`vg_data/lv_data`, ext4, `/data`)을 만든다.

## 사용
```bash
export ANSIBLE_PUBKEY="$(cat ~/.ssh/lab_ed25519.pub)"
docker compose -f lab/docker-compose.yml up -d --build
ansible-playbook -i ansible/inventory/lab.yml ansible/site.yml
```

## 한계 (솔직한 고지)
- **컨테이너는 VM 이 아니다.** 커널은 호스트와 공유한다. 그래서 커널 모듈/부팅/GRUB/SELinux 모드 변경 등은 재현되지 않는다.
- **loop + device-mapper 가 호스트 커널에 있어야 한다.** `losetup`, `dm_mod`(LVM) 이 없으면 entrypoint 는 경고만 남기고 `/data` 를 일반 디렉터리로 두고 계속 기동한다.
  이 경우 `lvm` role 은 실패한다. 이는 정상적인 환경 한계이며 role 코드 문제가 아니다.
- **Docker Desktop (WSL2)**: 기본 WSL2 커널에 loop/dm 이 빠져 있거나 `/dev/loop*` 노드가 컨테이너에 보이지 않을 수 있다.
  `--privileged` 로 대부분 해결되지만 보장되지 않는다. 문제 시 `docker exec web01 losetup -f` 로 확인한다.
- **cgroup v2 / systemd**: `cgroup: host` + `/sys/fs/cgroup` rw 마운트에 의존한다. 호스트 설정에 따라 systemd 기동이 실패할 수 있다.
- **firewalld**: 컨테이너 내부 netfilter 권한(`privileged`)에 의존하며, 호스트 방화벽과 상호작용할 수 있다.
- **Zabbix agent2 repo** 설치는 외부 인터넷 접근이 필요하다.
- 이 저장소의 작성 환경에서는 `docker compose config` 로 문법만 검증했고 `up` 은 실행하지 않았다.

## 대안 (Fallback)
1. **Linux 호스트/VM** 에서 실행한다 (가장 확실). 
2. WSL2 사용 시 loop/dm 이 포함된 커스텀 커널을 사용하거나, WSL2 Ubuntu 안에 Docker Engine 을 직접 설치한다.
3. LVM 이 불가한 환경에서는 `ansible-playbook ... --skip-tags lvm` 로 lvm role 을 건너뛴다. 디스크풀 장애는 `/data` 의 일반 디렉터리/ tmpfs 로 근사한다.
4. 컨테이너 대신 Vagrant/VM(Rocky 9)을 쓰고 inventory 의 포트/호스트만 바꾼다.
