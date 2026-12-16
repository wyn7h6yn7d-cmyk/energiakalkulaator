import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseCsvTimestampToTallinn,
  tallinnNaiveMsToUtcMs,
  utcMsToTallinnNaiveMs,
  utcMsToTallinnParts,
} from "./tallinn";
import { eleringPointsToPriceRows, eleringRequestRangeForLocalPeriod } from "../market/elering-to-price-rows";
import { matchPriceSeriesToConsumption } from "../market/match-price-series";
import { parseConsumptionCsv } from "../consumption/parse-consumption-csv";
import { fetchEleringNpsSeries } from "../elering";

describe("Europe/Tallinn conversions (K2/K7)", () => {
  it("summer (EEST, UTC+3): 09:00 UTC is 12:00 local", () => {
    const p = utcMsToTallinnParts(Date.parse("2026-06-15T09:00:00Z"));
    expect([p.year, p.month, p.day, p.hour, p.minute]).toEqual([2026, 6, 15, 12, 0]);
  });

  it("winter (EET, UTC+2): 10:00 UTC is 12:00 local", () => {
    const p = utcMsToTallinnParts(Date.parse("2026-01-15T10:00:00Z"));
    expect(p.hour).toBe(12);
  });

  it("naive local → UTC is the inverse in summer and winter", () => {
    for (const iso of ["2026-06-15T12:00:00Z", "2026-01-15T12:00:00Z"]) {
      const naive = Date.parse(iso);
      expect(utcMsToTallinnNaiveMs(tallinnNaiveMsToUtcMs(naive))).toBe(naive);
    }
    expect(new Date(tallinnNaiveMsToUtcMs(Date.UTC(2026, 5, 15, 12))).toISOString()).toBe(
      "2026-06-15T09:00:00.000Z",
    );
  });

  it("DST change days: 2026-03-29 (23 h) and 2026-10-25 (25 h)", () => {
    // Spring: 03:00 local does not exist; 02:59 EET → 04:00 EEST.
    expect(utcMsToTallinnParts(Date.parse("2026-03-29T00:59:00Z")).hour).toBe(2);
    expect(utcMsToTallinnParts(Date.parse("2026-03-29T01:00:00Z")).hour).toBe(4);
    // Autumn: 03:00 local occurs twice (00:00Z and 01:00Z); first occurrence is used.
    expect(utcMsToTallinnParts(Date.parse("2026-10-25T00:00:00Z")).hour).toBe(3);
    expect(utcMsToTallinnParts(Date.parse("2026-10-25T01:00:00Z")).hour).toBe(3);
    expect(new Date(tallinnNaiveMsToUtcMs(Date.UTC(2026, 9, 25, 3))).toISOString()).toBe(
      "2026-10-25T00:00:00.000Z",
    );
  });

  it("CSV timestamps with Z / offset are converted, without suffix kept as local", () => {
    expect(parseCsvTimestampToTallinn("2026-06-15 12:00")!.hour).toBe(12);
    expect(parseCsvTimestampToTallinn("2026-06-15T09:00:00Z")!.hour).toBe(12);
    expect(parseCsvTimestampToTallinn("2026-06-15T12:00:00+03:00")!.hour).toBe(12);
    expect(parseCsvTimestampToTallinn("2026-06-15T10:00:00+0200")!.hour).toBe(11);
    const parsed = parseConsumptionCsv(
      "timestamp,consumption_kwh\n2026-03-01T10:00:00Z,100\n2026-03-01T10:00:00+02:00,100",
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.rows.map((r) => r.hour)).toEqual([10, 12]);
    }
  });

  it("Elering prices are matched to local consumption hours (summer)", () => {
    const parsed = parseConsumptionCsv(
      ["timestamp,consumption_kwh", "2026-06-15 11:00,100", "2026-06-15 12:00,100", "2026-06-15 13:00,100"].join("\n"),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    // Hourly Elering points: price (€/MWh) = local hour × 10.
    const points = [];
    for (let utcHour = 6; utcHour <= 12; utcHour += 1) {
      const ts = Date.UTC(2026, 5, 15, utcHour) / 1000;
      points.push({ ts, price_eur_per_kwh: ((utcHour + 3) * 10) / 1000 });
    }
    const rows = eleringPointsToPriceRows(points, 40);
    const matched = matchPriceSeriesToConsumption({
      consumptionRows: parsed.rows,
      priceRows: rows,
      fallbackBuyEurPerMwh: 0,
      fallbackExportEurPerMwh: 0,
    });
    expect(matched.points.map((p) => p.buyPriceEurPerMwh)).toEqual([110, 120, 130]);
    expect(matched.fallbackCount).toBe(0);
  });

  it("request range covers the local period in UTC", () => {
    const range = eleringRequestRangeForLocalPeriod(Date.UTC(2026, 5, 15, 0), Date.UTC(2026, 5, 15, 23));
    expect(range.startIso).toBe("2026-06-14T21:00:00.000Z");
    expect(range.endIso).toBe("2026-06-15T21:00:00.000Z");
  });
});

describe("15-min prices on hourly consumption", () => {
  it("uses the mean of the four quarter-hour prices", () => {
    const parsed = parseConsumptionCsv("timestamp,consumption_kwh\n2026-01-10 12:00,100\n2026-01-10 13:00,100");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const quarterPrices = [10, 20, 30, 40, 50, 60, 70, 80];
    const points = quarterPrices.map((eurMwh, i) => ({
      ts: (Date.UTC(2026, 0, 10, 10) + i * 15 * 60000) / 1000, // 10:00Z = 12:00 EET
      price_eur_per_kwh: eurMwh / 1000,
    }));
    const matched = matchPriceSeriesToConsumption({
      consumptionRows: parsed.rows,
      priceRows: eleringPointsToPriceRows(points, 0),
      fallbackBuyEurPerMwh: 0,
      fallbackExportEurPerMwh: 0,
    });
    expect(matched.points.map((p) => p.buyPriceEurPerMwh)).toEqual([25, 65]);
    expect(matched.intervalAverageCount).toBe(2);
  });
});

describe("negative spot prices (K4)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps negative Elering prices", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            data: {
              ee: [
                { timestamp: 1781510400, price: -5.5 },
                { timestamp: 1781514000, price: 42 },
              ],
            },
          }),
          { status: 200 },
        ),
      ),
    );
    const series = await fetchEleringNpsSeries({ startIso: "a", endIso: "b" });
    expect(series.points.map((p) => p.price_eur_per_kwh)).toEqual([-0.0055, 0.042]);
  });
});
