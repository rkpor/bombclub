import { CELL } from "./config";

/**
 * Visits every ownership cell whose centre lies inside a circle. The server scores with it and
 * the browser mirrors it, so both agree on who owns what.
 */
export function eachCell(
  cols: number,
  rows: number,
  x: number,
  y: number,
  r: number,
  visit: (index: number) => void,
): void {
  const c0 = Math.max(0, Math.floor((x - r) / CELL));
  const c1 = Math.min(cols - 1, Math.floor((x + r) / CELL));
  const r0 = Math.max(0, Math.floor((y - r) / CELL));
  const r1 = Math.min(rows - 1, Math.floor((y + r) / CELL));
  for (let j = r0; j <= r1; j++) {
    const dy = (j + 0.5) * CELL - y;
    for (let i = c0; i <= c1; i++) {
      const dx = (i + 0.5) * CELL - x;
      if (dx * dx + dy * dy <= r * r) visit(j * cols + i);
    }
  }
}
