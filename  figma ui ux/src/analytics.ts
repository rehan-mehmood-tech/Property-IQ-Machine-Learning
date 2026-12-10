import type { HousingRow } from "./types";

export const number = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const compact = (value: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(value);

export function averagePrices(rows: HousingRow[], group: keyof HousingRow) {
  const groups = new Map<string | number, { total: number; count: number }>();
  for (const row of rows) {
    const key = row[group];
    const entry = groups.get(key) ?? { total: 0, count: 0 };
    entry.total += row.price;
    entry.count += 1;
    groups.set(key, entry);
  }
  return [...groups].map(([key, { total, count }]) => ({ key, value: total / count }));
}

export function extent(values: number[]): [number, number] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? [low - 1, high + 1] : [low, high];
}

export function scale(value: number, [low, high]: [number, number], start: number, end: number) {
  return start + ((value - low) / (high - low)) * (end - start);
}

export function linearTrend(points: { x: number; y: number }[]) {
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const variance = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
  const covariance = points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0);
  return (x: number) => meanY + (variance ? covariance / variance : 0) * (x - meanX);
}
