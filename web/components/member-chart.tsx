"use client";

// Legacy members since Legacy Sunday, as a running count. A count, never dollars.
// Step line: the count only changes on the day someone tells the parish.
import { useRef, useState } from "react";
import { shortDate } from "@/lib/format";

type Point = { date: string; members: number };

const W = 1000;
const H = 240;
const M = { top: 16, right: 96, bottom: 28, left: 44 };
const SERIES = "#5b1a24"; // burgundy
const GRID = "#e8dfd0";
const AXIS = "#7d6c61";
const INK = "#2b1d1a";

const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function niceMax(v: number): number {
  const step = v <= 8 ? 2 : v <= 20 ? 5 : v <= 40 ? 10 : 25;
  return Math.max(step * 4, Math.ceil(v / step) * step);
}

export function MemberChart({ points, start, today }: { points: Point[]; start: string; today: string }) {
  const [hover, setHover] = useState<{ x: number; p: Point | null; date: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  if (points.length === 0) return <p className="text-sm text-muted">No one has told the parish about a gift yet.</p>;

  const x0 = toMs(start);
  const x1 = Math.max(toMs(today), toMs(points[points.length - 1].date));
  const last = points[points.length - 1];
  const yMax = niceMax(last.members);
  const X = (ms: number) => M.left + ((ms - x0) / (x1 - x0)) * (W - M.left - M.right);
  const Y = (v: number) => H - M.bottom - (v / yMax) * (H - M.top - M.bottom);

  let d = `M${X(x0)},${Y(0)}`;
  for (const p of points) d += `H${X(toMs(p.date))}V${Y(p.members)}`;
  d += `H${X(x1)}`;
  const area = `${d}V${Y(0)}H${X(x0)}Z`;

  const yTicks = Array.from({ length: 5 }, (_, i) => (yMax / 4) * i);
  const monthTicks: string[] = [];
  const s = new Date(x0);
  for (let m = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 1)); m.getTime() <= x1; m.setUTCMonth(m.getUTCMonth() + 1)) {
    monthTicks.push(m.toISOString().slice(0, 10));
  }

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const ms = x0 + ((Math.min(Math.max(sx, M.left), W - M.right) - M.left) / (W - M.left - M.right)) * (x1 - x0);
    const at = [...points].reverse().find((p) => toMs(p.date) <= ms) ?? null;
    setHover({ x: X(ms), p: at, date: new Date(ms).toISOString().slice(0, 10) });
  }

  return (
    <div className="relative">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-none font-body" role="img"
           aria-label={`Legacy members grew to ${last.members} since Legacy Sunday`}
           onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={W - M.right} y1={Y(v)} y2={Y(v)} stroke={GRID} />
            <text x={M.left - 8} y={Y(v) + 4} textAnchor="end" fontSize="11" fill={AXIS}>{v}</text>
          </g>
        ))}
        {monthTicks.map((m) => (
          <text key={m} x={X(toMs(m))} y={H - 8} textAnchor="middle" fontSize="11" fill={AXIS}>{shortDate(m).split(" ")[0]}</text>
        ))}
        <path d={area} fill={SERIES} fillOpacity="0.08" />
        <path d={d} fill="none" stroke={SERIES} strokeWidth="2" strokeLinejoin="round" />
        {points.map((p) => (
          <circle key={p.date} cx={X(toMs(p.date))} cy={Y(p.members)} r="3.5" fill={SERIES} stroke="#fffdf8" strokeWidth="1.5" />
        ))}
        <text x={X(x1) + 8} y={Y(last.members) + 5} fontSize="15" fontWeight="600" fill={INK}>{last.members}</text>
        <text x={X(x1) + 8} y={Y(last.members) + 20} fontSize="11" fill={AXIS}>legacy members</text>
        <text x={X(x0) + 4} y={Y(0) - 6} fontSize="11" fill={AXIS}>Legacy Sunday</text>
        {hover && <line x1={hover.x} x2={hover.x} y1={M.top} y2={H - M.bottom} stroke={AXIS} strokeDasharray="3 3" />}
      </svg>

      {hover && (
        <div className="pointer-events-none absolute top-2 rounded border border-taupe bg-paper px-2 py-1 text-xs shadow-sm"
             style={{ left: `${(hover.x / W) * 100}%`, transform: hover.x > W * 0.6 ? "translateX(-105%)" : "translateX(8px)" }}>
          <div className="font-medium text-ink">{shortDate(hover.date)}</div>
          <div>{hover.p?.members ?? 0} legacy members</div>
        </div>
      )}

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Show as table</summary>
        <table className="ledger mt-2 w-full">
          <thead><tr><th>Date</th><th>Legacy members</th></tr></thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.date}><td>{shortDate(p.date)}</td><td>{p.members}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
