import fs from "node:fs";
import path from "node:path";
import type { Incident, Inspection } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");

export function loadIncidents(dir: string = DATA_DIR): Incident[] {
  const raw = fs.readFileSync(path.join(dir, "incidents.json"), "utf8");
  return JSON.parse(raw) as Incident[];
}

/** 점검 이력을 오래된 순(generated_at 오름차순)으로 반환한다. */
export function loadInspections(dir: string = DATA_DIR): Inspection[] {
  const base = path.join(dir, "inspections");
  return fs
    .readdirSync(base)
    .filter((f) => /^inspection-.*\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(base, f), "utf8")) as Inspection)
    .sort((a, b) => a.generated_at.localeCompare(b.generated_at));
}

export function getIncident(slug: string, dir?: string): Incident | undefined {
  return loadIncidents(dir).find((i) => i.slug === slug);
}
