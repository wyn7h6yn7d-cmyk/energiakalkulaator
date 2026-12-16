import type { MarketPricePoint } from "../elering";
import { tallinnNaiveMsToUtcMs, utcMsToTallinnParts } from "../time/tallinn";
import type { PriceCsvRow } from "./parse-price-csv";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Maps Elering NPS points to industrial price rows.
 * Elering `ts` is a real UTC instant; rows are keyed by Tallinn wall-clock time
 * (same convention as consumption CSV), so EET/EEST offset is applied here.
 * Buy = spot €/MWh (may be negative); export uses the provided flat export price
 * (feed-in is not in NPS).
 */
export function eleringPointsToPriceRows(
  points: MarketPricePoint[],
  exportPriceEurPerMwh: number,
): PriceCsvRow[] {
  const exportPrice = Number.isFinite(exportPriceEurPerMwh) ? exportPriceEurPerMwh : 0;
  return points.map((point) => {
    const { year, month, day, hour, minute } = utcMsToTallinnParts(point.ts * 1000);
    const buyPriceEurPerMwh = point.price_eur_per_kwh * 1000;
    return {
      timestampRaw: `${year}-${pad2(month)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}`,
      year,
      month,
      day,
      hour,
      minute,
      timestampMs: Date.UTC(year, month - 1, day, hour, minute, 0),
      buyPriceEurPerMwh,
      exportPriceEurPerMwh: exportPrice,
    };
  });
}

/**
 * Eleringi päringu UTC vahemik naiivse kohaliku perioodi jaoks
 * (lõpp + 1 h, et viimane tarbimissamm saaks hinna).
 */
export function eleringRequestRangeForLocalPeriod(
  periodStartNaiveMs: number,
  periodEndNaiveMs: number,
): { startIso: string; endIso: string } {
  const startUtc = tallinnNaiveMsToUtcMs(periodStartNaiveMs);
  const endUtc = tallinnNaiveMsToUtcMs(periodEndNaiveMs) + 60 * 60 * 1000;
  return { startIso: new Date(startUtc).toISOString(), endIso: new Date(endUtc).toISOString() };
}
