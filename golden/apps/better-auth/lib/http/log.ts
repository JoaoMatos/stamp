type Level = "info" | "error";

interface LogFields {
  readonly requestId: string;
  readonly [key: string]: string | number | undefined;
}

/**
 * One JSON object per line. Log what happened, never what was sent: no
 * cookies, credentials, personal data or request bodies.
 */
export function log(level: Level, message: string, fields: LogFields): void {
  const line = JSON.stringify({ level, message, time: new Date().toISOString(), ...fields });
  if (level === "error") console.error(line);
  else console.log(line);
}

/**
 * What is safe to log about an error: its kind and, when the driver gives
 * one, its code (for example `ECONNREFUSED`). Never the message, which can
 * quote the query and its values.
 */
export function describeError(error: unknown): { error: string; code?: string } {
  if (!(error instanceof Error)) return { error: "UnknownError" };
  for (const candidate of [error, error.cause]) {
    if (typeof candidate === "object" && candidate !== null && "code" in candidate) {
      if (typeof candidate.code === "string") return { error: error.name, code: candidate.code };
    }
  }
  return { error: error.name };
}
