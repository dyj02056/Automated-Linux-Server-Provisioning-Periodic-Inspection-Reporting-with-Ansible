import { describe, expect, it } from "vitest";
import {
  checkStatusCounts, diskUsages, filterChecks, healthScore, incidentStats, latestAlerts,
  overallStatus, parseNumber, scoreOf, serverStatusCounts, trendSeries,
} from "@/lib/aggregate";
import { loadIncidents, loadInspections } from "@/lib/data";
import type { Check, Inspection } from "@/lib/types";

const chk = (id: string, status: Check["status"], value = "10%"): Check => ({
  id, category: "disk", name: `디스크 사용률 /${id}`, status, value, threshold: "", detail: "",
});
const run = (servers: Inspection["servers"]): Inspection => ({
  run_id: "r", generated_at: "2026-01-02T00:00:00+09:00", servers,
});

describe("aggregations (synthetic)", () => {
  const r = run([
    { host: "a", role: "web", status: "CRIT", checks: [chk("1", "CRIT"), chk("2", "OK")] },
    { host: "b", role: "db", status: "WARN", checks: [chk("3", "WARN"), chk("4", "OK")] },
    { host: "c", role: "app", status: "OK", checks: [chk("5", "OK"), chk("6", "OK")] },
  ]);
  it("counts server statuses", () => expect(serverStatusCounts(r)).toEqual({ OK: 1, WARN: 1, CRIT: 1 }));
  it("scores OK=1 WARN=.5 CRIT=0", () => {
    expect(healthScore(r)).toBe(Math.round((4.5 / 6) * 100));
    expect(scoreOf([])).toBe(0);
  });
  it("overall is the worst status", () => expect(overallStatus(r)).toBe("CRIT"));
  it("sorts alerts CRIT first", () => {
    const a = latestAlerts(r);
    expect(a.map((x) => x.check.status)).toEqual(["CRIT", "WARN"]);
    expect(a[0].host).toBe("a");
  });
  it("filters checks", () => {
    const cs = [chk("1", "OK"), chk("2", "WARN")];
    expect(filterChecks(cs, "ALL")).toHaveLength(2);
    expect(filterChecks(cs, "WARN").map((c) => c.id)).toEqual(["2"]);
    expect(checkStatusCounts(cs)).toEqual({ OK: 1, WARN: 1, CRIT: 0 });
  });
  it("parses numbers", () => {
    expect(parseNumber("41%")).toBe(41);
    expect(parseNumber("37건")).toBe(37);
    expect(parseNumber("active")).toBeNull();
  });
});

describe("aggregations (real data)", () => {
  const runs = loadInspections();
  it("orders runs by date and builds trend series", () => {
    expect(runs.map((x) => x.run_id)).toEqual(["insp-2026-12-02", "insp-2026-12-09", "insp-2026-12-16"]);
    const t = trendSeries(runs);
    expect(t.map((s) => s.key)).toEqual(["overall", "web01", "app01", "db01"]);
    for (const s of t) expect(s.points).toHaveLength(3);
    expect(t[0].points.map((p) => p.label)).toEqual(["12-02", "12-09", "12-16"]);
    expect(t[0].points[0].score).toBe(100);
    expect(t[0].points[2].score).toBeLessThan(t[0].points[0].score);
  });
  it("extracts disk usages of the latest run", () => {
    const web = runs[2].servers.find((s) => s.host === "web01")!;
    const d = diskUsages(web);
    expect(d).toHaveLength(3);
    expect(d.find((x) => x.mount === "/var/log")).toMatchObject({ percent: 91, status: "CRIT" });
  });
  it("computes incident stats", () => {
    const s = incidentStats(loadIncidents());
    expect(s.total).toBe(10);
    expect(s.crit + s.warn).toBe(10);
    expect(s.maxMttr).toBe(45);
  });
});
