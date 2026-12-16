# 서버 자동 구축·점검·장애 RCA 랩 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (또는 executing-plans). 체크박스로 추적.

**Goal:** Rocky 9 서버 3대를 Ansible로 구축·점검(S-1)하고 Zabbix 기반 장애 10종 RCA 랩(S-2)을 만들어 README와 Vercel 대시보드로 시각화한다.
**Architecture:** 데이터 계약(JSON 2종)을 중심으로 슬라이스를 분리. `inspector/`가 점검 JSON을, `faults/catalog.json`이 장애 카탈로그를 만들고 대시보드는 `dashboard/data/` 복사본을 읽는다.
**Tech Stack:** Ansible, Docker Compose(Rocky 9 systemd), Zabbix 7.0, Python 3 stdlib(unittest), Next.js+TS, Vitest, Playwright.
**Spec:** docs/01-prd.md, docs/01-tech-stack.md

## Global Constraints
- 시크릿 커밋 금지, `.env.example`만. Neon 미사용. 배포(Vercel)·push는 최종 보고에서 사용자 확인 후.
- 컨테이너 한계로 대체 구현한 부분은 문서에 명시(재현 척 금지).
- 한국어 문서, 코드 식별자 영어.

## 데이터 계약 (모든 태스크 공통)
- **inspection JSON** (`inspector/sample/inspection-YYYY-MM-DD.json`, 대시보드 `dashboard/data/inspections/` 동일 복사):
  `{"run_id":str,"generated_at":ISO8601,"servers":[{"host":str,"role":"web|app|db","status":"OK|WARN|CRIT","checks":[{"id":"DSK-001","category":"disk|service|log","name":str,"status":"OK|WARN|CRIT","value":str,"threshold":str,"detail":str}]}]}`
- **catalog** (`faults/catalog.json`, 복사본 `dashboard/data/incidents.json`): 배열, 항목
  `{"id":"01","slug":"disk-full","title":str,"severity":"WARN|CRIT","target":str,"trigger":str,"zabbix_item":str,"detect":str,"analyze":str,"fix":str,"prevent":str,"mttd_min":number,"mttr_min":number,"inject":"faults/01-disk-full/inject.sh","recover":str,"runbook":"runbooks/RCA-01-disk-full.md"}`
- 장애 slug: 01 disk-full, 02 inode-exhaustion, 03 memory-leak, 04 service-down, 05 cpu-runaway, 06 firewall-block, 07 time-drift, 08 log-flood, 09 ssh-bruteforce, 10 backup-failure.

## Review Focus
- 점검 대상 파일/서비스가 없을 때 크래시 대신 CRIT/UNKNOWN 결과
- 빈 로그/거대 로그 입력
- 임계값 경계값(정확히 80%/90%)
- 런북 4단계 섹션 누락 감지
- 카탈로그와 런북/스크립트 파일 존재 불일치

---

### Task 1: 스켈레톤과 스모크
**Files:** Create `README.md`(임시), `Makefile`, `dashboard/`(create-next-app 대신 수동 최소 구성은 Task 6), `inspector/__init__.py`, `inspector/tests/test_smoke.py`, `.env.example`
**Produces:** `make test`(python unittest discover), 디렉터리 구조 lab/ ansible/ inspector/ zabbix/ faults/ runbooks/ dashboard/ docs/img/
- [ ] 스모크 테스트 `test_smoke_imports` 작성(실패 확인) -> 구조 생성 -> `python -m unittest discover -s inspector` 통과 -> 커밋

### Task 2: 점검 스크립트 inspect.py
**Files:** Create `inspector/inspect_server.py`, `inspector/render_html.py`, `inspector/templates/report.html.tpl`, `inspector/tests/test_checks.py`, `inspector/tests/test_render.py`, `inspector/sample/` 샘플 JSON 3종(날짜별 추이용)
**Produces:** `run_checks(host:str, role:str, thresholds:dict=DEFAULTS)->dict`(서버 항목), `classify(value:float, warn:float, crit:float)->"OK|WARN|CRIT"`, `render_report(inspections:list[dict])->str`(HTML), CLI `python inspector/inspect_server.py --out dir`
- [ ] 테스트: classify 경계(79.9=OK,80=WARN,90=CRIT), 디스크 df 파싱, 서비스 inactive->CRIT, 로그 auth 실패 N회->WARN, 대상 없을 때 UNKNOWN 아닌 CRIT+detail, HTML에 서버명/상태 포함
- [ ] 구현: df -P/-i, systemctl is-active, journalctl/`/var/log` 오류 수. subprocess 주입 가능하게(테스트용 runner 인자)
- [ ] 샘플 JSON 생성 후 `render_report`로 `inspector/sample/report.html` 생성, 통과, 커밋

