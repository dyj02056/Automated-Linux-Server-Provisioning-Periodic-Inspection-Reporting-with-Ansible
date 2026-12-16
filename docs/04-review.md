# 04. 보안·코드 리뷰 (feat/build vs main)

## 범위
- 대상: `git diff main...HEAD` (153개 파일). 읽기 전용 정적 리뷰이며 컨테이너/Zabbix/Ansible 실행 검증은 하지 않았다.
- 영역: ansible roles(ssh_hardening, accounts/sudoers, firewalld, backup, zabbix_agent, inspection), lab(compose, Dockerfile, entrypoint), faults(lib.sh, inject/recover 20개), zabbix(compose, provision.py), inspector(inspect_server.py, render_html.py), dashboard(Next.js, 데이터 로딩, 의존성), 시크릿 커밋 여부, `docs/01-prd.md` 목표 대비 구현.
- 수행: `npm audit --audit-level=high` (dashboard) -> 취약점 0건. git 추적 파일 중 `.env.example` 2개(루트, zabbix/)만 존재하며 값은 `change-me` 플레이스홀더. `.env`는 `.gitignore` 등록. 하드코딩된 키/토큰/개인키 없음.

## 보안 검토

### HIGH
| ID | 위치 | 내용 | 수정 |
|---|---|---|---|
| H-1 | `ansible/roles/accounts/defaults/main.yml:13`, `templates/sudoers_ops.j2:5` | ops 그룹에 `NOPASSWD: systemctl status *, journalctl *` 허용. 두 명령 모두 TTY에서 pager(less)를 띄우므로 `!sh`로 root 셸 획득 가능(권한 상승). `*` 와일드카드로 임의 옵션도 허용(`journalctl --file`, `-D` 등). | 인자를 고정(`/usr/bin/systemctl status --no-pager sshd`처럼 대상 서비스 열거) 하고 `Defaults:%ops secure_path`, `NOEXEC:` 태그와 `Defaults!/usr/bin/journalctl env_keep` 없이 `--no-pager`를 강제. 가능하면 래퍼 스크립트(root 소유, 인자 검증)만 sudo 허용. |
| H-2 | `ansible/roles/backup/templates/backup.sh.j2:14-15` | `/etc`,`/home` tar 아카이브를 umask 022로 생성 -> `/data/backup/*.tar.gz`가 0644. `/etc/shadow`, `/etc/ssh/ssh_host_*_key`가 포함되어 모든 로컬 사용자가 읽을 수 있고 디렉터리도 755(mkdir -p). 호스트 키/해시 유출. | 스크립트 상단에 `umask 077`, `mkdir -p -m 0700 "$DEST"`, 생성 후 `chmod 600`. backup role에 `{{ backup_dest }}` 디렉터리 `mode 0700 owner root` 태스크 추가. |
| H-3 | `faults/07-time-drift/inject.sh:8`, `lab/docker-compose.yml:7` | `privileged: true` 컨테이너에서 `date -s`는 CAP_SYS_TIME로 **호스트(Docker Desktop VM/WSL2 커널)의 시스템 시계**를 변경한다(시간 네임스페이스 미사용). 호스트·다른 컨테이너·Zabbix 서버 시각까지 틀어지고, TTL 만료/recover 실패 시 영구 잔존. | `date -s` 대신 호스트 시계를 건드리지 않는 방식으로 대체: chronyd 중지 + `libfaketime`/`FAKETIME`을 agent UserParameter(`chrony.offset`)에만 적용하거나 모의 offset 파일 사용. 대체 구현임을 README에 명시(PRD 안티골 준수). 최소한 `date -s` 전 호스트 시각을 state에 저장하고 recover에서 역보정. |

