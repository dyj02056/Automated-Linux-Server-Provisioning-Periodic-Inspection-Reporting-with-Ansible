"use client";
import { useId, useState } from "react";
import type { Inspection, Status } from "@/lib/types";
import { checkStatusCounts, diskUsages, filterChecks, formatDate, healthScore, scoreOf, STATUS_LABEL, trendSeries } from "@/lib/aggregate";
import { Gauge } from "./Gauge";
import { StatusChip } from "./StatusChip";
import { Trend } from "./Trend";

const FILTERS: (Status | "ALL")[] = ["ALL", "CRIT", "WARN", "OK"];

export function InspectionsView({ runs }: { runs: Inspection[] }) {
  const [idx, setIdx] = useState(runs.length - 1);
  const [filter, setFilter] = useState<Status | "ALL">("ALL");
  const selId = useId();
  const run = runs[idx];
  const rows = run.servers.flatMap((s) => filterChecks(s.checks, filter).map((c) => ({ host: s.host, c })));

  return (
    <>
      <section aria-labelledby="hist-h" className="panel">
        <div className="row-between">
          <h2 id="hist-h">점검 이력</h2>
          <div className="select-wrap">
            <label htmlFor={selId}>실행 선택</label>
            <select id={selId} value={idx} onChange={(e) => setIdx(Number(e.target.value))} data-testid="run-select">
              {runs.map((r, i) => (
                <option key={r.run_id} value={i}>
                  {formatDate(r.generated_at)} · {r.run_id} · 점수 {healthScore(r)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="muted mono">
          {run.run_id} · {formatDate(run.generated_at)} · 전체 점수 {healthScore(run)}
        </p>
      </section>

      <section aria-label="서버별 점검 결과" className="grid-3" data-testid="server-cards">
        {run.servers.map((s) => {
          const c = checkStatusCounts(s.checks);
          return (
            <article key={s.host} className={`panel server-card edge-${s.status}`}>
              <header className="row-between">
                <h3 className="mono">{s.host} <small className="muted">{s.role}</small></h3>
                <StatusChip status={s.status} />
              </header>
              <p className="muted">
                점수 <strong className="mono">{scoreOf(s.checks)}</strong> · 정상 {c.OK} · 경고 {c.WARN} · 위험 {c.CRIT}
              </p>
              <div className="gauges">
                {diskUsages(s).map((d) => (
                  <Gauge key={d.id} percent={d.percent} status={d.status} mount={d.mount} />
                ))}
              </div>
            </article>
          );
        })}
      </section>

      <section aria-labelledby="trend-h" className="panel">
        <h2 id="trend-h">점수 추이 <small className="muted">3회 점검</small></h2>
        <Trend series={trendSeries(runs)} />
      </section>

      <section aria-labelledby="checks-h" className="panel">
        <div className="row-between">
          <h2 id="checks-h">점검 항목</h2>
          <div role="group" aria-label="상태 필터" className="seg">
            {FILTERS.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`filter-${f}`}>
                {f === "ALL" ? "전체" : STATUS_LABEL[f]}
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="점검 항목 표 (가로 스크롤)">
          <table className="checks">
            <thead>
              <tr><th>서버</th><th>ID</th><th>항목</th><th>값</th><th>임계값</th><th>상태</th></tr>
            </thead>
            <tbody>
              {rows.map(({ host, c }) => (
                <tr key={host + c.id}>
                  <td className="mono">{host}</td>
                  <td className="mono">{c.id}</td>
                  <td>{c.name}</td>
                  <td className="mono">{c.value}</td>
                  <td className="mono muted">{c.threshold}</td>
                  <td><StatusChip status={c.status} /></td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="muted">해당 상태의 항목이 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="muted" aria-live="polite">{rows.length}개 항목 표시</p>
      </section>
    </>
  );
}
