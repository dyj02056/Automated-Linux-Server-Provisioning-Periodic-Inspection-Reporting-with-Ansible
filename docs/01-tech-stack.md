# 01. 기술 스택 (② 확정, 조사일 2026-12-16)

| 영역 | 확정 | 비고 |
|---|---|---|
| 모드 | 전체 | ① |
| 플랫폼 | 웹 대시보드(A) + IaC/CLI 랩(B) | 랩은 샌드박스 실행 검증 불가 가능 |
| 대상 OS | Rocky Linux 9.x | 조사: 최신 10.3 / 9.9(2026-11-16). Zabbix 7.0 EL9 패키지 안정성으로 9 고정 |
| 구성 자동화 | Ansible (ansible-core, role 기반) | 계정/SSH/firewalld/chrony/LVM/백업 |
| 모니터링 | Zabbix 7.0 LTS | 조사: 8.0 LTS가 2026-11-05 출시되었으나 갓 나와 랩 안정성 위해 7.0 고정 |
| 랩 실행 | Docker Compose (사용자 지정) | 특권 systemd 컨테이너 3대 + Zabbix(server/web/DB). LVM(loop 디바이스), firewalld, 디스크풀(실제 LV/loop fs 채우기)을 가능한 한 실기술로 재현 |
| 점검 스크립트 | Python 3 (표준 라이브러리) -> HTML 리포트 + JSON | 테스트도 표준 `unittest` |
| 대시보드 | Next.js + TypeScript, Vercel 배포 | 테스트: Vitest + Playwright(E2E) |
| DB | 없음 (JSON 파일) | Neon 비선택 |
| 린트 | ansible-lint, yamllint | 있으면 사용, 없으면 검증 불가 기록 |

## 허용 외부 서비스
- 허용: Vercel 배포, GitHub push/PR
- 비허용(mock/생략): Neon, 결제, 유료 API

## 비선택안
- Vagrant+VirtualBox: 사용자가 Docker Compose 지정
- Vite SPA / 정적 HTML: Vercel 정합성과 시각화 확장성에서 Next.js 우위
