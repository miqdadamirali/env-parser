import { EnvError } from "./errors.js";

function mustBeIntegerMessage(name: string): string {
  return `${name} must be an integer`;
}

function mustBeFloatMessage(name: string): string {
  return `${name} must be a number`;
}

function mustBeBooleanMessage(name: string): string {
  return `${name} must be a boolean`;
}

function mustBeJsonMessage(name: string, details?: string): string {
  return details ? `${name} must be valid JSON (${details})` : `${name} must be valid JSON`;
}

/**
 * Strict base-10 integer parsing.
 *
 * - Rejects floats (e.g. "1.0")
 * - Rejects exponent notation (e.g. "1e3")
 * - Rejects non-integers and unsafe integers
 */
export function parseIntStrict(name: string, raw: string): number {
  const s = raw.trim();
  if (!/^[+-]?\d+$/.test(s)) throw new EnvError([mustBeIntegerMessage(name)]);
  const n = Number(s);
  if (!Number.isSafeInteger(n)) throw new EnvError([mustBeIntegerMessage(name)]);
  return n;
}

/**
 * Strict finite number parsing.
 *
 * Allows: integers, decimals, scientific notation (e/E)
 * Rejects: Infinity, NaN, hex, etc.
 */
export function parseFloatStrict(name: string, raw: string): number {
  const s = raw.trim();

  // Examples: 1, -1, 1.25, .5, 1e3, -1.2E-3
  const floatRe = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
  if (!floatRe.test(s)) throw new EnvError([mustBeFloatMessage(name)]);

  const n = Number(s);
  if (!Number.isFinite(n)) throw new EnvError([mustBeFloatMessage(name)]);
  return n;
}

/**
 * Strict boolean parsing (case-insensitive).
 *
 * true|false|1|0|yes|no
 */
export function parseBoolStrict(name: string, raw: string): boolean {
  const s = raw.trim().toLowerCase();
  if (s === "true" || s === "1" || s === "yes") return true;
  if (s === "false" || s === "0" || s === "no") return false;
  throw new EnvError([mustBeBooleanMessage(name)]);
}

/**
 * JSON.parse wrapper with user-friendly errors.
 */
export function parseJsonStrict<T>(name: string, raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new EnvError([mustBeJsonMessage(name, msg)]);
  }
}

