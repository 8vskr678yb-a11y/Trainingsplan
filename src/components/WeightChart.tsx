import { useEffect, useRef, useState } from 'react';
import { fmtDate, fmtKg } from '../lib/progress';

export interface Point {
  date: string;
  value: number;
  detail: string; // z.B. "79×10 · 79×10 · 79×9"
}

interface Props {
  points: Point[]; // aufsteigend nach Datum
  unit: string; // "kg" oder "Wdh."
}

const H = 200;
const PAD = { top: 16, right: 16, bottom: 28, left: 36 };

/** Einfache Linie über die Zeit: 2px Linie, Punkte mit Ring, Tippen zeigt Details. */
export function WeightChart({ points, unit }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(340);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const t = points.map((p) => new Date(p.date).getTime());
  const v = points.map((p) => p.value);
  const t0 = Math.min(...t);
  const t1 = Math.max(...t);
  const ticks = niceTicks(Math.min(...v), Math.max(...v));
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];

  const iw = w - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (ms: number) => PAD.left + (t1 === t0 ? iw / 2 : ((ms - t0) / (t1 - t0)) * iw);
  const y = (val: number) => PAD.top + ih - ((val - y0) / (y1 - y0)) * ih;

  const xy = points.map((p, i) => [x(t[i]), y(p.value)] as const);
  const line = xy.map(([a, b], i) => `${i ? 'L' : 'M'}${a},${b}`).join('');
  const area = xy.length > 1 ? `${line}L${xy[xy.length - 1][0]},${PAD.top + ih}L${xy[0][0]},${PAD.top + ih}Z` : '';

  const pick = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect();
    const px = clientX - r.left;
    let best = 0;
    xy.forEach(([a], i) => Math.abs(a - px) < Math.abs(xy[best][0] - px) && (best = i));
    setHover(best);
  };

  const hp = hover != null ? points[hover] : null;
  const hx = hover != null ? xy[hover][0] : 0;

  return (
    <div
      ref={wrap}
      className="relative touch-pan-y select-none"
      onPointerDown={(e) => pick(e.clientX)}
      onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && pick(e.clientX)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
    >
      <svg width={w} height={H} role="img" aria-label={`Verlauf in ${unit}, ${points.length} Einheiten`}>
        {/* Raster */}
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(tk)} y2={y(tk)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(tk)} dy="0.35em" textAnchor="end" fill="var(--mut)" fontSize={12} fontWeight={600}>
              {fmtKg(tk)}
            </text>
          </g>
        ))}
        {/* x-Achse: erstes und letztes Datum */}
        <text x={xy[0][0]} y={H - 8} textAnchor={points.length > 1 ? 'start' : 'middle'} fill="var(--mut)" fontSize={12} fontWeight={600}>
          {fmtDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text x={xy[xy.length - 1][0]} y={H - 8} textAnchor="end" fill="var(--mut)" fontSize={12} fontWeight={600}>
            {fmtDate(points[points.length - 1].date)}
          </text>
        )}

        {area && <path d={area} fill="var(--acc)" opacity={0.1} />}
        {xy.length > 1 && (
          <path d={line} fill="none" stroke="var(--acc)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        )}

        {hover != null && (
          <line x1={hx} x2={hx} y1={PAD.top} y2={PAD.top + ih} stroke="var(--mut)" strokeWidth={1} />
        )}

        {xy.map(([a, b], i) => (
          <circle
            key={i}
            cx={a}
            cy={b}
            r={i === hover ? 6 : 4}
            fill="var(--acc)"
            stroke="var(--bg)"
            strokeWidth={2}
          />
        ))}
      </svg>

      {hp && (
        <div
          className="pointer-events-none absolute top-0 rounded-xl border border-line bg-surface-2 px-3 py-2 shadow-lg"
          style={{
            left: Math.min(Math.max(hx - 80, 0), w - 160),
            width: 160,
          }}
        >
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-mut">{fmtDate(hp.date)}</div>
          <div className="num text-[26px] text-ink">
            {fmtKg(hp.value)} <span className="text-[15px] text-mut">{unit}</span>
          </div>
          <div className="truncate text-[12px] font-semibold text-mut">{hp.detail}</div>
        </div>
      )}
    </div>
  );
}

/** 3–5 runde Rasterwerte, die min/max einschliessen. */
function niceTicks(min: number, max: number) {
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.1);
    min -= pad;
    max += pad;
  }
  const span = max - min;
  const raw = span / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= 4) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}