### MEDIUM
| ID | 위치 | 내용 | 수정 |
|---|---|---|---|
| M-1 | `lab/docker-compose.yml:7-8,24-25,35-36,47-48` | 3개 컨테이너 모두 `privileged: true`+`cgroup: host`+`/sys/fs/cgroup:rw`(PRD가 채택한 방식이나 컨테이너 탈출 = 호스트 root). SSH(2201-2203)/HTTP 포트가 `0.0.0.0`로 게시되고 `ansible` 계정은 NOPASSWD ALL. 키 미주입 시 접근 불가라 노출은 키 보유자로 한정되나, 같은 LAN에서 22 포트 공격면 노출. | 포트를 `127.0.0.1:2201:22`로 바인딩. 가능하면 `privileged` 대신 `cap_add: [SYS_ADMIN, SYS_TIME 제외]`+`devices: /dev/loop*, /dev/mapper/control`로 축소하고 README에 "신뢰된 개발 머신 전용" 경고. |
| M-2 | `ansible/roles/firewalld/defaults/main.yml:9`, `tasks/main.yml:30-37` | 10050/tcp(Zabbix agent)를 모든 소스에 허용. agent는 Server= 검증만으로 보호됨(패시브 체크 노출). | `trusted` 소스(Zabbix 서버/labnet 서브넷)에만 rich rule로 허용, 또는 `firewalld_trusted_sources` 기본값을 labnet 대역으로 설정하고 base_ports 제거. |
| M-3 | `ansible/roles/zabbix_agent/tasks/main.yml:6` | `disable_gpg_check: true`로 외부 저장소 RPM 설치 -> 공급망 위험(릴리스 RPM은 서명 검증 가능). | `rpm --import` 로 Zabbix GPG 키를 먼저 등록하고 `disable_gpg_check` 제거; URL을 버전 고정(`latest` 지양)하고 체크섬 확인. |
| M-4 | `ansible/roles/accounts/tasks/main.yml:14`, `templates/sudoers_ops.j2:3` | 관리자 계정은 `password_lock: true`(비밀번호 없음)인데 sudoers는 `%wheel ALL=(ALL) ALL`(비밀번호 요구) -> sysadmin이 sudo 사용 불가(기능 결함). 반대로 NOPASSWD로 고치면 권한 상승 위험이 커짐. | 비밀번호를 vault로 주입하거나(`password: "{{ vault_pw_hash }}"`), 감사 가능한 `NOPASSWD`를 명시적 결정 사항으로 문서화. `ssh_key`가 기본 공란이라 키 없는 계정은 로그인 불가이므로 README에 키 설정 절차 명시. |
| M-5 | `faults/lib.sh:31` | "랩 전용" 가드가 환경변수 `FAULT_LAB=1` 하나뿐. 호스트에서 `export FAULT_LAB=1` 하면 `systemctl stop chronyd`, `date -s`, `firewall-cmd`, `chattr` 등이 실서버에서 실행됨. | 추가 가드: `[ -f /.dockerenv ]` 또는 `systemd-detect-virt -c` 성공, 호스트명이 `web01|app01|db01`일 때만 허용. Dockerfile에서 `FAULT_LAB` 대신 `/etc/lab-marker` 파일 생성 후 검사. |
| M-6 | `faults/lib.sh:54`, `faults/02-*/inject.sh:15`, `faults/08-*/inject.sh:12`, `faults/07-*/inject.sh:8`, `faults/10-*/inject.sh:12`, `faults/lib.sh:90` | 환경변수(`FAULT_INODE_COUNT`, `FAULT_LOG_MB`, `FAULT_TIME_OFFSET_SEC`, `FAULT_SSH_FAILS`, `BACKUP_DIR`, `FAULT_TTL`)가 검증 없이 `bash -c` 문자열에 보간됨(명령 주입). 호출자가 이미 root라 권한 경계는 넘지 않지만 오타/악성 값에 취약. 경로 가드는 `FAULT_STATE_DIR`에는 없음. | 숫자 변수는 `[[ $v =~ ^[0-9]+$ ]] || fault_die`, `fault_sh`에 값을 보간하지 말고 `fault_run`+인자 배열 사용. `BACKUP_DIR`는 가드 통과 후에도 `printf %q` 사용. |
| M-7 | `zabbix/docker-compose.yml:31-32,47-48` | 10051/8080을 `0.0.0.0`에 게시, Zabbix 기본 계정 `Admin/zabbix` 유지 시 즉시 탈취 가능. `zabbix/.env.example`의 `ZBX_DB_PASSWORD=change-me`를 그대로 쓰면 약한 비밀번호. `provision.py`는 `http://` 기본(평문 자격증명). | 포트 `127.0.0.1` 바인딩, README에 "첫 로그인 후 Admin 비밀번호 변경" 명시, compose에서 `change-me`면 거부(`:?`와 함께 길이 검사 스크립트), provision은 비-localhost URL이면 https 강제. |

