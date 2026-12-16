import type { Status } from "./types";

export const STATUS_COLOR: Record<Status, string> = {
  OK: "var(--ok)",
  WARN: "var(--warn)",
  CRIT: "var(--crit)",
};

export const REPO_URL =
  "https://github.com/dyj02056/Automated-Linux-Server-Provisioning-Periodic-Inspection-Reporting-with-Ansible";
export const repoFile = (p: string) => `${REPO_URL}/blob/main/${p}`;
