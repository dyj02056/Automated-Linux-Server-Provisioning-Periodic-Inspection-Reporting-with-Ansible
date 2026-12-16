import type { TrendSeries } from "@/lib/aggregate";

const W = 640, H = 300, L = 44, R = 70, T = 20, B = 40;
const COLORS: Record<string, string> = {
  overall: "var(--accent)",
  web01: "#7aa2ff",
  app01: "#c58bff",
  db01: "#ff9ec4",
};
const MARKERS = ["circle", "square", "diamond", "triangle"] as const;

function Marker({ kind, x, y, color }: { kind: (typeof MARKERS)[number]; x: number; y: number; color: string }) {
  const s = 5;
  if (kind === "circle") return <circle cx={x} cy={y} r={s} fill={color} />;
  if (kind === "square") return <rect x={x - s} y={y - s} width={s * 2} height={s * 2} fill={color} />;
  if (kind === "diamond")
    return <polygon points={`${x},${y - s - 1} ${x + s + 1},${y} ${x},${y + s + 1} ${x - s - 1},${y}`} fill={color} />;
  return <polygon points={`${x},${y - s - 1} ${x + s + 1},${y + s} ${x - s - 1},${y + s}`} fill={color} />;
}

export function Trend({ series }: { series: TrendSeries[] }) {
  const n = series[0]?.points.length ?? 0;
  const x = (i: number) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const all = series.flatMap((s) => s.points.map((p) => p.score));
  const lo = Math.max(0, Math.floor((Math.min(...all, 100) - 5) / 10) * 10);
  const ticks: number[] = [];
  for (let g = lo; g <= 100; g += 10) ticks.push(g);
  const y = (v: number) => T + ((100 - v) * (H - T - B)) / (100 - lo);
  // 끝점 라벨이 겹치지 않도록 최소 간격 14px 확보
  const ends = series
    .map((s) => ({ key: s.key, y: y(s.points[s.points.length - 1]?.score ?? 0) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 14);
  const labelY = Object.fromEntries(ends.map((e) => [e.key, e.y]));
  const labels = series[0]?.points.map((p) => p.label) ?? [];
  return (
    <div className="trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="trend-t trend-d">
        <title id="trend-t">점검 점수 추이</title>
        <desc id="trend-d">
          {series.map((s) => `${s.key}: ${s.points.map((p) => `${p.label} ${p.score}점`).join(", ")}`).join(" / ")}
        </desc>
        {ticks.map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="var(--line)" strokeDasharray={g === lo ? undefined : "3 4"} />
            <text x={L - 8} y={y(g) + 4} textAnchor="end" className="axis">{g}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <text key={l} x={x(i)} y={H - 14} textAnchor="middle" className="axis">{l}</text>
        ))}
        {series.map((s, si) => {
          const color = COLORS[s.key] ?? "var(--muted)";
          const last = s.points[s.points.length - 1];
          const d = s.points.map((p, i) => `${i ? "L" : "M"} ${x(i)} ${y(p.score)}`).join(" ");
          return (
            <g key={s.key}>
              <path d={d} fill="none" stroke={color} strokeWidth={s.key === "overall" ? 3 : 2} strokeDasharray={s.key === "overall" ? undefined : "6 3"} />
              {s.points.map((p, i) => (
                <Marker key={p.runId} kind={MARKERS[si % 4]} x={x(i)} y={y(p.score)} color={color} />
              ))}
              {last && (
                <text x={x(s.points.length - 1) + 12} y={labelY[s.key] + 4} className="axis" fill={color}>
                  {s.key === "overall" ? "전체" : s.key} {last.score}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>점검 점수 추이 데이터</caption>
        <thead>
          <tr><th>계열</th>{labels.map((l) => <th key={l}>{l}</th>)}</tr>
        </thead>
        <tbody>
          {series.map((s) => (
            <tr key={s.key}><th>{s.key}</th>{s.points.map((p) => <td key={p.runId}>{p.score}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
