# RCA-03: 메모리 누수

- **대상**: app01
- **심각도**: CRIT
- **트리거**: Available memory < 10% (아이템 키 `vm.memory.size[pavailable]`)
- **MTTD**: 5분 / **MTTR**: 15분
- **장애 주입 / 복구**: `faults/03-memory-leak/inject.sh` / `faults/03-memory-leak/recover.sh`

## 1. 탐지

요약: 가용 메모리 지속 하락 그래프, swap 증가, OOM 로그

- Zabbix 트리거: **Available memory < 10%** (item key: `vm.memory.size[pavailable]`)

```bash
free -m
zabbix_get -s app01 -k 'vm.memory.size[pavailable]'
dmesg -T | grep -i 'out of memory'
```

예상 출력:

```text
              total   used   free  available
Mem:           2000   1850     40        90
4.5
[...] Out of memory: Killed process 4321 (python3) total-vm:...
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/03-memory-leak/inject.sh` 로 장애 주입 |
| T+5분 | 탐지 (MTTD 5분) | Zabbix 트리거 `Available memory < 10%` 발화 |
| T+8분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+20분 | 복구 완료 (MTTR 15분) | `faults/03-memory-leak/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: ps --sort=-rss, /proc/PID/smaps, dmesg의 OOM killer 기록으로 누수 프로세스 특정

```bash
ps -eo pid,ppid,rss,cmd --sort=-rss | head -5
grep -E 'Rss|Pss' /proc/<PID>/smaps_rollup
journalctl -k | grep -i oom
```

예상 출력:

```text
  PID  PPID    RSS CMD
 4321     1 1750000 python3 -c import sys,time ...
Rss:             1750000 kB
```

## 3. 조치

요약: 프로세스 재시작, 임시로 cgroup MemoryMax 적용

```bash
bash faults/03-memory-leak/recover.sh   # 실습: 누수 프로세스 종료
systemctl restart app.service            # 실무: 서비스 재시작
systemctl set-property app.service MemoryMax=1G   # 임시 cgroup 상한
```

롤백: MemoryMax 적용을 되돌리려면 `systemctl set-property app.service MemoryMax=infinity`. 재시작 전 `gcore <PID>`로 덤프를 확보하면 사후 분석이 가능하다.

조치 후 확인: `zabbix_get -s app01 -k 'vm.memory.size[pavailable]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: MemoryMax·재시작 정책(systemd), 추세 기반 trend 트리거, 배포 전 부하 테스트

systemd 유닛에 `MemoryMax`와 `Restart=on-failure`를 두고 `trendstimeleft` 기반 예측 트리거를 추가한다.
```ini
[Service]
MemoryMax=1G
Restart=on-failure
```

Ansible 코드 위치: ansible/roles/zabbix_agent/ (메모리 아이템·trend 트리거), ansible/roles/inspection/ (메모리 점검), 앱 unit 템플릿의 `MemoryMax=`/`Restart=on-failure`
