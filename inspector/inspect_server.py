"""서버 점검 스크립트: 디스크/서비스/로그 -> inspection JSON (stdlib only)."""
import argparse
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

DEFAULTS = {
    "disk": (80, 90),
    "inode": (80, 90),
    "auth_fail": (10, 30),
    "log_err": (20, 50),
    "mounts": ["/", "/data", "/var/log"],
    "services": ["sshd", "chronyd", "firewalld", "crond"],
    "auth_log": "/var/log/secure",
}
RANK = {"OK": 0, "WARN": 1, "CRIT": 2}


def classify(value, warn, crit):
    if value >= crit:
        return "CRIT"
    if value >= warn:
        return "WARN"
    return "OK"


def subprocess_runner(cmd, timeout=60):
    """(returncode, stdout). 도구 없음/타임아웃도 예외 없이 코드로 반환(127/124)."""
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=timeout)
        return p.returncode, p.stdout
    except FileNotFoundError:
        return 127, ""
    except subprocess.TimeoutExpired:
        return 124, ""
    except OSError:
        return 126, ""


def _run(runner, cmd):
    try:
        return runner(cmd)
    except (FileNotFoundError, OSError):
        return 127, ""


def parse_df(text):
    """df -P / df -Pi 출력 -> {mount: 사용률%}."""
    out = {}
    for line in (text or "").splitlines()[1:]:
        parts = line.split()
        if len(parts) < 6 or not parts[4].endswith("%"):
            continue
        try:
            out[parts[5]] = int(parts[4][:-1])
        except ValueError:
            continue
    return out


def _check(id_, category, name, status, value, threshold, detail):
    return {"id": id_, "category": category, "name": name, "status": status,
            "value": value, "threshold": threshold, "detail": detail}


def _disk_checks(runner, th):
    checks = []
    n = 0
    for flag, key, label in (("-P", "disk", "디스크 사용률"), ("-Pi", "inode", "inode 사용률")):
        warn, crit = th[key]
        rc, out = _run(runner, ["df", flag])
        rows = parse_df(out) if rc == 0 else {}
        for m in th["mounts"]:
            n += 1
            tstr = "WARN %g / CRIT %g" % (warn, crit)
            name = "%s %s" % (label, m)
            if m in rows:
                v = rows[m]
                checks.append(_check("DSK-%03d" % n, "disk", name, classify(v, warn, crit),
                                     "%d%%" % v, tstr, "%s used %d%%" % (m, v)))
            else:
                why = "df 실행 불가(rc=%d)" % rc if rc != 0 else "df 결과에 마운트 없음"
                checks.append(_check("DSK-%03d" % n, "disk", name, "CRIT", "N/A", tstr,
                                     "%s: %s" % (m, why)))
    return checks


def _service_checks(runner, th):
    checks = []
    for i, svc in enumerate(th["services"], 1):
        rc, out = _run(runner, ["systemctl", "is-active", svc])
        state = (out or "").strip().splitlines()[0] if (out or "").strip() else ""
        if rc == 127:
            checks.append(_check("SVC-%03d" % i, "service", "서비스 " + svc, "CRIT", "unknown",
                                 "active", "systemctl 실행 불가"))
            continue
        state = state or "unknown"
        checks.append(_check("SVC-%03d" % i, "service", "서비스 " + svc,
                             "OK" if state == "active" else "CRIT", state, "active",
                             "systemctl is-active " + svc))
    return checks


def _count_lines(text):
    return sum(1 for ln in (text or "").splitlines() if ln.strip() and not ln.startswith("-- "))


def _log_checks(runner, th):
    checks = []
    path = th["auth_log"]
    warn, crit = th["auth_fail"]
    tstr = "WARN %g / CRIT %g" % (warn, crit)
    rc, out = _run(runner, ["grep", "-c", "Failed password", path])
    name = "SSH 인증 실패(24h)"
    if rc in (0, 1):
        try:
            n = int((out or "0").strip().splitlines()[0])
        except (ValueError, IndexError):
            n = 0
        checks.append(_check("LOG-001", "log", name, classify(n, warn, crit), "%d건" % n, tstr,
                             "%s Failed password" % path))
    else:
        checks.append(_check("LOG-001", "log", name, "CRIT", "N/A", tstr,
                             "%s 읽기 실패(rc=%d): 파일 없음 또는 grep 불가" % (path, rc)))
    warn, crit = th["log_err"]
    tstr = "WARN %g / CRIT %g" % (warn, crit)
    rc, out = _run(runner, ["journalctl", "-p", "err", "--since", "24 hours ago", "--no-pager", "-q"])
    name = "시스템 오류 로그(24h)"
    if rc == 0:
        n = _count_lines(out)
        checks.append(_check("LOG-002", "log", name, classify(n, warn, crit), "%d건" % n, tstr,
                             "journalctl -p err"))
    else:
        checks.append(_check("LOG-002", "log", name, "CRIT", "N/A", tstr,
                             "journalctl 실행 불가(rc=%d)" % rc))
    return checks


def run_checks(host, role, thresholds=DEFAULTS, runner=subprocess_runner):
    th = dict(DEFAULTS)
    th.update(thresholds or {})
    checks = _disk_checks(runner, th) + _service_checks(runner, th) + _log_checks(runner, th)
    status = max((c["status"] for c in checks), key=RANK.get, default="OK")
    return {"host": host, "role": role, "status": status, "checks": checks}


def build_inspection(servers, now=None):
    now = now or datetime.now().astimezone()
    return {"run_id": "insp-" + now.strftime("%Y-%m-%d"),
            "generated_at": now.isoformat(timespec="seconds"), "servers": servers}


def main(argv=None):
    ap = argparse.ArgumentParser(description="서버 점검 -> inspection JSON")
    ap.add_argument("--host", required=True)
    ap.add_argument("--role", required=True, choices=["web", "app", "db"])
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    doc = build_inspection([run_checks(a.host, a.role)])
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    f = out / ("inspection-%s-%s.json" % (doc["run_id"][5:], a.host))
    f.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f)
    return 0


if __name__ == "__main__":
    sys.exit(main())
