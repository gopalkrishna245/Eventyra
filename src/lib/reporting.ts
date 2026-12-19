import { dateBoundary, localInput } from "./catalog";

const dayMs = 86_400_000;

export function reportRange(from: unknown, through: unknown, now = new Date()) {
  const today = localInput(now).slice(0, 10);
  const todayStart = dateBoundary(today)!;
  const start = typeof from === "string" ? dateBoundary(from) : undefined;
  const end = typeof through === "string" ? dateBoundary(through) : undefined;
  if (start && end && end >= start && end.getTime() - start.getTime() < 366 * dayMs) {
    return { from: localInput(start).slice(0, 10), through: localInput(end).slice(0, 10), start, end: new Date(end.getTime() + dayMs) };
  }
  const fallback = new Date(todayStart.getTime() - 29 * dayMs);
  return { from: localInput(fallback).slice(0, 10), through: today, start: fallback, end: new Date(todayStart.getTime() + dayMs) };
}

export function csvCell(value: string | number | boolean | null) {
  const text = String(value ?? "");
  // Neutralize spreadsheet formulas, including cells starting with whitespace or control characters.
  const guarded = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + guarded.replaceAll('"', '""') + '"';
}
export function csv(rows: (string | number | boolean | null)[][]) {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
