# RCA-08: 로그 폭주

- **대상**: app01
- **심각도**: WARN
- **트리거**: Log volume growth > 1GB/h (아이템 키 `vfs.file.size[/var/log/app.log]`)
- **MTTD**: 4분 / **MTTR**: 25분
- **장애 주입 / 복구**: `faults/08-log-flood/inject.sh` / `faults/08-log-flood/recover.sh`

## 1. 탐지

요약: 로그 파일 급증, 디스크 증가율 급등

- Zabbix 트리거: **Log volume growth > 1GB/h** (item key: `vfs.file.size[/var/log/app.log]`)

```bash
ls -lh /var/log/app.log
zabbix_get -s app01 -k 'vfs.file.size[/var/log/app.log]'
df -hP /var/log
```

예상 출력:

```text
-rw-r--r-- 1 root root 200M ... /var/log/app.log
209715200
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/08-log-flood/inject.sh` 로 장애 주입 |
| T+4분 | 탐지 (MTTD 4분) | Zabbix 트리거 `Log volume growth > 1GB/h` 발화 |
| T+10분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+29분 | 복구 완료 (MTTR 25분) | `faults/08-log-flood/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: tail 로 반복 메시지 패턴 확인, 발생 서비스·빈도 파악

```bash
tail -n 5 /var/log/app.log
awk '{print $3,$4}' /var/log/app.log | sort | uniq -c | sort -rn | head -3
ls /etc/logrotate.d/
```

예상 출력:

```text
2026-12-16T10:00:01 ERROR app[1234]: upstream timeout retrying request ...
3000000 ERROR app[1234]:
```

## 3. 조치

요약: 원인 서비스 수정, 로그 레벨 조정, logrotate 즉시 실행

```bash
bash faults/08-log-flood/recover.sh   # 실습: 원래 크기로 truncate
systemctl restart app.service       # 원인 서비스 수정/로그 레벨 조정
logrotate -f /etc/logrotate.d/app
```

롤백: `truncate -s 0`는 증거를 지우므로 먼저 `gzip -c /var/log/app.log > /root/app.log.$(date +%F).gz`로 보관한다.

조치 후 확인: `zabbix_get -s app01 -k 'vfs.file.size[/var/log/app.log]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: logrotate size 기준·압축, 로그 레벨 표준, 증가율 트리거

logrotate에 `size`/`maxsize`와 압축을 지정하고 증가율 트리거를 추가한다.
```
/var/log/app.log { size 100M
  rotate 7
  compress
  missingok }
```

Ansible 코드 위치: ansible/roles/inspection/ (로그 크기 점검), ansible/roles/backup/ (보관 정책), `/etc/logrotate.d/app` 템플릿(size 100M, rotate 7, compress)