### LOW
| ID | 위치 | 내용 | 수정 |
|---|---|---|---|
| L-1 | `ansible/roles/ssh_hardening/templates/sshd_config.j2:11` | `ChallengeResponseAuthentication`은 OpenSSH 8.7+(Rocky 9)에서 deprecated. 키 교환/MAC 설정은 양호. | `KbdInteractiveAuthentication no`로 교체. |
| L-2 | `ansible/roles/firewalld/tasks/main.yml:14-18` | `zone`만 지정하고 service/port 없는 `ansible.posix.firewalld` 태스크는 모듈이 요구하는 파라미터 조합을 만족하지 않을 가능성. 기본 존 변경은 `firewall-cmd --set-default-zone`(handler)로 처리됨. | 해당 태스크 삭제하거나 `ansible.builtin.command: firewall-cmd --set-default-zone=drop`로 통일. 실행 검증 필요. |
| L-3 | `ansible/roles/accounts/tasks/main.yml:54-60` | `command` 모듈에 `item.name`을 셸 없이 사용(주입 위험 낮음). 다만 `changed_when: false`로 멱등성 위장. | `ansible.builtin.user`의 `password_expire_max` 등 사용 또는 `chage -l` 비교 후 변경. |
| L-4 | `inspector/inspect_server.py:164` | `--host` 값이 파일명에 그대로 들어가 `../` 포함 시 경로 이탈 가능(호출자는 systemd, 값은 inventory). | `re.fullmatch(r"[A-Za-z0-9._-]+", host)` 검증. |
| L-5 | `zabbix/provision.py:78-79` | `urllib.request.urlopen`이 `file://` 등 임의 스킴 허용(--url 인자). | 스킴이 `http`/`https`인지 검증. |
| L-6 | `zabbix/docker-compose.yml:4,25,41` | `postgres:16`, `*-latest` 이미지 태그 미고정 -> 재현성/공급망. | 마이너 버전 또는 다이제스트 고정. |
| L-7 | `ansible/roles/inspection/templates/inspection.service.j2` | root로 실행되는 oneshot에 sandboxing 없음. | `ProtectSystem=strict`, `ReadWritePaths=<out_dir>`, `NoNewPrivileges=true` 추가. |
| L-8 | `.env.example`(루트) vs `zabbix/.env.example` | 변수명 불일치(`ZABBIX_DB_PASSWORD` vs `ZBX_DB_PASSWORD`). 사용자가 루트 파일을 복사하면 compose가 `:?` 오류. | 하나로 통일하거나 루트 파일 제거. |
| L-9 | `faults/10-backup-failure/inject.sh:11-12` | `chattr +i`를 `|| true`로 무시 -> overlayfs 등에서 실패해도 성공으로 기록(재현 불발). `chmod 000`은 root에게 무효. | chattr 실패 시 경고 로그 및 실패 처리, 또는 `mount -o remount,ro` 대안. |

## 코드 검토

