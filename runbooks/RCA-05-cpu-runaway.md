# RCA-05: CPU 폭주

- **대상**: web01
- **심각도**: WARN
- **트리거**: CPU utilization > 90% for 5m (아이템 키 `system.cpu.util`)
- **MTTD**: 3분 / **MTTR**: 10분
- **장애 주입 / 복구**: `faults/05-cpu-runaway/inject.sh` / `faults/05-cpu-runaway/recover.sh`

## 1. 탐지

요약: CPU 사용률 지속 100%, load average 급상승

- Zabbix 트리거: **CPU utilization > 90% for 5m** (item key: `system.cpu.util`)

```bash
uptime
top -bn1 | head -12
zabbix_get -s web01 -k 'system.cpu.util'
```

예상 출력:

```text
 10:01:02 up 2 days, load average: 8.12, 6.40, 3.10
%Cpu(s): 99.7 us,  0.2 sy
99.8
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/05-cpu-runaway/inject.sh` 로 장애 주입 |
| T+3분 | 탐지 (MTTD 3분) | Zabbix 트리거 `CPU utilization > 90% for 5m` 발화 |
| T+5분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+13분 | 복구 완료 (MTTR 10분) | `faults/05-cpu-runaway/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: top/pidstat 로 폭주 PID 확인, strace/perf 로 호출 원인 분석

```bash
pidstat -u 1 3
ps -eo pid,pcpu,etime,cmd --sort=-pcpu | head -5
strace -c -p <PID> -f -e trace=all -o /tmp/strace.out &  # 5초 후 종료
```

예상 출력:

```text
Average:   UID   PID    %usr %CPU  Command
Average:     0  7001   99.8 99.8  sh -c while :; do :; done
```

## 3. 조치

요약: 프로세스 종료·nice/CPUQuota 제한

```bash
bash faults/05-cpu-runaway/recover.sh   # 실습
kill <PID>                               # 실무: 폭주 PID 종료
systemctl set-property app.service CPUQuota=50%
```

롤백: `kill`은 SIGTERM 먼저(`-15`), 응답 없으면 `-9`. CPUQuota 해제: `systemctl set-property app.service CPUQuota=`.

조치 후 확인: `zabbix_get -s web01 -k 'system.cpu.util'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: systemd CPUQuota, 임계 지속시간 트리거, 코드/크론 중복 실행 방지(flock)

유닛에 `CPUQuota`를 설정하고, 크론은 `flock -n /var/lock/job.lock`으로 중복 실행을 막는다.
```bash
*/5 * * * * flock -n /var/lock/job.lock /usr/local/bin/job.sh
```

Ansible 코드 위치: ansible/roles/zabbix_agent/ (5분 지속 조건 트리거), 앱 unit 템플릿의 `CPUQuota=`, cron 템플릿의 `flock -n`
