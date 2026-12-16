# RCA-10: 백업 실패

- **대상**: db01
- **심각도**: CRIT
- **트리거**: Backup status is failed (아이템 키 `backup.status`)
- **MTTD**: 30분 / **MTTR**: 45분
- **장애 주입 / 복구**: `faults/10-backup-failure/inject.sh` / `faults/10-backup-failure/recover.sh`

## 1. 탐지

요약: 백업 상태 아이템 failed, 최신 백업 파일 시각 오래됨

- Zabbix 트리거: **Backup status is failed** (item key: `backup.status`)

```bash
systemctl status backup.service --no-pager
ls -ld /data/backup
zabbix_get -s db01 -k 'backup.status'
```

예상 출력:

```text
Active: failed (Result: exit-code)
d---------. 2 root root 6 ... /data/backup
failed
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/10-backup-failure/inject.sh` 로 장애 주입 |
| T+30분 | 탐지 (MTTD 30분) | Zabbix 트리거 `Backup status is failed` 발화 |
| T+41분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+75분 | 복구 완료 (MTTR 45분) | `faults/10-backup-failure/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: journalctl -u backup.service, 대상 경로 권한·여유 공간 확인

```bash
journalctl -u backup.service -n 20 --no-pager
lsattr -d /data/backup
df -hP /data
```

예상 출력:

```text
tar: /data/backup/db-2026-12-16.tgz: Cannot open: Permission denied
----i---------------- /data/backup
```

## 3. 조치

요약: 권한/공간 복구 후 수동 백업 재실행, 복원 테스트

```bash
bash faults/10-backup-failure/recover.sh   # 실습: chattr -i + 원래 모드 복원
systemctl start backup.service
ls -l /data/backup && tar tzf $(ls -t /data/backup/*.tgz | head -1) | head -3
```

롤백: 수동 백업 재실행 후 반드시 복원 테스트(`tar tzf`, 샘플 복원)를 수행한다. 권한을 임의로 777로 열지 말고 원래 모드(기록값)로 되돌린다.

조치 후 확인: `zabbix_get -s db01 -k 'backup.status'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: 백업 성공 여부 트리거, 보존 정책·용량 사전 점검, 주기적 복원 테스트

백업 성공 여부 트리거와 보존·용량 사전 점검을 두고 주기적 복원 테스트를 일정화한다.
```bash
ansible-playbook ansible/site.yml --tags backup --check --diff
```

Ansible 코드 위치: ansible/roles/backup/ (tasks: tar+retention, systemd timer; defaults: 백업 경로·보존 일수), ansible/roles/zabbix_agent/ (backup.status UserParameter)
