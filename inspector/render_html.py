"""inspection JSON 목록 -> 자체 완결형 한국어 HTML 리포트 (stdlib only)."""
import argparse
import json
import re
import sys
from html import escape
from pathlib import Path

COLORS = {"OK": "#1f9d6b", "WARN": "#d98a0b", "CRIT": "#d64545"}
LABEL = {"OK": "정상", "WARN": "주의", "CRIT": "위험"}
RANK = {"OK": 0, "WARN": 1, "CRIT": 2}

CSS = """
:root{--ok:#1f9d6b;--warn:#d98a0b;--crit:#d64545;--ink:#17202e;--mute:#6b7686;--line:#e3e8ef;--bg:#f4f6fa;--card:#fff}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 "Pretendard","Noto Sans KR","Malgun Gothic",system-ui,sans-serif}
header{background:linear-gradient(120deg,#12233f,#1d4e89);color:#fff;padding:32px 24px}
header h1{margin:0 0 4px;font-size:24px;letter-spacing:-.3px}
header p{margin:0;opacity:.8;font-size:13px}
main{max-width:1080px;margin:0 auto;padding:24px}
h2{font-size:17px;margin:32px 0 12px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;border-top:4px solid var(--line)}
.card .n{font-size:32px;font-weight:700;line-height:1.1}
.card .l{color:var(--mute);font-size:13px}
.card.ok{border-top-color:var(--ok)}.card.warn{border-top-color:var(--warn)}.card.crit{border-top-color:var(--crit)}
.card.ok .n{color:var(--ok)}.card.warn .n{color:var(--warn)}.card.crit .n{color:var(--crit)}
.badge{display:inline-block;padding:2px 10px;border-radius:999px;color:#fff;font-size:12px;font-weight:700;letter-spacing:.3px}
.badge.OK{background:var(--ok)}.badge.WARN{background:var(--warn)}.badge.CRIT{background:var(--crit)}
section.srv{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px;margin-bottom:16px}
section.srv h3{margin:0 0 12px;font-size:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.role{color:var(--mute);font-weight:400;font-size:13px}
.gauges{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:14px}
.gauge .top{display:flex;justify-content:space-between;font-size:13px}
.gauge .bar{height:10px;background:#e9edf3;border-radius:6px;overflow:hidden;position:relative;margin-top:4px}
.gauge .bar i{display:block;height:100%;border-radius:6px}
.gauge .bar b{position:absolute;top:0;bottom:0;width:1px;background:#17202e55}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line)}
th{color:var(--mute);font-weight:600;background:#fafbfd}
.wrap{overflow-x:auto}
.trend td.c{text-align:center}
.dot{display:inline-block;width:12px;height:12px;border-radius:50%}
.empty{background:var(--card);border:1px dashed var(--line);border-radius:12px;padding:40px;text-align:center;color:var(--mute)}
footer{color:var(--mute);font-size:12px;text-align:center;padding:24px}
@media(max-width:600px){main{padding:14px}.card .n{font-size:26px}}
"""


def e(x):
    return escape(str(x), quote=True)


def badge(s):
    return '<span class="badge %s">%s %s</span>' % (e(s), e(s), LABEL.get(s, ""))


def _pct(v):
    m = re.match(r"\s*(\d+(?:\.\d+)?)\s*%", str(v))
    return float(m.group(1)) if m else None


def _gauge(c):
    p = _pct(c.get("value"))
    name = c.get("name", "")
    if p is None:
        return ('<div class="gauge"><div class="top"><span>%s</span><span>%s</span></div>'
                '<div class="bar" role="img" aria-label="측정 불가"></div></div>' % (e(name), e(c.get("value", "N/A"))))
    w = max(0, min(100, p))
    col = COLORS.get(c.get("status"), COLORS["OK"])
    return ('<div class="gauge"><div class="top"><span>%s</span><b style="color:%s">%s</b></div>'
            '<div class="bar" role="img" aria-label="%s %g%%"><i style="width:%g%%;background:%s"></i>'
            '<b style="left:80%%"></b><b style="left:90%%"></b></div></div>'
            % (e(name), col, e(c.get("value")), e(name), p, w, col))


