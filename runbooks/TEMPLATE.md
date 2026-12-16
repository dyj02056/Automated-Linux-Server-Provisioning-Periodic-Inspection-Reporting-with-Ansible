# RCA-NN: <장애 제목>

- **대상**: <host (web01|app01|db01)>
- **심각도**: <WARN|CRIT>
- **트리거**: <Zabbix 트리거 이름> (아이템 키 `<zabbix_item>`)
- **MTTD**: <N>분 / **MTTR**: <N>분 (faults/catalog.json 기준)
- **장애 주입 / 복구**: `faults/NN-slug/inject.sh` / `faults/NN-slug/recover.sh`

## 1. 탐지

어떤 알림/지표로 알게 되는가. Zabbix 트리거 이름과 item key, 확인 명령.

```bash
<탐지 명령>
```

예상 출력:

```text
<출력 예>
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | |
| T+<MTTD>분 | 탐지 | |
| T+<..>분 | 원인 분석 | |
| T+<MTTD+MTTR>분 | 복구 완료 | |

## 2. 원인 분석

근본 원인을 좁히는 명령과 해석 방법.

```bash
<분석 명령>
```

예상 출력:

```text
<출력 예>
```

## 3. 조치

복구 절차(명령). 반드시 롤백 방법을 함께 적는다.

```bash
<조치 명령>
```

롤백: <되돌리는 방법>

## 4. 재발 방지

트리거/임계 개선, 설정 표준화, Ansible 코드 위치(`ansible/roles/<role>/`).
