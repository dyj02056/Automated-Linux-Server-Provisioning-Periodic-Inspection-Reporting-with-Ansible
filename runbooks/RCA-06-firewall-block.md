# RCA-06: 방화벽 포트 오차단

- **대상**: web01
- **심각도**: CRIT
- **트리거**: Port 80 is not reachable (아이템 키 `net.tcp.service[tcp,,80]`)
- **MTTD**: 2분 / **MTTR**: 8분
- **장애 주입 / 복구**: `faults/06-firewall-block/inject.sh` / `faults/06-firewall-block/recover.sh`

## 1. 탐지

요약: 서비스는 살아있는데 외부 접속 실패, 포트 체크 실패

- Zabbix 트리거: **Port 80 is not reachable** (item key: `net.tcp.service[tcp,,80]`)

```bash
curl -sS -m 3 -o /dev/null -w '%{http_code}\n' http://web01/
zabbix_get -s web01 -k 'net.tcp.service[tcp,,80]'
```

예상 출력:

```text
curl: (28) Connection timed out after 3001 milliseconds
0
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/06-firewall-block/inject.sh` 로 장애 주입 |
| T+2분 | 탐지 (MTTD 2분) | Zabbix 트리거 `Port 80 is not reachable` 발화 |
| T+4분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+10분 | 복구 완료 (MTTR 8분) | `faults/06-firewall-block/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: firewall-cmd --list-all, nft list ruleset 로 규칙 확인, 최근 변경 이력 대조

```bash
systemctl is-active nginx
firewall-cmd --list-all
nft list ruleset | grep -n 'dport 80'
ss -ltnp | grep :80
```

예상 출력:

```text
active
public (active)
  services: cockpit dhcpv6-client ssh      # http 누락
LISTEN 0 511 0.0.0.0:80 ... nginx
```

## 3. 조치

요약: --add-service 후 --runtime-to-permanent

```bash
bash faults/06-firewall-block/recover.sh   # 실습
firewall-cmd --add-service=http
firewall-cmd --runtime-to-permanent
```

롤백: `firewall-cmd --runtime-to-permanent` 이전이라면 `firewall-cmd --reload`로 영구 설정으로 즉시 복귀할 수 있다. 원격 작업 시 ssh 서비스를 먼저 확인해 잠기지 않게 한다.

조치 후 확인: `zabbix_get -s web01 -k 'net.tcp.service[tcp,,80]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: 방화벽 설정을 Ansible firewalld role로 단일 관리, 변경 후 포트 체크 테스트

방화벽은 Ansible `firewalld` role로만 변경하고 적용 후 포트 체크를 테스트에 포함한다.
```bash
ansible-playbook ansible/site.yml --tags firewalld --check --diff
```

Ansible 코드 위치: ansible/roles/firewalld/ (services 변수 `firewalld_services: [ssh, http]`)
