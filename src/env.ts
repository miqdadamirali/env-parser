import * as dotenv from "dotenv";

import { EnvError } from "./errors.js";
import { parseBoolStrict, parseFloatStrict, parseIntStrict, parseJsonStrict } from "./parse.js";

export type EnvLoadOptions = dotenv.DotenvConfigOptions;

// Note on defaults:
// We treat "default is provided" as `defaultValue !== undefined` (not based on argument count),
// because returning `undefined` would violate the public return types (string/number/boolean).

function requiredMessage(name: string): string {
  return `${name} is required`;
}

function mustBeEnumMessage(name: string, values: readonly string[]): string {
  return `${name} must be one of: ${values.join(", ")}`;
}

function getRaw(name: string): string | undefined {
  return process.env[name];
}

function getRawRequired(name: string): string {
  const raw = getRaw(name);
  if (raw === undefined) throw new EnvError([requiredMessage(name)]);
  return raw;
}

let loaded = false;

/**
 * Load `.env` once using `dotenv` (idempotent).
 *
 * - We ignore missing `.env` (ENOENT) to keep this library zero-coupling:
 *   production environments often don't ship a `.env` file.
 */
function load(options?: EnvLoadOptions): void {
  if (loaded) return;
  loaded = true;

  const result = dotenv.config(options);
  if (!result.error) return;

  const err = result.error as NodeJS.ErrnoException;
  if (err.code === "ENOENT") return;

  throw new EnvError([`Failed to load .env (${result.error.message})`]);
}

function string(name: string): string;
function string(name: string, defaultValue: string): string;
function string(name: string, defaultValue?: string): string {
  const raw = getRaw(name);
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new EnvError([requiredMessage(name)]);
  }
  return raw;
}

function int(name: string): number;
function int(name: string, defaultValue: number): number;
function int(name: string, defaultValue?: number): number {
  const raw = getRaw(name);
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new EnvError([requiredMessage(name)]);
  }
  return parseIntStrict(name, raw);
}

function float(name: string): number;
function float(name: string, defaultValue: number): number;
function float(name: string, defaultValue?: number): number {
  const raw = getRaw(name);
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new EnvError([requiredMessage(name)]);
  }
  return parseFloatStrict(name, raw);
}

function bool(name: string): boolean;
function bool(name: string, defaultValue: boolean): boolean;
function bool(name: string, defaultValue?: boolean): boolean {
  const raw = getRaw(name);
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new EnvError([requiredMessage(name)]);
  }
  return parseBoolStrict(name, raw);
}

function enumValue<T extends readonly string[]>(
  name: string,
  values: T,
  defaultValue?: T[number]
): T[number] {
  const raw = getRaw(name);
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new EnvError([requiredMessage(name)]);
  }

  const s = raw.trim();
  if (!values.includes(s)) throw new EnvError([mustBeEnumMessage(name, values)]);
  return s as T[number];
}

function json<T = unknown>(name: string): T;
function json<T = unknown>(name: string, defaultValue: T): T;
function json<T = unknown>(name: string, defaultValue?: T): T {
  const raw = getRaw(name);
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new EnvError([requiredMessage(name)]);
  }
  return parseJsonStrict<T>(name, raw);
}

function required(name: string): string {
  return getRawRequired(name);
}

export const env = {
  load,
  string,
  int,
  float,
  bool,
  enum: enumValue,
  json,
  required
};

