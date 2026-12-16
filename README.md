<div align="center">

<img src="docs/img/icon.svg" alt="서버 점검 아이콘" width="120" height="120">

# Rocky Linux 서버 자동 구축 · 정기점검 · 장애 RCA 랩

**Ansible로 3대를 똑같이 구축하고 → 매일 점검 리포트를 만들고 → 장애 10종을 일부러 터뜨려 원인을 분석한다**

![Rocky](https://img.shields.io/badge/Rocky_Linux-9-10b981?logo=rockylinux&logoColor=white)
![Ansible](https://img.shields.io/badge/Ansible-8_roles-ee0000?logo=ansible&logoColor=white)
![Zabbix](https://img.shields.io/badge/Zabbix-7.0_LTS-d40000)
![Python](https://img.shields.io/badge/Python-stdlib_only-3776ab?logo=python&logoColor=white)
![Next.js](https://img.shields.io/badge/Dashboard-Next.js_16-000?logo=nextdotjs)

**🔗 [라이브 대시보드 열기](https://linux-provisioning-inspection-dashb.vercel.app)** · [장애 런북 10종](runbooks/) · [샘플 점검 리포트](inspector/sample/report.html)

<img src="docs/img/dashboard-overview.png" alt="대시보드 Overview" width="880">

</div>

---

## 📌 한눈에 보기

| | S-1 구축형 | S-2 장애형 |
|---|---|---|
| 하는 일 | Rocky 서버 3대 초기 설정 자동화 + 예방점검 리포트 | Zabbix 모니터링 + 장애 10종 재현 + RCA 런북 |
| 핵심 산출물 | Ansible role 8개 · 점검 스크립트 · HTML 리포트 | inject/recover 스크립트 20개 · 런북 10개 · 트리거 10개 |
| 개념 | 와치올 **예방점검체계** | **탐지 → 원인 분석 → 조치 → 재발 방지** |
| 코드 위치 | `ansible/` `inspector/` `lab/` | `zabbix/` `faults/` `runbooks/` |

---

## 🗺️ 구조도

### 1) 프로젝트 구조 — 폴더가 무엇을 하는가

<img src="docs/img/structure.svg" alt="프로젝트 구조도" width="880">

### 2) 런타임 아키텍처 — 실제로 어떻게 연결되는가

<img src="docs/img/architecture.svg" alt="런타임 아키텍처" width="880">

### 3) 데이터 흐름

```mermaid
flowchart LR
    A[Ansible role 8개] -->|구축| S[(web01 · app01 · db01)]
    S -->|점검 타이머| I[inspector<br/>디스크·서비스·로그]
    I --> J[inspection JSON]
    J --> H[HTML 리포트]
    J --> D[Next.js 대시보드]
    S -->|agent2| Z[Zabbix 7.0]
    F[faults/ 장애 주입] -.->|재현| S
    Z -->|트리거 발화| R[RCA 런북<br/>탐지→분석→조치→재발방지]
    R --> D
```

---

## 🧰 기술 스택

| 영역 | 기술 | 버전 | 용도 |
|---|---|---|---|
| 대상 OS | Rocky Linux | 9.x | 구축 대상 서버 3대 (systemd 컨테이너) |
| 구성 자동화 | Ansible (ansible-core) | role 8개 | 계정 · SSH 하드닝 · firewalld · chrony · LVM · 백업 |
| Ansible 컬렉션 | `community.general`, `ansible.posix` | - | lvol · sysctl 등 모듈 |
| 랩 실행 | Docker Compose | v2 | 특권 systemd 컨테이너, loop 디바이스 LVM |
| 모니터링 | Zabbix server / web / agent2 | 7.0 LTS | 장애 탐지 · 트리거 10개 |
| 모니터링 DB | PostgreSQL | 16 | Zabbix 저장소 |
| 점검 스크립트 | Python | 3 (표준 라이브러리만) | 디스크·서비스·로그 점검, JSON → HTML 리포트 |
| 장애 주입 | Bash | - | `fallocate` · `firewall-cmd` · `chronyc` · `systemctl` 등 실제 명령 |
| 대시보드 | Next.js (App Router) · React · TypeScript | 16.5 · 19 · 7 | Overview / Inspections / Incidents |
| 시각화 | 인라인 SVG (직접 구현) | - | 도넛 · 게이지 · 추이 · 스테퍼 · 구성도 (차트 라이브러리 없음) |
| 테스트 | `unittest` · Vitest · Playwright | - · 5 · 1.66 | Python 79개 · 단위 17개 · E2E · 겹침 스캐너 |
| 배포 | Vercel · GitHub | - | `dashboard/` 자동 배포 (Root Directory) |
| DB | 없음 (JSON 파일) | - | 점검 결과·장애 카탈로그는 JSON으로 관리 |

---

## 📸 대시보드

> 모든 화면은 PC(1440px)와 모바일(375px)에서 글자 겹침·잘림이 없도록 확인했습니다. 표시 데이터는 **샘플 데이터**입니다.

### Overview — 서버 상태 · 구성도 · 헬스 점수
<img src="docs/img/dashboard-overview.png" alt="Overview" width="880">

### Inspections — 점검 이력 · 게이지 · 추이 · 항목 표
<img src="docs/img/dashboard-inspections.png" alt="Inspections" width="880">

### Incidents — 장애 10종 한눈에
<img src="docs/img/dashboard-incidents.png" alt="Incidents" width="880">

### Incident 상세 — 4단계 스테퍼 · 타임라인 · 재현/복구 명령
<img src="docs/img/dashboard-incident-detail.png" alt="Incident 상세" width="880">

### 모바일

| Overview | Incident 상세 |
|---|---|
| <img src="docs/img/dashboard-mobile-overview.png" alt="모바일 Overview" width="300"> | <img src="docs/img/dashboard-mobile-incident-detail.png" alt="모바일 상세" width="300"> |

```powershell
cd dashboard
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest
npm run e2e          # Playwright
npm run scan:overlap # 전 화면 x 4개 너비에서 글자 겹침·넘침 스캔 (서버 실행 필요: npm run build && npx next start -p 3100)
```

---

## S-1. 구축과 정기점검

| role | 내용 |
|---|---|
| `accounts` | 관리/운영 계정, sudoers 검증 배포, 비밀번호 만료 정책 |
| `ssh_hardening` | root 로그인 금지, 키 인증 전용, 시도 횟수 제한, `sshd -t` 검증 |
| `firewalld` | 기본 존 drop + 역할별 허용 서비스 |
| `chrony` | 시간 동기화 |
| `lvm` | loop 디바이스 PV/VG/LV, ext4, `/data` 마운트, `lvextend` 지원 |
| `backup` | tar 백업 + systemd timer + 보존 정책 + 상태 파일 (root 전용 0700/0600) |
| `inspection` | 점검 스크립트 배포 + 정기 실행 타이머 |
| `zabbix_agent` | agent2 + 사용자 파라미터(`backup.status`, `chrony.offset`) |

![점검 흐름](docs/img/inspection-flow.svg)

점검 항목은 디스크/inode 사용률, 핵심 서비스 상태, SSH 인증 실패·시스템 오류 로그이고 OK / WARN / CRIT으로 판정합니다.

## S-2. 장애 10종 RCA

![장애 사이클](docs/img/incident-cycle.svg)

| # | 장애(런북) | 대상 | Zabbix 아이템 | 심각도 | MTTD / MTTR (샘플) |
|---|---|---|---|---|---|
| 01 | [디스크 풀(/data 100%)](runbooks/RCA-01-disk-full.md) | web01 | `vfs.fs.size[/data,pused]` | 🔴 CRIT | 2분 / 12분 |
| 02 | [inode 고갈](runbooks/RCA-02-inode-exhaustion.md) | app01 | `vfs.fs.inode[/data,pfree]` | 🔴 CRIT | 3분 / 20분 |
| 03 | [메모리 누수](runbooks/RCA-03-memory-leak.md) | app01 | `vm.memory.size[pavailable]` | 🔴 CRIT | 5분 / 15분 |
| 04 | [핵심 서비스 다운(chronyd/sshd)](runbooks/RCA-04-service-down.md) | db01 | `proc.num[chronyd]` | 🔴 CRIT | 1분 / 5분 |
| 05 | [CPU 폭주](runbooks/RCA-05-cpu-runaway.md) | web01 | `system.cpu.util` | 🟠 WARN | 3분 / 10분 |
| 06 | [방화벽 포트 오차단](runbooks/RCA-06-firewall-block.md) | web01 | `net.tcp.service[tcp,,80]` | 🔴 CRIT | 2분 / 8분 |
| 07 | [시간 동기 이탈](runbooks/RCA-07-time-drift.md) | db01 | `chrony.offset` | 🟠 WARN | 10분 / 10분 |
| 08 | [로그 폭주](runbooks/RCA-08-log-flood.md) | app01 | `vfs.file.size[/var/log/app.log]` | 🟠 WARN | 4분 / 25분 |
| 09 | [SSH 무차별 대입](runbooks/RCA-09-ssh-bruteforce.md) | web01 | `log.count[/var/log/secure,Failed password]` | 🔴 CRIT | 3분 / 15분 |
| 10 | [백업 실패](runbooks/RCA-10-backup-failure.md) | db01 | `backup.status` | 🔴 CRIT | 30분 / 45분 |

> MTTD/MTTR 값은 대시보드 표시용 **샘플 값**입니다. 실제 랩 실행 후 `faults/catalog.json`을 갱신하세요.

모든 장애 스크립트는 `--dry-run`으로 먼저 확인할 수 있고, 실제 실행은 컨테이너 안에서 `FAULT_LAB=1`일 때만 되며 `FAULT_TTL`초 뒤 자동 복구됩니다. 시간 이탈(07)은 컨테이너가 호스트 시계를 공유하므로 시계를 바꾸지 않고 모의 오프셋으로 재현합니다.

---

## 🚀 빠른 시작 (랩)

> 필요: Docker, Ansible(+ `community.general`, `ansible.posix`). 자세한 제약은 [`lab/README-lab.md`](lab/README-lab.md).

```bash
# 1) 서버 3대 기동
export ANSIBLE_PUBKEY="$(cat ~/.ssh/lab_ed25519.pub)"
docker compose -f lab/docker-compose.yml up -d --build

# 2) 구축 (멱등)
ansible-playbook -i ansible/inventory/lab.yml ansible/site.yml

# 3) 점검 리포트
python -m inspector.render_html --in inspector/sample --out report.html

# 4) 모니터링 + 장애 주입
cp zabbix/.env.example zabbix/.env   # 비밀번호 수정
docker compose -f zabbix/docker-compose.yml --env-file zabbix/.env up -d
python zabbix/provision.py --dry-run
docker exec web01 env FAULT_LAB=1 bash /opt/faults/01-disk-full/inject.sh --dry-run
```

## ✅ 테스트

```bash
python -m unittest discover -s inspector -t .   # ansible, lab, zabbix, faults, runbooks, tests 동일
```

## 🔍 검증 범위 (정직한 표)

| 항목 | 상태 |
|---|---|
| 점검 스크립트, HTML 생성, 계약 JSON | ✅ 단위 테스트 통과 |
| Ansible role 구조·핵심 설정 문자열 | ✅ 테스트 통과, ⚠️ `ansible-playbook` 실행·lint는 작성 환경에 Ansible이 없어 **미실행** |
| Docker Compose 문법 (lab, zabbix) | ✅ `docker compose config` 통과, ⚠️ `up`(LVM·systemd·firewalld 실가동)은 **미실행** |
| 장애 스크립트 | ✅ 구문·`--dry-run`·가드 테스트, ⚠️ 실제 주입은 **미실행** |
| 대시보드 | ✅ Vitest, Playwright E2E, `next build`, 글자 겹침 스캔(4개 너비) |
| 대시보드 데이터 | ⚠️ 점검 결과·MTTD/MTTR은 **샘플 데이터** |

## 📁 저장소 구조

```
ansible/    inventory, site.yml, roles/ (8)        ← 서버 구축
lab/        Docker Compose, Rocky 9 systemd 이미지  ← 3대 서버 실행 환경
inspector/  점검 스크립트 + HTML 리포트 + 샘플        ← 예방점검
zabbix/     compose, 트리거 정의, 프로비저닝          ← 모니터링
faults/     장애 10종 inject/recover + catalog.json ← 장애 재현
runbooks/   RCA-01 ~ RCA-10                          ← 탐지→분석→조치→재발방지
dashboard/  Next.js 대시보드                          ← 시각화 (Vercel)
docs/       단계별 산출 문서, img/                    ← 설계·검토·테스트 기록
```
