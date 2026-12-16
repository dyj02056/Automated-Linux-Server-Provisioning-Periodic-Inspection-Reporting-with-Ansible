import Link from "next/link";
import { notFound } from "next/navigation";
import { Stepper } from "@/components/Stepper";
import { StatusChip } from "@/components/StatusChip";
import { getIncident, loadIncidents } from "@/lib/data";
import { repoFile } from "@/lib/ui";

export function generateStaticParams() {
  return loadIncidents().map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = getIncident(slug);
  return { title: `${i?.title ?? "장애"} — Watchtek Ops Console` };
}

export default async function IncidentDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = getIncident(slug);
  if (!i) notFound();
  const total = i.mttd_min + i.mttr_min;
  const pct = (m: number) => (m / total) * 100;
  const events = [
    { t: 0, label: "장애 발생 (inject)", tone: "var(--crit)" },
    { t: i.mttd_min, label: "Zabbix 탐지·알림", tone: "var(--warn)" },
    { t: total, label: "복구 완료 (recover)", tone: "var(--ok)" },
  ];

  return (
    <>
      <header className="page-h">
        <nav aria-label="경로" className="crumb mono"><Link href="/incidents">장애</Link> / #{i.id}</nav>
        <div className="row-between">
          <h1>{i.title}</h1>
          <StatusChip status={i.severity} />
        </div>
        <p className="mono muted">대상 {i.target} · 트리거 “{i.trigger}” · 아이템 {i.zabbix_item}</p>
      </header>

      <section className="panel" aria-labelledby="step-h">
        <h2 id="step-h">대응 4단계</h2>
        <Stepper
          steps={[
            { title: "탐지", body: i.detect },
            { title: "원인 분석", body: i.analyze },
            { title: "조치", body: i.fix },
            { title: "재발 방지", body: i.prevent },
          ]}
        />
      </section>

      <section className="panel" aria-labelledby="tl-h">
        <h2 id="tl-h">타임라인 <small className="muted">MTTD {i.mttd_min}분 · MTTR {i.mttr_min}분</small></h2>
        <svg viewBox="0 0 600 90" role="img" aria-label={`발생 0분, 탐지 ${i.mttd_min}분, 복구 ${total}분`} className="timeline">
          <line x1="20" y1="40" x2="580" y2="40" stroke="var(--line)" strokeWidth="4" strokeLinecap="round" />
          <line x1="20" y1="40" x2={20 + pct(i.mttd_min) * 5.6} y2="40" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
          <line x1={20 + pct(i.mttd_min) * 5.6} y1="40" x2="580" y2="40" stroke="var(--warn)" strokeWidth="4" strokeLinecap="round" />
          {events.map((e, n) => {
            const x = 20 + pct(e.t) * 5.6;
            const anchor = n === 0 ? "start" : n === 2 ? "end" : "middle";
            return (
              <g key={e.label}>
                <circle cx={x} cy="40" r="8" fill="var(--bg)" stroke={e.tone} strokeWidth="3" />
                <text x={x} y="20" textAnchor={anchor} className="tl-t">T+{e.t}분</text>
                <text x={x} y="72" textAnchor={anchor} className="tl-l">{e.label}</text>
              </g>
            );
          })}
        </svg>
      </section>

      <section className="grid-2" aria-label="실행 자료">
        <div className="panel">
          <h2>재현 · 복구 명령</h2>
          <p className="muted">inject</p>
          <pre className="code"><code>{`bash ${i.inject}`}</code></pre>
          <p className="muted">recover</p>
          <pre className="code"><code>{`bash ${i.recover}`}</code></pre>
        </div>
        <div className="panel">
          <h2>런북</h2>
          <p className="mono">{i.runbook}</p>
          <a className="btn" href={repoFile(i.runbook)} target="_blank" rel="noreferrer">
            런북 열기 <span className="sr-only">(새 창)</span>↗
          </a>
        </div>
      </section>
    </>
  );
}
