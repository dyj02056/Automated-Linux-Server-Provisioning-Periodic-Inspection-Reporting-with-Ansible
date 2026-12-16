import type { Status } from "@/lib/types";
import { STATUS_COLOR } from "@/lib/ui";

interface Props {
  percent: number;
  status: Status;
  mount: string;
  warn?: number;
  crit?: number;
}

/** 반원 게이지. 80/90% 임계 눈금을 표시한다. */
export function Gauge({ percent, status, mount, warn = 80, crit = 90 }: Props) {
  const p = Math.max(0, Math.min(100, percent));
  // 반원: 중심 (60,60) 반지름 48, 각도 180°(0%) -> 0°(100%)
  const tick = (pct: number) => {
    const a = Math.PI * (1 - pct / 100);
    const x1 = 60 + 41 * Math.cos(a), y1 = 60 - 41 * Math.sin(a);
    const x2 = 60 + 55 * Math.cos(a), y2 = 60 - 55 * Math.sin(a);
    return { x1, y1, x2, y2 };
  };
  const tw = tick(warn), tc = tick(crit);
  return (
    <figure className="gauge">
      <svg viewBox="0 0 120 76" role="img" aria-label={`${mount} 사용률 ${p}%`}>
        <path d="M 12 60 A 48 48 0 0 1 108 60" fill="none" stroke="var(--line)" strokeWidth="10" pathLength={100} />
        <path
          d="M 12 60 A 48 48 0 0 1 108 60"
          fill="none"
          stroke={STATUS_COLOR[status]}
          strokeWidth="10"
          pathLength={100}
          strokeDasharray={`${p} 100`}
        />
        <line {...tw} stroke="var(--warn)" strokeWidth="1.5" />
        <line {...tc} stroke="var(--crit)" strokeWidth="1.5" />
        <text x="60" y="58" textAnchor="middle" className="gauge-num">{p}%</text>
      </svg>
      <figcaption className="mono">{mount}</figcaption>
    </figure>
  );
}
