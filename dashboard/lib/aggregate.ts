import type { Check, Incident, Inspection, ServerResult, Status } from "./types";

export const STATUS_ORDER: Status[] = ["CRIT", "WARN", "OK"];
export const STATUS_LABEL: Record<Status, string> = { OK: "정상", WARN: "경고", CRIT: "위험" };

export type StatusCounts = Record<Status, number>;

const empty = (): StatusCounts => ({ OK: 0, WARN: 0, CRIT: 0 });

/** 서버 단위 상태 개수 */
export function serverStatusCounts(run: Inspection): StatusCounts {
  const c = empty();
  for (const s of run.servers) c[s.status]++;
  return c;
}

/** 점검 항목 단위 상태 개수 */
export function checkStatusCounts(checks: Check[]): StatusCounts {
  const c = empty();
  for (const k of checks) c[k.status]++;
  return c;
}

/** 하드닝/헬스 점수: OK=1, WARN=0.5, CRIT=0 의 평균(0-100, 반올림). 항목이 없으면 0. */
export function scoreOf(checks: Check[]): number {
  if (checks.length === 0) return 0;
  const c = checkStatusCounts(checks);
  return Math.round(((c.OK + c.WARN * 0.5) / checks.length) * 100);
}

export function healthScore(run: Inspection): number {
  return scoreOf(run.servers.flatMap((s) => s.checks));
}

export function worstStatus(statuses: Status[]): Status {
  return STATUS_ORDER.find((s) => statuses.includes(s)) ?? "OK";
}

export function overallStatus(run: Inspection): Status {
  return worstStatus(run.servers.map((s) => s.status));
}

export interface TrendPoint {
  runId: string;
  label: string; // MM-DD
  score: number;
}
export interface TrendSeries {
  key: string; // "overall" 또는 host
  points: TrendPoint[];
}

const labelOf = (iso: string) => iso.slice(5, 10);

/** 전체 + 서버별 점수 추이(입력 순서 유지) */
export function trendSeries(runs: Inspection[]): TrendSeries[] {
  const hosts: string[] = [];
  for (const r of runs) for (const s of r.servers) if (!hosts.includes(s.host)) hosts.push(s.host);
  const point = (r: Inspection, score: number): TrendPoint => ({
    runId: r.run_id,
    label: labelOf(r.generated_at),
    score,
  });
  const overall: TrendSeries = { key: "overall", points: runs.map((r) => point(r, healthScore(r))) };
  const perHost = hosts.map<TrendSeries>((h) => ({
    key: h,
    points: runs.flatMap((r) => {
      const s = r.servers.find((x) => x.host === h);
      return s ? [point(r, scoreOf(s.checks))] : [];
    }),
  }));
  return [overall, ...perHost];
}

/** "41%" -> 41, "37건" -> 37, 숫자가 없으면 null */
export function parseNumber(value: string): number | null {
  const m = /-?\d+(\.\d+)?/.exec(value);
  return m ? Number(m[0]) : null;
}

export interface DiskUsage {
  id: string;
  mount: string;
  percent: number;
  status: Status;
}

export function diskUsages(server: ServerResult): DiskUsage[] {
  return server.checks
    .filter((c) => c.category === "disk")
    .flatMap((c) => {
      const percent = parseNumber(c.value);
      if (percent === null) return [];
      return [{ id: c.id, mount: c.name.replace(/^디스크 사용률\s*/, ""), percent, status: c.status }];
    });
}

export interface Alert {
  host: string;
  check: Check;
}

/** 위험 -> 경고 순으로 정렬된 비정상 항목 */
export function latestAlerts(run: Inspection): Alert[] {
  return run.servers
    .flatMap((s) => s.checks.filter((c) => c.status !== "OK").map((check) => ({ host: s.host, check })))
    .sort((a, b) => STATUS_ORDER.indexOf(a.check.status) - STATUS_ORDER.indexOf(b.check.status));
}

export function filterChecks(checks: Check[], status: Status | "ALL"): Check[] {
  return status === "ALL" ? checks : checks.filter((c) => c.status === status);
}

export interface IncidentStats {
  total: number;
  crit: number;
  warn: number;
  avgMttd: number;
  avgMttr: number;
  maxMttd: number;
  maxMttr: number;
}

export function incidentStats(list: Incident[]): IncidentStats {
  const n = list.length || 1;
  const sum = (f: (i: Incident) => number) => list.reduce((a, i) => a + f(i), 0);
  return {
    total: list.length,
    crit: list.filter((i) => i.severity === "CRIT").length,
    warn: list.filter((i) => i.severity === "WARN").length,
    avgMttd: Math.round((sum((i) => i.mttd_min) / n) * 10) / 10,
    avgMttr: Math.round((sum((i) => i.mttr_min) / n) * 10) / 10,
    maxMttd: Math.max(0, ...list.map((i) => i.mttd_min)),
    maxMttr: Math.max(0, ...list.map((i) => i.mttr_min)),
  };
}

export function formatDate(iso: string): string {
  return iso.slice(0, 10);
}
