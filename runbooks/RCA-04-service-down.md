# RCA-04: 핵심 서비스 다운(chronyd/sshd)

- **대상**: db01
- **심각도**: CRIT
- **트리거**: Service chronyd is down (아이템 키 `proc.num[chronyd]`)
- **MTTD**: 1분 / **MTTR**: 5분
- **장애 주입 / 복구**: `faults/04-service-down/inject.sh` / `faults/04-service-down/recover.sh`

## 1. 탐지

요약: 프로세스 수 0, systemctl 상태 inactive

- Zabbix 트리거: **Service chronyd is down** (item key: `proc.num[chronyd]`)

```bash
systemctl is-active chronyd
pgrep -c chronyd
zabbix_get -s db01 -k 'proc.num[chronyd]'
```

예상 출력:

```text
inactive
0
0
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/04-service-down/inject.sh` 로 장애 주입 |
| T+1분 | 탐지 (MTTD 1분) | Zabbix 트리거 `Service chronyd is down` 발화 |
| T+2분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+6분 | 복구 완료 (MTTR 5분) | `faults/04-service-down/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: systemctl status/journalctl -u 로 종료 원인(수동 중지/설정 오류/OOM) 확인

```bash
systemctl status chronyd --no-pager
journalctl -u chronyd --since '-30min' --no-pager | tail
```

예상 출력:

```text
Active: inactive (dead) since ...
chronyd.service: Deactivated successfully.  # 수동 중지면 정상 종료 로그
```

## 3. 조치

요약: systemctl restart 후 enable, 설정 오류면 수정

```bash
bash faults/04-service-down/recover.sh   # 실습
systemctl restart chronyd && systemctl enable chronyd
chronyc tracking
```

롤백: 설정 오류로 시작 실패 시 `cp /etc/chrony.conf.bak /etc/chrony.conf` 후 재시작. 수정 전 항상 `.bak` 복사본을 만든다.

조치 후 확인: `zabbix_get -s db01 -k 'proc.num[chronyd]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: Restart=on-failure, Zabbix 서비스 트리거, Ansible 점검에 서비스 상태 포함

drop-in으로 자동 재시작을 보장하고 Zabbix 서비스 트리거와 Ansible 점검에 서비스 상태를 포함한다.
```ini
# /etc/systemd/system/chronyd.service.d/restart.conf
[Service]
Restart=on-failure
RestartSec=5
```

Ansible 코드 위치: ansible/roles/chrony/ (서비스 enable/started, 유닛 drop-in `Restart=on-failure`), ansible/roles/inspection/ (서비스 상태 점검 SVC-xxx)