### Task 3: Ansible roles
**Files:** Create `ansible/ansible.cfg`, `ansible/inventory/lab.yml`, `ansible/site.yml`, `ansible/roles/{accounts,ssh_hardening,firewalld,chrony,lvm,backup,inspection,zabbix_agent}/{tasks,templates,defaults,handlers}/`, `ansible/tests/test_roles.py`
- [ ] 테스트(unittest): 각 role에 tasks/main.yml 존재, YAML 파싱 가능, site.yml이 3 호스트 그룹과 role 7+1개 참조, sshd 템플릿에 PermitRootLogin no/PasswordAuthentication no 포함
- [ ] 구현: 멱등 설계(ansible.builtin 모듈), lvm role은 loop 디바이스 변수 사용, backup은 tar+retention+systemd timer, inspection role은 inspect_server.py 배포+timer
- [ ] `ansible-playbook --syntax-check`/ansible-lint는 설치된 경우만 실행, 아니면 검증 불가 기록, 커밋

### Task 4: Docker Compose 랩
**Files:** Create `lab/docker-compose.yml`, `lab/images/rocky-systemd/Dockerfile`, `lab/images/rocky-systemd/entrypoint-lvm.sh`, `lab/tests/test_lab.py`
- [ ] 테스트: compose YAML 파싱, 서비스 web01/app01/db01 존재, privileged+/sys/fs/cgroup, ssh 포트 매핑 2201-2203, entrypoint가 losetup/pvcreate/vgcreate/lvcreate/mkfs 호출 포함
- [ ] 구현 및 `docker compose config` 통과 확인(docker 있음). 실제 up은 시도 후 성패를 기록, 커밋

### Task 5: Zabbix 스택
**Files:** Create `zabbix/docker-compose.yml`(server 7.0, web, postgres), `zabbix/provision.py`(API로 호스트·템플릿·트리거 등록), `zabbix/triggers.json`(장애 10종 트리거), `zabbix/tests/test_triggers.py`
- [ ] 테스트: triggers.json이 catalog의 trigger 이름 10개를 모두 커버, compose 파싱, provision.py의 payload 빌더 순수함수 테스트
- [ ] 구현, `docker compose config` 확인, 커밋

### Task 6: 장애 주입 10종 + 카탈로그
**Files:** Create `faults/lib.sh`, `faults/NN-slug/{inject.sh,recover.sh}` x10, `faults/catalog.json`, `faults/tests/test_faults.py`
- [ ] 테스트: 10종 디렉터리/스크립트 존재, 각 스크립트 `set -euo pipefail`+`--dry-run` 지원, catalog 스키마·id/slug 계약 일치, inject/recover 경로 존재
- [ ] 구현(실제 기술: fallocate, inode 소진, 메모리 점진 할당, systemctl stop, firewall-cmd 오설정, chronyc, logger 폭주, 실패 로그인, 백업 권한), `bash -n` 구문 검증, 커밋

### Task 7: RCA 런북 10종
**Files:** Create `runbooks/RCA-NN-slug.md` x10, `runbooks/TEMPLATE.md`, `runbooks/tests/test_runbooks.py`
- [ ] 테스트: 각 파일에 `## 1. 탐지`,`## 2. 원인 분석`,`## 3. 조치`,`## 4. 재발 방지` 헤더, catalog.runbook 경로와 일치, 빈 섹션 금지
- [ ] 작성, catalog의 detect/analyze/fix/prevent 요약과 일관, 커밋

### Task 8: 대시보드 (Next.js)
**Files:** Create `dashboard/` (package.json, next.config, app/ layout, page(Overview), inspections/page, incidents/page, incidents/[slug]/page, components/{Donut,Gauge,Stepper,Trend,ArchDiagram}.tsx, lib/data.ts, data/, tests/*.test.ts, e2e/*.spec.ts, vercel 설정 불필요)
**Consumes:** 데이터 계약, `dashboard/data/` 복사본
- [ ] Vitest: lib/data 로딩·집계(서버 상태 수, 하드닝 점수), catalog==dashboard/data/incidents.json 동일성
- [ ] Playwright E2E: 3 페이지 렌더, 장애 10카드, 스테퍼 4단계, 콘솔 에러 없음
- [ ] 구현(인라인 SVG, 반응형, 접근성), `npm run build` 통과, 스크린샷 `docs/img/dashboard-*.png` 저장, 커밋

### Task 9: README와 다이어그램
**Files:** Create `README.md`, `docs/img/{architecture,inspection-flow,incident-cycle}.svg`, `docs/img/dashboard-*.png`
- [ ] README: 요약 배지, 아키텍처/흐름 SVG+Mermaid, 빠른 시작, 장애 10종 표, 스크린샷, 검증 범위 표, 링크 점검 테스트(링크된 이미지 파일 존재), 커밋

## Self-Review
- 스펙 커버: S-1 roles(T3)/점검(T2), 랩(T4), S-2 Zabbix(T5)/장애(T6)/런북(T7), 대시보드(T8), README(T9). 공백 없음.
- 타입 일관: 계약 섹션의 필드명이 T2/T6/T8에서 동일 사용.
