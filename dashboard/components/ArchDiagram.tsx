import type { ServerResult, Status } from "@/lib/types";
import { scoreOf, STATUS_LABEL } from "@/lib/aggregate";
import { STATUS_COLOR } from "@/lib/ui";

const POS: Record<string, { x: number; y: number }> = {
  web: { x: 250, y: 150 },
  app: { x: 470, y: 150 },
  db: { x: 690, y: 150 },
};
const DESC: Record<string, string> = { web: "Nginx / Web", app: "App", db: "MariaDB / DB" };
const GLYPH: Record<Status, string> = { OK: "●", WARN: "▲", CRIT: "◆" };

/** 3대 서버 구성도. 노드 색은 최신 점검 상태를 반영한다. */
export function ArchDiagram({ servers }: { servers: ServerResult[] }) {
  const by = Object.fromEntries(servers.map((s) => [s.role, s]));
  return (
    <svg viewBox="0 0 900 340" role="img" aria-labelledby="arch-t arch-d" className="arch">
      <title id="arch-t">3대 서버 아키텍처</title>
      <desc id="arch-d">
        {servers.map((s) => `${s.host} ${STATUS_LABEL[s.status]}`).join(", ")}. Ansible이 3대를 구성하고 Zabbix가 감시한다.
      </desc>
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="var(--muted)" />
        </marker>
      </defs>

      {/* 외부 */}
      <g>
        <rect x="20" y="124" width="100" height="52" rx="8" className="arch-ext" />
        <text x="70" y="154" textAnchor="middle" className="arch-lbl">Client</text>
      </g>
      <line x1="120" y1="150" x2={POS.web.x - 8} y2="150" stroke="var(--muted)" strokeWidth="1.5" markerEnd="url(#arr)" />
      <line x1={POS.web.x + 112} y1="150" x2={POS.app.x - 8} y2="150" stroke="var(--muted)" strokeWidth="1.5" markerEnd="url(#arr)" />
      <line x1={POS.app.x + 112} y1="150" x2={POS.db.x - 8} y2="150" stroke="var(--muted)" strokeWidth="1.5" markerEnd="url(#arr)" />
      <text x="150" y="140" className="arch-sub">HTTP</text>
      <text x="372" y="140" className="arch-sub">proxy</text>
      <text x="592" y="140" className="arch-sub">SQL</text>

      {/* 제어/감시 */}
      <g>
        <rect x="190" y="14" width="200" height="48" rx="8" className="arch-ext" />
        <text x="290" y="35" textAnchor="middle" className="arch-lbl">Ansible 컨트롤러</text>
        <text x="290" y="52" textAnchor="middle" className="arch-sub">roles 8종 · 멱등 구축</text>
        <rect x="560" y="14" width="200" height="48" rx="8" className="arch-ext" />
        <text x="660" y="35" textAnchor="middle" className="arch-lbl">Zabbix 7.0</text>
        <text x="660" y="52" textAnchor="middle" className="arch-sub">agent · 트리거 10종</text>
      </g>
      {(["web", "app", "db"] as const).map((r) => (
        <g key={r}>
          <line x1="290" y1="62" x2={POS[r].x + 56} y2={POS[r].y - 6} stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.7" />
          <line x1="660" y1="62" x2={POS[r].x + 56} y2={POS[r].y - 6} stroke="var(--warn)" strokeWidth="1.2" strokeDasharray="2 4" opacity="0.7" />
        </g>
      ))}

      {/* 서버 노드 */}
      {(["web", "app", "db"] as const).map((r) => {
        const s = by[r];
        if (!s) return null;
        const { x, y } = POS[r];
        const color = STATUS_COLOR[s.status];
        return (
          <a key={r} href="/inspections" aria-label={`${s.host} ${STATUS_LABEL[s.status]}, 점수 ${scoreOf(s.checks)}`}>
            <g className="arch-node">
              <rect x={x} y={y - 6} width="112" height="116" rx="10" fill="var(--panel-2)" stroke={color} strokeWidth="2" />
              <rect x={x} y={y - 6} width="112" height="6" rx="3" fill={color} />
              <text x={x + 56} y={y + 30} textAnchor="middle" className="arch-host">{s.host}</text>
              <text x={x + 56} y={y + 48} textAnchor="middle" className="arch-sub">{DESC[r]}</text>
              <text x={x + 56} y={y + 76} textAnchor="middle" className="arch-st" fill={color}>
                {GLYPH[s.status]} {STATUS_LABEL[s.status]}
              </text>
              <text x={x + 56} y={y + 96} textAnchor="middle" className="arch-sub">점수 {scoreOf(s.checks)}</text>
            </g>
          </a>
        );
      })}

      <text x="20" y="320" className="arch-sub">Docker Compose · Rocky 9 systemd 컨테이너 3대 (web01 / app01 / db01)</text>
    </svg>
  );
}
