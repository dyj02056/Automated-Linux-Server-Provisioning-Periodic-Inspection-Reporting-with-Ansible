# 05. 테스트 리포트 (회차 2, 2026-12-16)

## 검증한 것 (실제 명령 출력)
| 영역 | 명령 | 결과 |
|---|---|---|
| inspector | `python -m unittest discover -s inspector -t .` | 23 tests OK |
| ansible(구조·보안 설정 문자열) | `... -s ansible -t .` | 10 tests OK |
| lab | `... -s lab -t .` | 5 tests OK |
| zabbix | `... -s zabbix -t .` | 20 tests OK |
| faults | `... -s faults -t .` | 13 tests OK (`bash -n`, `--dry-run`, 가드) |
| runbooks | `... -s runbooks -t .` | 7 tests OK |
| README 링크 | `... -s tests -t .` | 1 test OK |
| 대시보드 단위 | `npm test` | 15 passed |
| 대시보드 E2E | `npx playwright test e2e/dashboard.spec.ts` | 4 passed (페이지 4종, 카드 10, 스테퍼 4단계, 콘솔 에러 0) |
| 대시보드 빌드 | `npm run build` | 성공(정적 15 페이지) |
| Compose 문법 | `docker compose -f lab/docker-compose.yml config`, zabbix 동일(더미 비밀번호) | 종료코드 0 |

## 커버리지
- Python 로직(`inspector`, `zabbix`, 테스트 제외, `coverage run -a` 전체 스위트): **90%** (inspect_server 80%, render_html 97%, provision 97%)
- 대시보드 `lib/`: 92.5% 문장 커버리지(aggregate.ts 97%). `components/`는 Vitest 대상이 아니라 Playwright E2E로 렌더 확인(라인 커버리지 수치 없음), `lib/ui.ts`는 0%.
- 게이트(80%): 로직 코드 기준 충족. UI 컴포넌트는 수치로 입증하지 못함 → 아래 검증 한계에 포함.

## 검증 불가 (사용자 확인 방법)
| 항목 | 이유 | 확인 방법 |
|---|---|---|
| `ansible-playbook` 실행, `--syntax-check`, ansible-lint | 이 PC(Windows)에 Ansible 없음, WSL 배포판 없음 | Linux/WSL Ubuntu에서 `ansible-galaxy collection install community.general ansible.posix` 후 `ansible-playbook -i ansible/inventory/lab.yml ansible/site.yml --syntax-check` |
| 컨테이너 기동(systemd, LVM loop, firewalld) | Docker 데몬 미가동, 호스트 커널 loop/dm 의존 | Docker 실행 후 `docker compose -f lab/docker-compose.yml up -d --build`, `docker exec web01 lvs`, `firewall-cmd --state` |
| Zabbix 실가동·프로비저닝 | 컨테이너 미기동 | `docker compose -f zabbix/docker-compose.yml --env-file zabbix/.env up -d` 후 `python zabbix/provision.py` |
| 장애 10종 실제 주입 | root·lab 컨테이너 필요 | `FAULT_LAB=1`로 `faults/NN-*/inject.sh`, Zabbix 트리거 발화 시간으로 MTTD/MTTR 실측 |
| 점검 스크립트의 실서버 출력 | 실제 Rocky 환경 없음 | 컨테이너에서 `python3 -m inspector.inspect_server --host web01 --role web --out /tmp/o` |
| 시각 품질(성능·실브라우저 다양성) | Chromium 1종, gan-evaluator 미사용 | 대시보드를 여러 브라우저에서 열람 |
| Vercel 배포 | 허용됐으나 사용자 확인 전 미실행 | Vercel에서 Root Directory `dashboard`로 import |

대시보드의 점검 결과·MTTD/MTTR은 샘플 데이터이며 화면에도 표기함.
