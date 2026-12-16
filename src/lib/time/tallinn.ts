/**
 * Europe/Tallinn ajavööndi abifunktsioonid.
 *
 * Tööstusmoodul hoiab CSV ajatempleid "naiivse kohaliku ajana": Eesti seinakella
 * komponendid salvestatakse kujul Date.UTC(aasta, kuu, päev, tund, minut).
 * Eleringi API annab tegelikud UTC hetked. Need funktsioonid teisendavad
 * kahe esituse vahel, arvestades talve- (UTC+2) ja suveaega (UTC+3).
 */

export const TALLINN_TIME_ZONE = "Europe/Tallinn";

export type WallClockParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TALLINN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Tegelik UTC hetk (ms) → Tallinna seinakella komponendid. */
export function utcMsToTallinnParts(utcMs: number): WallClockParts {
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(utcMs))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year!,
    month: parts.month!,
    day: parts.day!,
    hour: parts.hour! % 24,
    minute: parts.minute!,
  };
}

/** Tegelik UTC hetk (ms) → naiivne kohalik aeg (Tallinna seinakell kujul Date.UTC). */
export function utcMsToTallinnNaiveMs(utcMs: number): number {
  const p = utcMsToTallinnParts(utcMs);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
}

/** Tallinna UTC nihe (ms) antud UTC hetkel: talvel 2 h, suvel 3 h. */
export function tallinnOffsetMs(utcMs: number): number {
  const naive = utcMsToTallinnNaiveMs(utcMs);
  const flooredUtc = Math.floor(utcMs / 60000) * 60000;
  return naive - flooredUtc;
}

/**
 * Naiivne kohalik aeg → tegelik UTC hetk (ms).
 * Suveaja üleminekul olematu kellaaeg (nt 03:30 märtsis) nihkub edasi;
 * topelt kellaaeg (oktoobris) seotakse esimese esinemisega.
 */
export function tallinnNaiveMsToUtcMs(naiveMs: number): number {
  let guess = naiveMs - tallinnOffsetMs(naiveMs);
  guess = naiveMs - tallinnOffsetMs(guess);
  const earlier = naiveMs - tallinnOffsetMs(guess - 3600000);
  if (earlier !== guess && utcMsToTallinnNaiveMs(earlier) === naiveMs) return earlier;
  return guess;
}

/**
 * ISO ajatempli järelliide ("Z", "+02:00", "+0200", "-05:00") → nihe minutites.
 * Tagastab null, kui järelliidet pole.
 */
export function parseIsoOffsetMinutes(suffix: string | undefined | null): number | null {
  if (!suffix) return null;
  if (suffix === "Z" || suffix === "z") return 0;
  const m = suffix.match(/^([+-])(\d{2}):?(\d{2})$/);
  if (!m) return null;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3]));
}

const ISO_TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?(Z|z|[+-]\d{2}:?\d{2})?$/;

export type ParsedCsvTimestamp = WallClockParts & {
  /** Naiivne kohalik aeg (Tallinna seinakell kujul Date.UTC). */
  timestampMs: number;
};

/**
 * CSV ajatempel → Tallinna seinakell.
 * - Ilma järelliiteta ("2026-06-01 12:00") loetakse Eesti kohalikuks ajaks.
 * - Järelliitega ("…Z", "…+03:00") teisendatakse tegelik hetk Tallinna ajaks.
 * Tagastab null, kui ajatempel pole loetav.
 */
export function parseCsvTimestampToTallinn(raw: string): ParsedCsvTimestamp | null {
  const value = raw.trim().replace(/^﻿/, "");
  if (!value) return null;
  const match = value.match(ISO_TIMESTAMP);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] != null ? Number(match[4]) : 0;
  const minute = match[5] != null ? Number(match[5]) : 0;
  const second = match[6] != null ? Number(match[6]) : 0;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  const offsetMinutes = parseIsoOffsetMinutes(match[7]);
  if (offsetMinutes == null) {
    return {
      year,
      month,
      day,
      hour,
      minute,
      timestampMs: Date.UTC(year, month - 1, day, hour, minute, second),
    };
  }
  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second) - offsetMinutes * 60000;
  const local = utcMsToTallinnParts(utcMs);
  return {
    ...local,
    timestampMs: Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, second),
  };
}
