import type { Status } from "./types";

export const STATUS_COLOR: Record<Status, string> = {
  OK: "var(--ok)",
  WARN: "var(--warn)",
  CRIT: "var(--crit)",
};

export const REPO_URL =
  "https://github.com/dyj02056/Automated-Linux-Server-Provisioning-Periodic-Inspection-Reporting-with-Ansible";
export const repoFile = (p: string) => `${REPO_URL}/blob/main/${p}`;

/** 긴 Zabbix 아이템 키가 단어 중간에서 끊기지 않고 구두점에서 줄바꿈되도록 제로폭 공백을 넣는다. */
export const breakable = (s: string) => s.replace(/([,/[\].])/g, "$1\u200b");
