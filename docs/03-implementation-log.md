# 03. 구현 로그

| 순서 | 태스크 | 방식 | 결과 |
|---|---|---|---|
| 1 | 스켈레톤·계약 데이터(catalog, 샘플 점검 3회) | 직접 | 스모크 통과 |
| 2 | inspector | 서브에이전트(병렬) | 20 tests |
| 3-4 | Ansible roles 8 + lab compose | 서브에이전트(병렬) | 10 tests, compose config 통과 |
| 5-7 | Zabbix, 장애 10종, 런북 10종 | 서브에이전트(병렬) | 35 tests |
| 8 | Next.js 대시보드 | 서브에이전트(병렬) | Vitest 15, E2E 7, build 통과 |
| 9 | README, SVG 3종 | 직접 | 링크 테스트 |
| 통합 | inspection 서비스 인자, run 병합, Zabbix-랩 네트워크, faults 마운트 | 직접 | 테스트 추가 |
| 수정 | 검토 H-1~H-3 등 | 직접 | 테스트 추가 |

결정 기록(스킬 질문 대신 추천값): 워크트리는 `.worktrees/build`(브랜치 feat/build), 병합은 로컬만. 패키지명 `inspect`→`inspector`(stdlib 충돌). 슬라이스를 병렬 에이전트로 실행(데이터 계약으로 분리). 태스크별 리뷰는 전체 리뷰 1회로 통합(비용).
