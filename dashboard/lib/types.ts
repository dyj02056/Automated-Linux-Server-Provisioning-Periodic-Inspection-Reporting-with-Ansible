export type Status = "OK" | "WARN" | "CRIT";
export type Role = "web" | "app" | "db";
export type Category = "disk" | "service" | "log";

export interface Check {
  id: string;
  category: Category;
  name: string;
  status: Status;
  value: string;
  threshold: string;
  detail: string;
}

export interface ServerResult {
  host: string;
  role: Role;
  status: Status;
  checks: Check[];
}

export interface Inspection {
  run_id: string;
  generated_at: string;
  servers: ServerResult[];
}

export interface Incident {
  id: string;
  slug: string;
  title: string;
  severity: "WARN" | "CRIT";
  target: string;
  trigger: string;
  zabbix_item: string;
  detect: string;
  analyze: string;
  fix: string;
  prevent: string;
  mttd_min: number;
  mttr_min: number;
  inject: string;
  recover: string;
  runbook: string;
}
