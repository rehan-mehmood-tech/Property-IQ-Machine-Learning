import { useLayoutEffect, useRef, useState } from "react";
import { compact, extent, number, scale } from "../analytics";
import type { HousingRow } from "../types";

function useChartWidth() {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(720);
  useLayoutEffect(() => {
    const chart = ref.current;
    if (!chart) return;
    const measure = () => {
      const next = Math.round(chart.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(chart);
    return () => observer.disconnect();
  }, []);
  return { ref, width, right: width - 12, plotWidth: width - 60 };
}

export function Histogram({ rows, marker }: { rows: HousingRow[]; marker?: number }) {
  const { ref, width, right, plotWidth } = useChartWidth();
  const prices = rows.map((row) => row.price);
  const range = extent(marker === undefined ? prices : [...prices, marker]);
  const size = (range[1] - range[0]) / 16;
  const bins = Array<number>(16).fill(0);
  for (const price of prices) {
    bins[Math.min(15, Math.floor((price - range[0]) / size))] += 1;
  }
  const max = Math.max(...bins, 1);
  const markerX = marker === undefined ? null : scale(marker, range, 48, right);
  return (
    <div className="chart-wrap">
      <svg ref={ref} className="chart" viewBox={`0 0 ${width} 250`} preserveAspectRatio="none" role="img"
        aria-label={`Price distribution for ${rows.length} housing records`}>
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <g key={fraction}>
            <line x1="48" y1={219 - fraction * 185} x2={right} y2={219 - fraction * 185} className="gridline" />
            <text x="42" y={223 - fraction * 185} textAnchor="end">{Math.round(fraction * max)}</text>
          </g>
        ))}
        {bins.map((count, index) => (
          <rect key={index} x={48 + (index + .12) * plotWidth / bins.length} y={219 - count / max * 185}
            width={plotWidth / bins.length * .73} height={count / max * 185} rx="2" className="bar">
            <title>{number(range[0] + index * size)} to {number(range[0] + (index + 1) * size)} units · {count} properties</title>
          </rect>
        ))}
        {markerX !== null && <g><line x1={markerX} y1="18" x2={markerX} y2="219" className="marker-line" />
          <circle cx={markerX} cy="22" r="5" className="marker-dot"><title>{number(marker!)} dataset units</title></circle></g>}
        <line x1="48" y1="219" x2={right} y2="219" className="axis" />
        {[0, 1 / 3, 2 / 3, 1].map((fraction) => (
          <text key={fraction} x={48 + fraction * plotWidth} y="240" textAnchor={fraction === 1 ? "end" : "start"}>
            {compact(range[0] + fraction * (range[1] - range[0]))}
          </text>
        ))}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-swatch blue" /> Historical records</span>
        {markerX !== null && <span><i className="legend-line amber" /> Your estimate</span>}
        <em>Price in dataset units</em>
      </div>
    </div>
  );
}

type Point = { x: number; y: number };

export function ScatterPlot({ points, title, xLabel, yLabel, reference, residual = false }: {
  points: Point[];
  title: string;
  xLabel: string;
  yLabel: string;
  reference?: { points: [Point, Point]; label: string };
  residual?: boolean;
}) {
  const { ref, width, right, plotWidth } = useChartWidth();
  const rangeX = extent([...points, ...(reference?.points ?? [])].map((point) => point.x));
  const rangeY = extent([...points, ...(reference?.points ?? [])].map((point) => point.y));
  const x = (value: number) => scale(value, rangeX, 48, right);
  const y = (value: number) => scale(value, rangeY, 219, 25);
  return (
    <div className="chart-wrap">
      <svg ref={ref} className="chart" viewBox={`0 0 ${width} 250`} preserveAspectRatio="none" role="img" aria-label={title}>
        {[0, 1 / 3, 2 / 3, 1].map((fraction) => (
          <g key={fraction}>
            <line x1="48" y1={219 - fraction * 194} x2={right} y2={219 - fraction * 194} className="gridline" />
            <text x="42" y={223 - fraction * 194} textAnchor="end">
              {compact(rangeY[0] + fraction * (rangeY[1] - rangeY[0]))}
            </text>
            <text x={48 + fraction * plotWidth} y="240" textAnchor={fraction === 1 ? "end" : "start"}>
              {compact(rangeX[0] + fraction * (rangeX[1] - rangeX[0]))}
            </text>
          </g>
        ))}
        <line x1="48" y1="219" x2={right} y2="219" className="axis" />
        {reference && <line x1={x(reference.points[0].x)} y1={y(reference.points[0].y)}
          x2={x(reference.points[1].x)} y2={y(reference.points[1].y)} className={residual ? "zero-line" : "trend"} />}
        {points.map((point, index) => (
          <circle key={index} cx={x(point.x)} cy={y(point.y)} r={points.length > 200 ? 2.5 : 3.5} className="point">
            <title>{xLabel}: {number(point.x)} · {yLabel}: {number(point.y)}</title>
          </circle>
        ))}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-dot blue" /> {points.length} records</span>
        {reference && <span><i className={`legend-line ${residual ? "amber" : "teal"}`} /> {reference.label}</span>}
        <em>{xLabel} / {yLabel}</em>
      </div>
    </div>
  );
}
