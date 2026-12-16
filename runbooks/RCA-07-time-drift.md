# RCA-07: 시간 동기 이탈

> **랩 재현 방식**: 컨테이너는 호스트 시계를 공유하므로 `date -s`를 쓰지 않는다. `inject.sh`는 chronyd를 중지하고 `chrony.offset`의 모의값(`/var/tmp/fault-lab/chrony_offset`)을 기록한다. 실제 서버에서의 시계 이탈 진단 절차는 아래와 동일하다.

- **대상**: db01
- **심각도**: WARN
- **트리거**: Time offset > 1s (아이템 키 `chrony.offset`)
- **MTTD**: 10분 / **MTTR**: 10분
- **장애 주입 / 복구**: `faults/07-time-drift/inject.sh` / `faults/07-time-drift/recover.sh`

## 1. 탐지

요약: chronyc tracking offset 증가, 로그 타임스탬프 불일치

- Zabbix 트리거: **Time offset > 1s** (item key: `chrony.offset`)

```bash
chronyc tracking
date; timedatectl
zabbix_get -s db01 -k 'chrony.offset'
```

예상 출력:

```text
System time     : 30.012 seconds fast of NTP time
Leap status     : Not synchronised
30.01
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/07-time-drift/inject.sh` 로 장애 주입 |
| T+10분 | 탐지 (MTTD 10분) | Zabbix 트리거 `Time offset > 1s` 발화 |
| T+12분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+20분 | 복구 완료 (MTTR 10분) | `faults/07-time-drift/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: chronyc sources/tracking, 서비스 상태·방화벽(UDP123)·소스 도달성 확인

```bash
chronyc sources -v
systemctl status chronyd --no-pager
firewall-cmd --list-all | grep -i ntp
chronyc sourcestats
```

예상 출력:

```text
MS Name/IP address  Stratum Reach LastRx
^? 0.pool.ntp.org   0   0     -   # 도달 불가
Active: inactive (dead)
```

## 3. 조치

요약: chronyd 재시작, makestep 으로 보정

```bash
bash faults/07-time-drift/recover.sh   # 실습: chronyd 시작 + makestep
systemctl restart chronyd
chronyc makestep
chronyc tracking
```

롤백: makestep은 시간을 한 번에 이동시키므로 시간 민감 서비스(DB 복제, 인증서 검증)를 확인한다. 큰 점프가 우려되면 `chronyc burst 4/4`로 점진 보정.

조치 후 확인: `zabbix_get -s db01 -k 'chrony.offset'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: chrony role 표준화, offset 트리거, 다중 NTP 소스

chrony role을 표준화해 NTP 소스를 3개 이상 두고 offset 트리거를 둔다.
```ini
pool 2.rocky.pool.ntp.org iburst
makestep 1.0 3
```

Ansible 코드 위치: ansible/roles/chrony/ (templates/chrony.conf.j2: 다중 `server`, `makestep 1.0 3`), ansible/roles/firewalld/ (UDP 123)
