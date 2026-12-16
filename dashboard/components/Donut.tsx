import type { Status } from "@/lib/types";
import { STATUS_COLOR } from "@/lib/ui";

interface Props {
  value: number; // 0-100
  status: Status;
  label: string;
  caption?: string;
  size?: number;
}

export function Donut({ value, status, label, caption, size = 180 }: Props) {
  const r = 70;
  const v = Math.max(0, Math.min(100, value));
  return (
    <svg
      viewBox="0 0 180 180"
      width={size}
      height={size}
      role="img"
      aria-label={`${label}: ${v}점`}
      className="donut"
    >
      <circle cx="90" cy="90" r={r} fill="none" stroke="var(--line)" strokeWidth="14" />
      <circle
        cx="90"
        cy="90"
        r={r}
        fill="none"
        stroke={STATUS_COLOR[status]}
        strokeWidth="14"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={`${v} 100`}
        transform="rotate(-90 90 90)"
      />
      <text x="90" y="92" textAnchor="middle" className="donut-num">{v}</text>
      <text x="90" y="116" textAnchor="middle" className="donut-cap">{caption ?? "/ 100"}</text>
    </svg>
  );
}
