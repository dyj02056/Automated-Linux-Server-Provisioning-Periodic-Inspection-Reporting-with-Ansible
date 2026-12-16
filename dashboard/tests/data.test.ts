import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getIncident, loadIncidents, loadInspections } from "@/lib/data";

const SLUGS = [
  "disk-full", "inode-exhaustion", "memory-leak", "service-down", "cpu-runaway",
  "firewall-block", "time-drift", "log-flood", "ssh-bruteforce", "backup-failure",
];
const ST = ["OK", "WARN", "CRIT"];

describe("incidents.json", () => {
  const inc = loadIncidents();
  it("has the 10 contract slugs in order with ids 01-10", () => {
    expect(inc.map((i) => i.slug)).toEqual(SLUGS);
    expect(inc.map((i) => i.id)).toEqual(SLUGS.map((_, n) => String(n + 1).padStart(2, "0")));
  });
  it("matches the catalog schema", () => {
    for (const i of inc) {
      for (const k of ["title", "target", "trigger", "zabbix_item", "detect", "analyze", "fix", "prevent", "inject", "recover", "runbook"] as const) {
        expect(typeof i[k], `${i.slug}.${k}`).toBe("string");
        expect(i[k].length, `${i.slug}.${k}`).toBeGreaterThan(0);
      }
      expect(["WARN", "CRIT"]).toContain(i.severity);
      expect(typeof i.mttd_min).toBe("number");
      expect(typeof i.mttr_min).toBe("number");
      expect(i.inject).toBe(`faults/${i.id}-${i.slug}/inject.sh`);
      expect(i.recover).toMatch(new RegExp(`^faults/${i.id}-${i.slug}/`));
      expect(i.runbook).toBe(`runbooks/RCA-${i.id}-${i.slug}.md`);
    }
  });
  it("is identical to faults/catalog.json when present", () => {
    const cat = path.join(process.cwd(), "..", "faults", "catalog.json");
    if (!fs.existsSync(cat)) return;
    expect(loadIncidents()).toEqual(JSON.parse(fs.readFileSync(cat, "utf8")));
  });
  it("finds by slug", () => {
    expect(getIncident("disk-full")?.id).toBe("01");
    expect(getIncident("nope")).toBeUndefined();
  });
});

describe("inspection JSON", () => {
  const runs = loadInspections();
  it("loads 3 runs", () => expect(runs).toHaveLength(3));
  it("matches the contract", () => {
    for (const r of runs) {
      expect(typeof r.run_id).toBe("string");
      expect(Number.isNaN(Date.parse(r.generated_at))).toBe(false);
      expect(r.servers.map((s) => s.role).sort()).toEqual(["app", "db", "web"]);
      for (const s of r.servers) {
        expect(typeof s.host).toBe("string");
        expect(ST).toContain(s.status);
        expect(s.checks.length).toBeGreaterThan(0);
        // 서버 상태는 항목 중 최악의 상태와 같다
        const worst = ["CRIT", "WARN", "OK"].find((x) => s.checks.some((c) => c.status === x));
        expect(s.status).toBe(worst);
        for (const c of s.checks) {
          expect(c.id).toMatch(/^(DSK|SVC|LOG)-\d{3}$/);
          expect(["disk", "service", "log"]).toContain(c.category);
          expect(ST).toContain(c.status);
          for (const k of ["name", "value", "threshold", "detail"] as const) expect(typeof c[k]).toBe("string");
        }
      }
    }
  });
});
