import Link from "next/link";
import { ArchDiagram } from "@/components/ArchDiagram";
import { Donut } from "@/components/Donut";
import { StatusChip } from "@/components/StatusChip";
import { checkStatusCounts, formatDate, healthScore, incidentStats, latestAlerts, overallStatus, serverStatusCounts, STATUS_LABEL } from "@/lib/aggregate";
import { loadIncidents, loadInspections } from "@/lib/data";

export default function Overview() {
  const runs = loadInspections();
  const run = runs[runs.length - 1];
  const prev = runs[runs.length - 2];
  const incidents = loadIncidents();
  const stats = incidentStats(incidents);
  const score = healthScore(run);
  const status = overallStatus(run);
  const sc = serverStatusCounts(run);
  const cc = checkStatusCounts(run.servers.flatMap((s) => s.checks));
  const alerts = latestAlerts(run);
  const delta = prev ? score - healthScore(prev) : 0;

  return (
    <>
      <section className="hero panel" aria-labelledby="hero-h">
        <div>
          <p className="eyebrow mono">LATEST RUN · {formatDate(run.generated_at)}</p>
          <h1 id="hero-h">
            서버 3대, <em className={`tone-${status}`}>{STATUS_LABEL[status]}</em> 상태
          </h1>
          <p className="lead">
            Ansible로 구축한 Rocky 9 서버 3대를 주기 점검하고, Zabbix 기반 장애 {stats.total}종을 탐지→원인 분석→조치→재발 방지 4단계로 정리했습니다.
          </p>
          <div className="hero-actions">
            <Link href="/inspections" className="btn">점검 결과 보기</Link>
            <Link href="/incidents" className="btn btn-ghost">장애 RCA {stats.total}종</Link>
          </div>
        </div>
        <div className="hero-donut">
          <Donut value={score} status={status} label="하드닝·헬스 점수" caption="헬스 점수" />
          <p className="muted mono">
            {prev ? `직전 점검 대비 ${delta >= 0 ? "+" : ""}${delta}` : "첫 점검"}
          </p>
        </div>
      </section>

      <section aria-label="핵심 지표" className="kpis">
        <div className="kpi"><span className="kpi-l">정상 서버</span><strong className="mono tone-OK">{sc.OK}<small>/3</small></strong></div>
        <div className="kpi"><span className="kpi-l">경고 서버</span><strong className="mono tone-WARN">{sc.WARN}</strong></div>
        <div className="kpi"><span className="kpi-l">위험 서버</span><strong className="mono tone-CRIT">{sc.CRIT}</strong></div>
        <div className="kpi"><span className="kpi-l">점검 항목</span><strong className="mono">{cc.OK + cc.WARN + cc.CRIT}</strong></div>
        <div className="kpi"><span className="kpi-l">평균 MTTD</span><strong className="mono">{stats.avgMttd}<small>분</small></strong></div>
        <div className="kpi"><span className="kpi-l">평균 MTTR</span><strong className="mono">{stats.avgMttr}<small>분</small></strong></div>
      </section>

      <section className="panel" aria-labelledby="arch-h">
        <h2 id="arch-h">구성도 <small className="muted">최신 점검 상태 반영</small></h2>
        <ArchDiagram servers={run.servers} />
      </section>

      <section className="panel" aria-labelledby="alert-h">
        <div className="row-between">
          <h2 id="alert-h">최근 알림 <small className="muted">{alerts.length}건</small></h2>
          <Link href="/inspections" className="link">전체 보기 →</Link>
        </div>
        <ul className="alerts" data-testid="alerts">
          {alerts.map(({ host, check }) => (
            <li key={host + check.id} className={`alert edge-${check.status}`}>
              <StatusChip status={check.status} />
              <span className="mono">{host}</span>
              <span>{check.name}</span>
              <span className="mono muted">{check.value} <small>({check.threshold})</small></span>
            </li>
          ))}
          {alerts.length === 0 && <li className="muted">활성 알림이 없습니다.</li>}
        </ul>
      </section>
    </>
  );
}
