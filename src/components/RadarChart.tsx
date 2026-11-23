import { SCORE_KEYS, SCORE_LABELS } from "@/lib/scoring";
import type { ModelScores } from "@/lib/types";

export function RadarChart({
  scores,
  id,
  size = 216,
  color = "#d9ff43",
}: {
  scores: ModelScores;
  id: string;
  size?: number;
  color?: string;
}) {
  const center = size / 2;
  const radius = size * 0.325;
  const n = SCORE_KEYS.length;
  const angleFor = (index: number) => -Math.PI / 2 + (index * 2 * Math.PI) / n;

  const point = (index: number, value: number) => {
    const angle = angleFor(index);
    const r = radius * (Math.max(0, Math.min(100, value)) / 100);
    return [center + Math.cos(angle) * r, center + Math.sin(angle) * r] as const;
  };

  const gridPolygon = (scale: number) =>
    SCORE_KEYS.map((_, index) => point(index, scale * 100).join(",")).join(" ");

  const dataPolygon = SCORE_KEYS.map((key, index) => point(index, scores[key] || 0).join(",")).join(" ");

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-auto w-full" role="img" aria-label="模型能力雷达图">
      <defs>
        <linearGradient id={`radar-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {[25, 50, 75, 100].map((scale) => (
        <polygon
          key={scale}
          points={gridPolygon(scale / 100)}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
        />
      ))}

      {SCORE_KEYS.map((key, index) => {
        const [x, y] = point(index, 100);
        return <line key={key} x1={center} y1={center} x2={x} y2={y} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />;
      })}

      <polygon points={dataPolygon} fill={`url(#radar-${id})`} stroke={color} strokeWidth="1.4" strokeLinejoin="round" />

      {SCORE_KEYS.map((key, index) => {
        const [x, y] = point(index, scores[key] || 0);
        return <circle key={key} cx={x} cy={y} r="2.2" fill={color} />;
      })}

      {SCORE_KEYS.map((key, index) => {
        const angle = angleFor(index);
        const cos = Math.cos(angle);
        const anchor = Math.abs(cos) < 0.24 ? "middle" : cos > 0 ? "start" : "end";
        const lx = center + cos * (radius + 13);
        const ly = center + Math.sin(angle) * (radius + 13);
        return (
          <text
            key={key}
            x={lx}
            y={ly}
            textAnchor={anchor}
            dominantBaseline="middle"
            className="radar-label"
          >
            {SCORE_LABELS[key]}
          </text>
        );
      })}

      <text x={center} y={center + 30} textAnchor="middle" className="radar-label" opacity="0.55">
        /100
      </text>
    </svg>
  );
}
