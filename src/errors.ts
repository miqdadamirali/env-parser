/**
 * A single, user-facing error type with a deterministic, scan-friendly format.
 *
 * IMPORTANT: The message format is part of the public contract:
 *
 * ENV ERROR:
 * - PORT must be an integer
 * - JWT_SECRET is required
 */
export class EnvError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    const normalized = [...issues].filter(Boolean);
    super(formatEnvErrorMessage(normalized));
    this.name = "EnvError";
    this.issues = normalized;
  }
}

export function formatEnvErrorMessage(issues: readonly string[]): string {
  // Keep it stable and easy to paste into logs.
  const lines = issues.map((m) => `- ${m}`);
  return ["ENV ERROR:", ...lines].join("\n");
}

