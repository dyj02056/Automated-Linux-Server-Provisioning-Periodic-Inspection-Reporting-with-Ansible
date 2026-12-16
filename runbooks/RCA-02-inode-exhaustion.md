# RCA-02: inode 고갈

- **대상**: app01
- **심각도**: CRIT
- **트리거**: Inodes on /data < 10% free (아이템 키 `vfs.fs.inode[/data,pfree]`)
- **MTTD**: 3분 / **MTTR**: 20분
- **장애 주입 / 복구**: `faults/02-inode-exhaustion/inject.sh` / `faults/02-inode-exhaustion/recover.sh`

## 1. 탐지

요약: 용량은 남았는데 No space left on device

- Zabbix 트리거: **Inodes on /data < 10% free** (item key: `vfs.fs.inode[/data,pfree]`)

```bash
df -hP /data && df -iP /data
touch /data/test
zabbix_get -s app01 -k 'vfs.fs.inode[/data,pfree]'
```

예상 출력:

```text
Filesystem  Size Used Avail Use% Mounted on
/dev/mapper/vg_data-lv_data 2.0G 120M 1.8G 7% /data
Filesystem  Inodes  IUsed IFree IUse% Mounted on
/dev/mapper/vg_data-lv_data 131072 131072 0 100% /data
touch: cannot touch '/data/test': No space left on device
0
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/02-inode-exhaustion/inject.sh` 로 장애 주입 |
| T+3분 | 탐지 (MTTD 3분) | Zabbix 트리거 `Inodes on /data < 10% free` 발화 |
| T+8분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+23분 | 복구 완료 (MTTR 20분) | `faults/02-inode-exhaustion/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: df -i 로 inode 100%, 디렉터리별 파일 수(find | cut | sort | uniq -c)로 폭증 경로 특정

```bash
for d in /data/*/ /data/.[!.]*/; do echo "$(find "$d" -xdev 2>/dev/null | wc -l) $d"; done | sort -rn | head
find /data/.fault-inodes -type f | head -3
```

예상 출력:

```text
131000 /data/.fault-inodes/
   120 /data/app/
/data/.fault-inodes/f1
/data/.fault-inodes/f2
```

## 3. 조치

요약: 불필요 소형 파일 일괄 삭제, 생성 주체(세션/캐시) 중단

```bash
bash faults/02-inode-exhaustion/recover.sh   # 실습
find /data/.fault-inodes -type f -delete    # 실무: 대량 삭제는 find -delete(rm * 인자 한계 회피)
systemctl restart app.service               # 생성 주체 중단/재시작
```

롤백: 삭제 대상은 임시/캐시 파일로 한정하고 `find ... -mtime +1 -print | head`로 먼저 확인한다. 삭제는 되돌릴 수 없으므로 업무 데이터는 백업 후 진행.

조치 후 확인: `zabbix_get -s app01 -k 'vfs.fs.inode[/data,pfree]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: inode 임계 트리거 추가, 캐시 정리 cron, mkfs 시 bytes-per-inode 설계

inode 임계 트리거(`Inodes on /data < 10% free`)를 80/90% 이중으로 추가하고 캐시 정리 cron을 배포한다.
```bash
mkfs.xfs -i maxpct=25 /dev/vg_data/lv_data   # 또는 ext4: mkfs.ext4 -i 8192
```

Ansible 코드 위치: ansible/roles/lvm/ (mkfs 옵션 `-i bytes-per-inode` 변수), ansible/roles/zabbix_agent/ (inode 아이템·트리거), ansible/roles/inspection/ (inode 점검)