### 양호한 점
- 인젝션: inspector는 모든 subprocess를 리스트 인자(`shell` 미사용)로 호출. `render_html.py`는 사용자/데이터 문자열을 모두 `html.escape(quote=True)` 처리, 인라인 style에 들어가는 색상은 고정 상수·수치(`%g`)만 사용 -> 반사/저장 XSS 없음.
- 대시보드: `dangerouslySetInnerHTML`/`innerHTML`/`eval` 사용 없음. 데이터는 빌드 타임 `fs`로 정적 JSON만 로드(사용자 입력으로 경로 결정 없음, slug는 `generateStaticParams` 목록과 비교). 외부 링크는 `rel="noreferrer"`. `npm audit` 0건.
- faults: `fault_guard_path`가 `/data`, `/var/log/app.log`, `/var/backups`, `/var/tmp/fault-lab` 외 경로와 `..` 거부. `--dry-run`, TTL 자동 복구(`FAULT_TTL`), `FAULT_LAB` 필요, 각 recover 존재. `rm -f --`와 `${TARGET:?}` 사용.
- ansible: sshd_config `validate: sshd -t`, sudoers `visudo -cf`, 키 전용/루트 로그인 금지/AllowGroups/강한 암호 스위트. firewalld 기본 존 drop. backup status 파일 원자 교체(tmp+mv). zabbix 에이전트 conf 0640 root:zabbix. 시크릿은 `.env`/환경변수로만(`provision.py`는 파일에 저장 안 함).

### 결함/개선
| ID | 심각도 | 위치 | 내용 | 수정 |
|---|---|---|---|---|
| C-1 | MEDIUM | `inspector/inspect_server.py:115-126`, `lab/images/rocky-systemd/Dockerfile:5` | 라벨은 "SSH 인증 실패(24h)"이나 `grep -c`는 `/var/log/secure` 전체(회전 주기 전체)를 센다. 또한 이미지에 rsyslog가 없어 `/var/log/secure`가 생성되지 않을 수 있고, 그 경우 항상 CRIT("읽기 실패")로 오탐 -> 샘플 점검 결과와 실제 동작 불일치. | `journalctl -u sshd --since "24 hours ago" | grep -c "Failed password"`로 변경하거나 rsyslog 설치. 라벨과 계산 기준 일치. |
| C-2 | MEDIUM | `docs/01-prd.md` 대시보드 절 vs `dashboard/app/inspections/page.tsx` | PRD의 "샘플 HTML 리포트 임베드"가 대시보드에 구현되지 않음(`report.html`/iframe 참조 없음). 점검 이력·추이·Incidents 4단계/타임라인은 구현됨. | 임베드(sandbox iframe, `public/report.html`) 추가하거나 PRD 비목표로 수정. |
| C-3 | MEDIUM | `dashboard/data/*`, `inspector/sample/*` | 대시보드 데이터는 샘플이다. PRD 안티골("재현 못 한 것을 재현한 척 표기 금지")에 따라 화면/README에 "샘플 데이터" 표기와 검증 범위(컨테이너 한계: LVM/firewalld) 명시 여부 확인 필요. `docs/05-test-report.md`는 아직 없음(PRD가 요구). | UI 배지 "샘플 데이터" 추가, 05-test-report.md 작성. |
| C-4 | LOW | `inspector/render_html.py:303-310` | `merge_runs`가 `run_id`/`generated_at`/`host` 키 부재 시 `KeyError`로 전체 리포트 실패. | `.get` 및 스키마 검증, 불량 파일은 경고 후 건너뜀. |
| C-5 | LOW | `dashboard/lib/data.ts:12-22` | JSON 스키마 검증 없이 `as` 캐스팅. 파일이 비어 있으면 빌드/렌더 시 `runs[idx]` undefined 접근(`InspectionsView.tsx:15`). | 간단한 type guard 또는 zod, 빈 배열 처리. |
| C-6 | LOW | `dashboard/package.json` | 모든 의존성이 캐럿(^) 범위. lockfile이 있어 영향 낮음. `next.config.mjs`에 보안 헤더(CSP, X-Frame-Options) 없음. | `headers()`로 CSP/`X-Content-Type-Options` 설정(Vercel 배포 전). |
| C-7 | LOW | `ansible/roles/backup/templates/backup.sh.j2:15` | `2>/dev/null`로 tar 오류 숨김, 상태 메시지에 원인 없음. | stderr를 로그 파일/journal로 보존. |
| C-8 | LOW | `ansible/roles/zabbix_agent/templates/userparameters_lab.conf.j2:4` | `backup.age`는 status 파일 손상 시 산술 오류 -> `-1` 대신 빈 값. 인자 미사용이라 주입 위험은 없음. | 숫자 검증 추가. |