def _server(s):
    checks = s.get("checks", [])
    gauges = "".join(_gauge(c) for c in checks if c.get("category") == "disk")
    rows = "".join(
        "<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>"
        % (e(c.get("id")), e(c.get("name")), badge(c.get("status", "CRIT")), e(c.get("value")),
           e(c.get("threshold")), e(c.get("detail")))
        for c in checks)
    return ('<section class="srv"><h3>%s <span class="role">%s</span> %s</h3>'
            '<div class="gauges">%s</div><div class="wrap"><table><thead><tr><th>ID</th><th>항목</th>'
            '<th>상태</th><th>값</th><th>임계값</th><th>상세</th></tr></thead><tbody>%s</tbody></table></div></section>'
            % (e(s.get("host")), e(s.get("role")), badge(s.get("status", "CRIT")), gauges, rows))


def _trend(runs):
    hosts = []
    for r in runs:
        for s in r.get("servers", []):
            if s.get("host") not in hosts:
                hosts.append(s.get("host"))
    head = "".join("<th>%s</th>" % e(str(r.get("run_id", ""))[-10:]) for r in runs)
    rows = []
    for h in hosts:
        cells = []
        for r in runs:
            st = next((s.get("status") for s in r.get("servers", []) if s.get("host") == h), None)
            cells.append('<td class="c"><span class="dot" style="background:%s" title="%s"></span></td>'
                         % (COLORS.get(st, "#cbd2dc"), e(st or "-")))
        rows.append("<tr><td>%s</td>%s</tr>" % (e(h), "".join(cells)))
    return ('<div class="wrap"><table class="trend"><thead><tr><th>서버</th>%s</tr></thead><tbody>%s</tbody></table></div>'
            % (head, "".join(rows)))


def render_report(inspections):
    runs = sorted(inspections or [], key=lambda r: str(r.get("generated_at", "")))
    head = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>정기점검 리포트</title><style>%s</style></head><body>' % CSS
    if not runs:
        return (head + '<header><h1>정기점검 리포트</h1></header><main><div class="empty">점검 데이터 없음</div></main></body></html>')
    cur = runs[-1]
    servers = cur.get("servers", [])
    cnt = {k: sum(1 for s in servers if s.get("status") == k) for k in COLORS}
    cards = ('<div class="cards"><div class="card"><div class="n">%d</div><div class="l">점검 서버</div></div>' % len(servers)
             + "".join('<div class="card %s"><div class="n">%d</div><div class="l">%s (%s)</div></div>'
                       % (k.lower(), cnt[k], LABEL[k], k) for k in ("OK", "WARN", "CRIT")) + "</div>")
    body = [
        '<header><h1>정기점검 리포트</h1><p>실행 %s · 생성 %s · 총 %d회 점검 이력</p></header><main>'
        % (e(cur.get("run_id")), e(cur.get("generated_at")), len(runs)),
        "<h2>요약</h2>", cards,
        "<h2>서버별 점검 결과</h2>", "".join(_server(s) for s in servers) or '<div class="empty">점검 데이터 없음</div>',
        "<h2>상태 추이</h2>", _trend(runs),
        "</main><footer>Automated inspection report · 외부 리소스 없음</footer></body></html>",
    ]
    return head + "".join(body)


def merge_runs(docs):
    """같은 run_id의 서버별 JSON을 하나의 run으로 병합한다(호스트 중복은 마지막 것 우선)."""
    merged = {}
    for d in docs:
        m = merged.setdefault(d["run_id"], {"run_id": d["run_id"], "generated_at": d["generated_at"], "servers": {}})
        for s in d.get("servers", []):
            m["servers"][s["host"]] = s
    return [dict(m, servers=list(m["servers"].values())) for _, m in sorted(merged.items())]


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="src", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    runs = merge_runs([json.loads(p.read_text(encoding="utf-8")) for p in sorted(Path(a.src).glob("inspection-*.json"))])
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(render_report(runs), encoding="utf-8")
    print(out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
