import Link from "next/link";
import { StatusChip } from "@/components/StatusChip";
import { incidentStats } from "@/lib/aggregate";
import { loadIncidents } from "@/lib/data";
import { breakable } from "@/lib/ui";

export const metadata = { title: "장애 RCA — Watchtek Ops Console" };

export default function IncidentsPage() {
  const list = loadIncidents();
  const st = incidentStats(list);
  return (
    <>
      <header className="page-h">
        <p className="eyebrow mono">INCIDENTS</p>
        <h1>장애 {st.total}종 RCA</h1>
        <p className="lead">위험 {st.crit} · 경고 {st.warn} · 평균 탐지 {st.avgMttd}분 · 평균 복구 {st.avgMttr}분</p>
      </header>
      <ul className="grid-inc" data-testid="incident-grid">
        {list.map((i) => (
          <li key={i.slug}>
            <Link href={`/incidents/${i.slug}`} className="inc-card panel" data-testid="incident-card">
              <div className="row-between">
                <span className="mono muted">#{i.id}</span>
                <StatusChip status={i.severity} />
              </div>
              <h2>{i.title}</h2>
              <p className="mono muted">{i.target} · {breakable(i.zabbix_item)}</p>
              <dl className="bars">
                <div>
                  <dt>MTTD</dt>
                  <dd>
                    <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                      <rect width="100" height="8" rx="4" fill="var(--line)" />
                      <rect width={(i.mttd_min / st.maxMttd) * 100} height="8" rx="4" fill="var(--accent)" />
                    </svg>
                    <span className="mono">{i.mttd_min}분</span>
                  </dd>
                </div>
                <div>
                  <dt>MTTR</dt>
                  <dd>
                    <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                      <rect width="100" height="8" rx="4" fill="var(--line)" />
                      <rect width={(i.mttr_min / st.maxMttr) * 100} height="8" rx="4" fill="var(--warn)" />
                    </svg>
                    <span className="mono">{i.mttr_min}분</span>
                  </dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