### PRD 목표 대비
| PRD 항목 | 상태 |
|---|---|
| Ansible 3대 동일 구축 role 8종(accounts, ssh_hardening, firewalld, chrony, lvm, backup, inspection, zabbix_agent) | 구현(실행 미검증). 백업은 tar(PRD의 rsync는 선택) |
| inspector -> JSON + HTML (디스크/inode/서비스/로그, ID 부여) | 구현. C-1 결함 |
| Zabbix compose + 호스트/트리거 자동 등록 + 트리거 10종 | 구현 |
| 장애 10종 inject/recover + 공통 라이브러리 | 구현. H-3, M-5, M-6 |
| 런북 10종(4단계) | 구현(변경 목록에 존재) |
| 대시보드(Overview/Inspections/Incidents, 인라인 SVG, Vitest/Playwright) | 구현. HTML 리포트 임베드 누락(C-2) |
| README 다이어그램/스크린샷 | docs/img에 존재 |
| `05-test-report.md`(검증 불가 항목 명시) | 미작성 |
| CRITICAL | 해당 없음 |

## 결과 표(심각도별 건수)
| 심각도 | 건수 | ID |
|---|---|---|
| CRITICAL | 0 | - |
| HIGH | 3 | H-1, H-2, H-3 |
| MEDIUM | 10 | M-1~M-7, C-1, C-2, C-3 |
| LOW | 14 | L-1~L-9, C-4~C-8 |
| 합계 | 27 | |

## 판정
**불통과(조건부).** 통과 기준은 CRITICAL/HIGH 0건이며 현재 HIGH 3건(H-1 sudoers pager 권한 상승, H-2 백업 아카이브 world-readable에 shadow/호스트 키 포함, H-3 privileged 컨테이너에서 `date -s`가 호스트 시계를 변경)이 남아 있다. 세 건 수정 후 재검토하면 통과 가능하며, MEDIUM은 M-1(포트 loopback 바인딩), M-5(컨테이너 가드), C-1(인증 실패 점검 기준)을 우선 처리할 것을 권고한다. CRITICAL(하드코딩 시크릿, 셸 인젝션 등)은 발견되지 않았다.


---
## 회차 2 (재검토 결과 반영) — 2026-12-16

| 항목 | 조치 | 검증 |
|---|---|---|
| H-1 sudoers 페이저 탈출 | 와일드카드 제거, `--no-pager`와 대상 서비스 고정 (`accounts_ops_sudo_commands`) | `ansible/tests/test_security.py::test_ops_sudo_has_no_wildcard_and_forces_no_pager` |
| H-2 백업 아카이브 world-readable | `umask 077`, 디렉터리 0700, 아카이브 `chmod 0600`, role에 0700 디렉터리 태스크 | `test_backup_archives_are_root_only` |
| H-3 호스트 시계 변경 | `date -s` 제거, chronyd 중지 + `chrony.offset` 모의값 파일 방식으로 대체(런북에 명시) | `test_time_drift_never_changes_host_clock` |
| M-1 SSH 포트 0.0.0.0 공개 | lab 포트를 `127.0.0.1`에 바인딩 | `test_lab_ports_bound_to_loopback` |
| M-5 FAULT_LAB만으로 가드 | `/.dockerenv` 확인 추가(`FAULT_ALLOW_NON_CONTAINER=1`로만 우회) | faults 테스트 통과 |
| C-1 로그 점검 | 이미지에 rsyslog 추가, 항목명을 `SSH 인증 실패(누적)`으로 정정 | inspector 테스트 통과 |
| 샘플 데이터 미표기·샘플 리포트 미연결 | Inspections 페이지에 샘플 안내와 `sample-report.html` 링크 | Playwright E2E |

**미조치(수용)**: 나머지 MEDIUM/LOW(10050 포트 소스 제한, Zabbix agent RPM GPG 검사, Zabbix 기본 Admin 비밀번호 안내 등)는 랩 전용 범위로 `docs/07-wrapup.md`의 남은 과제에 기록.

**재판정: CRITICAL 0 / HIGH 0 → 통과** (반복 횟수 1회)
