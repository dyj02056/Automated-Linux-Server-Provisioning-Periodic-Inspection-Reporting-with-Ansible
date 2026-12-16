# 01. PRD / 설계 (③ 승인 대상)

## 의도와 why
운영 현장의 "구축 → 예방점검 → 장애 대응" 사이클(와치올 예방점검체계와 같은 개념)을 한 저장소에서 재현한다.
S-1은 서버 3대를 코드로 동일하게 구축하고 정기점검 리포트를 자동 생성, S-2는 같은 서버에 Zabbix를 붙여 장애 10종을 주입하고 RCA 런북으로 남긴다.
두 결과를 README와 대시보드로 "한눈에" 보여 주는 것이 포트폴리오 목표다.

## 목표 / 비목표 / 안티골
- 목표: Ansible로 3대 동일 구축(멱등), 점검 스크립트 -> HTML/JSON 리포트, Zabbix 연동 장애 10종 inject/recover 스크립트, 장애별 4단계 런북, 시각화 대시보드(Vercel), 시각화 풍부한 README.
- 비목표: 실제 클라우드/베어메탈 프로비저닝, Neon DB, 알림 연동(Slack 등), 운영급 HA.
- 안티골: 컨테이너라서 재현 못 한 것을 재현한 척 표기. (LVM/firewalld/디스크풀이 컨테이너 한계로 대체 구현인 경우 문서에 명시)

## 접근법 (검토한 3안)
1. **Compose 특권 systemd 컨테이너 + loop 디바이스 LVM (채택, 사용자 지정 Docker Compose 내 최선)**: Rocky 9 systemd 이미지를 privileged로 실행, 엔트리포인트가 loop 파일로 PV/VG/LV를 만들어 마운트 -> 실제 LVM, 실제 firewalld(nftables), 실제 디스크 풀(LV 가득 채움). 단점: Docker Desktop(WSL2) 커널에 dm/loop 필요, 검증은 사용자 환경.
2. 일반 컨테이너 + 모의(mock) LVM/방화벽: 어디서나 돌지만 요구 기술을 흉내만 냄 -> 사용자 요구("해당 기술로")에 반함.
3. Vagrant VM: 가장 현실적이나 사용자가 Docker Compose를 지정.

## 구조
```
lab/            docker-compose.yml, images/rocky-systemd, lab entrypoint(LVM loop 셋업)
ansible/        inventory, site.yml, roles: accounts ssh_hardening firewalld chrony lvm backup inspection zabbix_agent
inspector/        inspect.py (disk/service/log 점검 -> JSON+HTML), templates, tests (unittest)
zabbix/         compose(server, web, postgres), 호스트·템플릿 자동 등록 스크립트, 트리거 정의
faults/         10종 inject.sh / recover.sh (공통 라이브러리)
runbooks/       RCA-01..10.md (탐지 -> 원인 분석 -> 조치 -> 재발 방지) + 타임라인
dashboard/      Next.js(TS) 대시보드, data/*.json (샘플+실측 병행), Vitest, Playwright
docs/img/       README용 SVG 다이어그램 (아키텍처, 점검 흐름, 장애 사이클)
```

## S-1 상세
- 서버 3대: web01, app01, db01 (역할만 다르고 공통 baseline 동일)
- Role: accounts(관리자/운영 계정, sudo, 비번 정책), ssh_hardening(루트 로그인 금지, 키 인증, 암호 알고리즘), firewalld(기본 drop, 역할별 서비스 허용), chrony(시간 동기), lvm(VG/LV 생성·ext 마운트·확장), backup(rsync/tar + 보존 정책 + systemd timer)
- 점검 `inspector`: 디스크 사용률/inode, 서비스 상태(sshd, chronyd, firewalld, crond 등), 로그(auth 실패, error 수, journal) 점검, 임계값 -> OK/WARN/CRIT, 서버별 JSON + 통합 HTML 리포트(요약 카드, 게이지, 표). 와치올식 점검 체크리스트 ID 부여.

## S-2 상세: 장애 10종
| # | 장애 | 재현 | 탐지(Zabbix) |
|---|---|---|---|
| 01 | 디스크 풀 | LV를 fallocate로 100% | vfs.fs.size pused 트리거 |
| 02 | inode 고갈 | 소형 파일 대량 생성 | vfs.fs.inode |
| 03 | 메모리 누수 | 점진 할당 프로세스 | vm.memory.size[pavailable] |
| 04 | 서비스 다운 | chronyd/sshd stop | proc.num, service state |
| 05 | CPU 폭주 | busy loop | system.cpu.util |
| 06 | 방화벽 포트 차단 | firewalld rule 오설정 | net.tcp.service |
| 07 | 시간 동기 이탈 | chrony 중지 + 시간 offset | chrony offset 항목 |
| 08 | 로그 폭주 | 로그 무한 생성, logrotate 미동작 | log size / disk 증가율 |
| 09 | SSH 무차별 대입/계정 잠금 | 실패 로그인 반복 | log 감시 |
| 10 | 백업 실패 | 백업 대상 권한/공간 오류 | 백업 상태 항목 |
각 런북은 증상·탐지 경로(트리거명)·진단 명령·근본 원인·조치·재발 방지(Ansible 코드 수정 위치 포함).

## 대시보드 (Next.js, JSON 데이터, Vercel)
- Overview: 3대 아키텍처 다이어그램, 서버 상태 카드, 하드닝 점수 도넛
- Inspections: 날짜별 리포트 이력, 항목별 추이 그래프, 샘플 HTML 리포트 임베드
- Incidents: 10종 카드 -> 상세에서 4단계 스테퍼(탐지/분석/조치/재발방지)와 타임라인, MTTD/MTTR
- 시각화는 의존성 최소화(인라인 SVG 중심). 접근성·반응형 고려.

## README
상단 요약, 배지, Mermaid+SVG 다이어그램, 빠른 시작(docker compose up -> ansible-playbook -> inspect -> 장애 주입), 장애 10종 표, 대시보드 스크린샷, 검증 범위 표.

## 테스트·검증 전략
- inspect.py: unittest (임계값, 파서, HTML 생성)
- Ansible: `ansible-playbook --syntax-check`, ansible-lint/yamllint(있을 때)
- faults/runbooks: 스크립트 구조·런북 4단계 필수 섹션 검증 테스트, shellcheck(있을 때)
- 대시보드: Vitest 단위 + Playwright E2E, `next build`
- **검증 불가 가능**: 이 환경에서 특권 컨테이너·LVM·Zabbix 실가동. 사용자가 직접 `docker compose up`으로 확인하는 절차를 `05-test-report.md`에 기재.

## 빌더에게 맡기는 것
세부 임계값, Zabbix 아이템 키 정확한 문구, 색상 팔레트(대시보드), 런북 문장.
