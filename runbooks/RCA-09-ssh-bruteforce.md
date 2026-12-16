# RCA-09: SSH 무차별 대입

- **대상**: web01
- **심각도**: CRIT
- **트리거**: SSH failed logins > 20 in 5m (아이템 키 `log.count[/var/log/secure,Failed password]`)
- **MTTD**: 3분 / **MTTR**: 15분
- **장애 주입 / 복구**: `faults/09-ssh-bruteforce/inject.sh` / `faults/09-ssh-bruteforce/recover.sh`

## 1. 탐지

요약: 인증 실패 로그 폭증, 특정 IP 반복

- Zabbix 트리거: **SSH failed logins > 20 in 5m** (item key: `log.count[/var/log/secure,Failed password]`)

```bash
grep -c 'Failed password' /var/log/secure
lastb | head
zabbix_get -s web01 -k 'log.count[/var/log/secure,Failed password]'
```

예상 출력:

```text
40
admin ssh:notty 203.0.113.50 ...
40
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/09-ssh-bruteforce/inject.sh` 로 장애 주입 |
| T+3분 | 탐지 (MTTD 3분) | Zabbix 트리거 `SSH failed logins > 20 in 5m` 발화 |
| T+6분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+18분 | 복구 완료 (MTTR 15분) | `faults/09-ssh-bruteforce/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: /var/log/secure 에서 소스 IP·계정 집계, lastb 확인

```bash
grep 'Failed password' /var/log/secure | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head
grep 'Failed password' /var/log/secure | awk '{print $9,$11}' | sort | uniq -c | sort -rn | head -3
```

예상 출력:

```text
     40 203.0.113.50
     40 invalid user admin
```

## 3. 조치

요약: 해당 IP 차단(firewalld rich rule), 계정 잠금 점검

```bash
bash faults/09-ssh-bruteforce/recover.sh   # 실습
firewall-cmd --add-rich-rule='rule family=ipv4 source address=203.0.113.50 drop'
firewall-cmd --runtime-to-permanent
```

롤백: 오차단 시 `firewall-cmd --remove-rich-rule='rule family=ipv4 source address=203.0.113.50 drop'`. 관리자 IP는 차단 전에 `who`/`last`로 제외 확인.

조치 후 확인: `zabbix_get -s web01 -k 'log.count[/var/log/secure,Failed password]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: 키 인증 전용+PasswordAuthentication no, fail2ban/방화벽 rate limit, 관리 IP 제한

키 인증 전용으로 전환하고 접근 IP를 제한하며 fail2ban 또는 방화벽 rate limit을 둔다.
```
PasswordAuthentication no
PermitRootLogin no
MaxAuthTries 3
```

Ansible 코드 위치: ansible/roles/ssh_hardening/ (templates/sshd_config.j2: PasswordAuthentication no, PermitRootLogin no, MaxAuthTries), ansible/roles/firewalld/ (rich rule)
