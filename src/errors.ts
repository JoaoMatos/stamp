/**
 * Exit codes are part of the contract with the agents that run Stamp.
 * Each failure class has its own code so a caller can branch without
 * parsing text.
 */
export const EXIT = {
  ok: 0,
  internal: 1,
  invalidArguments: 2,
  invalidDestination: 3,
  verificationFailed: 4,
} as const;

export type ErrorCode = "invalid_arguments" | "invalid_destination" | "verification_failed";

const EXIT_BY_CODE: Record<ErrorCode, number> = {
  invalid_arguments: EXIT.invalidArguments,
  invalid_destination: EXIT.invalidDestination,
  verification_failed: EXIT.verificationFailed,
};

export interface ErrorDetails {
  /** Values the caller could have passed instead. */
  accepted?: readonly string[];
  /** A complete invocation that would have worked. */
  example?: string;
}

/** An error the caller can fix. Anything else is an internal failure. */
export class StampError extends Error {
  readonly code: ErrorCode;
  readonly details: ErrorDetails;

  constructor(code: ErrorCode, message: string, details: ErrorDetails = {}) {
    super(message);
    this.name = "StampError";
    this.code = code;
    this.details = details;
  }

  get exitCode(): number {
    return EXIT_BY_CODE[this.code];
  }
}

export const EXAMPLE_CREATE = "stamp create my-app --auth anonymous --json";
