# RCA-01: 디스크 풀(/data 100%)

- **대상**: web01
- **심각도**: CRIT
- **트리거**: Disk usage on /data > 90% (아이템 키 `vfs.fs.size[/data,pused]`)
- **MTTD**: 2분 / **MTTR**: 12분
- **장애 주입 / 복구**: `faults/01-disk-full/inject.sh` / `faults/01-disk-full/recover.sh`

## 1. 탐지

요약: pused 임계 초과 알림, df로 /data 100% 확인

- Zabbix 트리거: **Disk usage on /data > 90%** (item key: `vfs.fs.size[/data,pused]`)

```bash
df -hP /data
zabbix_get -s web01 -k 'vfs.fs.size[/data,pused]'
```

예상 출력:

```text
Filesystem                 Size  Used Avail Use% Mounted on
/dev/mapper/vg_data-lv_data  2.0G  2.0G   10M 100% /data
99.5
```

### 타임라인

| 시각 | 단계 | 내용 |
|---|---|---|
| T+0분 | 발생 | `faults/01-disk-full/inject.sh` 로 장애 주입 |
| T+2분 | 탐지 (MTTD 2분) | Zabbix 트리거 `Disk usage on /data > 90%` 발화 |
| T+5분 | 원인 분석 | 아래 2단계 명령으로 원인 특정 |
| T+14분 | 복구 완료 (MTTR 12분) | `faults/01-disk-full/recover.sh` / 조치 후 트리거 해소 확인 |

## 2. 원인 분석

요약: du -xh --max-depth=2 /data, lsof +L1 로 삭제됐지만 열린 파일 확인; 로그/덤프가 원인

```bash
du -xh --max-depth=2 /data | sort -rh | head
lsof +L1 | grep /data
ls -la /data/.fault-fill.img
```

예상 출력:

```text
1.9G	/data
1.9G	/data/.fault-fill.img
-rw-r--r-- 1 root root 2013265920 ... /data/.fault-fill.img
```

## 3. 조치

요약: 오래된 파일 정리·logrotate 실행, 급하면 lvextend -r 로 LV 확장

```bash
bash faults/01-disk-full/recover.sh        # 실습: 채움 파일 제거
sudo logrotate -f /etc/logrotate.conf        # 실무: 로그 강제 로테이션
sudo lvextend -r -L +1G /dev/vg_data/lv_data  # 급할 때 LV 확장(VG 여유 필요)
```

롤백: lvextend는 축소가 불가하므로 사전에 `vgs`로 여유(VFree)를 확인한다. 삭제 전 `tar czf /root/data-backup.tgz <대상>`로 보관한다.

조치 후 확인: `zabbix_get -s web01 -k 'vfs.fs.size[/data,pused]'` 값이 임계 이내로 돌아오고 Zabbix 문제(Problem)가 Resolved 되는지 본다.

## 4. 재발 방지

요약: Zabbix 80/90% 이중 임계, logrotate 보존 정책, LV 여유 VG 확보 (Ansible lvm role)

Zabbix에 80% WARN / 90% CRIT 이중 임계를 두고, logrotate 보존 정책(`rotate 7`, `compress`)을 role 변수로 관리한다.
```ini
# ansible/roles/lvm/defaults/main.yml 의 예
lvm_data_vg_free_min_gb: 2
```

Ansible 코드 위치: ansible/roles/lvm/ (tasks/main.yml, defaults/main.yml: lv 크기·VG 여유), ansible/roles/zabbix_agent/ (UserParameter), ansible/roles/inspection/ (DSK-001 점검)
