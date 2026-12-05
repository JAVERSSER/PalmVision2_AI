import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "./env";

/**
 * Rate limits backed by Upstash Redis, keyed by IP address (no accounts, no emails):
 *  - 10 readings per IP per day
 *  - 30 PDF downloads per IP per hour
 *  - 60 city lookups per IP per minute
 * Upstash is optional: without its credentials, no limits are applied at all
 * (development and production). Add the credentials to turn the limits on.
 */
const redis =
  env.upstashUrl() && env.upstashToken()
    ? new Redis({ url: env.upstashUrl()!, token: env.upstashToken()! })
    : null;

const make = (limit: number, window: `${number} ${"s" | "m" | "h" | "d"}`, prefix: string) =>
  redis ? new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(limit, window), prefix }) : null;

const limiters = {
  readingIp: make(10, "1 d", "pv:read:ip"),
  pdfIp: make(30, "1 h", "pv:pdf:ip"),
  places: make(60, "1 m", "pv:places:ip"),
  translateIp: make(20, "1 h", "pv:translate:ip"),
  linesIp: make(30, "1 h", "pv:lines:ip"),
};

async function check(limiter: Ratelimit | null, key: string): Promise<boolean> {
  if (!limiter) return true; // No Upstash configured: unlimited.
  const { success } = await limiter.limit(key.toLowerCase());
  return success;
}

/**
 * Readings are checked before the (paid) AI call and only consumed once the
 * photo passed the check, so a rejected photo doesn't use up a slot.
 */
export async function canStartReading(ip: string): Promise<boolean> {
  if (!limiters.readingIp) return true; // No Upstash configured: unlimited.
  const { remaining } = await limiters.readingIp.getRemaining(ip.toLowerCase());
  return remaining > 0;
}

/** Records one reading against the IP's daily limit. */
export const consumeReading = (ip: string) => check(limiters.readingIp, ip);

export const allowPdf = (ip: string) => check(limiters.pdfIp, ip);

export const allowPlaces = (ip: string) => check(limiters.places, ip);

export const allowTranslate = (ip: string) => check(limiters.translateIp, ip);

export const allowLineTrace = (ip: string) => check(limiters.linesIp, ip);
