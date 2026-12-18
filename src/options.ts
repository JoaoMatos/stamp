import { EXAMPLE_CREATE, StampError } from "./errors.ts";

export const AUTH_MODES = ["none", "anonymous", "better-auth"] as const;
export const DEPLOY_TARGETS = ["none", "railway"] as const;
export const LOCALES = ["pt-PT", "en"] as const;

export type AuthMode = (typeof AUTH_MODES)[number];
export type DeployTarget = (typeof DEPLOY_TARGETS)[number];
export type Locale = (typeof LOCALES)[number];

/** Which values of the contract can be generated. `normalizeOptions` takes it so the refusal can be tested. */
export interface Availability {
  readonly auth: readonly AuthMode[];
  readonly deploy: readonly DeployTarget[];
  readonly locale: readonly Locale[];
}

/**
 * Values this version can generate. The full lists above are the 0.1
 * contract; a value that is in the contract but not here is rejected with a
 * message that says so, instead of producing a half-built app.
 */
export const AVAILABLE = {
  auth: ["none", "anonymous", "better-auth"],
  deploy: ["none", "railway"],
  locale: ["pt-PT", "en"],
} as const satisfies Availability;

export const DEFAULTS = {
  deploy: "none",
  locale: "pt-PT",
} as const satisfies { deploy: DeployTarget; locale: Locale };

/** The normalized options. Generation is a pure function of this object. */
export interface Options {
  readonly name: string;
  readonly auth: AuthMode;
  readonly deploy: DeployTarget;
  readonly locale: Locale;
}

export interface RawOptions {
  readonly name?: string | undefined;
  readonly auth?: string | undefined;
  readonly deploy?: string | undefined;
  readonly locale?: string | undefined;
}

const NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const NAME_MAX_LENGTH = 40;

/** Names Windows refuses as a file or folder name, whatever the extension. */
const WINDOWS_RESERVED = new Set([
  "con",
  "prn",
  "aux",
  "nul",
  ...Array.from({ length: 9 }, (_, i) => `com${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `lpt${i + 1}`),
]);

export function validateName(name: string | undefined): string {
  if (name === undefined || name === "") {
    throw new StampError("invalid_arguments", "Missing the app name.", { example: EXAMPLE_CREATE });
  }
  if (name.length > NAME_MAX_LENGTH || !NAME_PATTERN.test(name) || WINDOWS_RESERVED.has(name)) {
    throw new StampError(
      "invalid_arguments",
      `Invalid app name ${JSON.stringify(name)}. Use lowercase ASCII letters, digits and single ` +
        `hyphens between them, starting with a letter, at most ${NAME_MAX_LENGTH} characters. ` +
        "The name is also the folder that gets created, so it cannot be a path.",
      { example: EXAMPLE_CREATE },
    );
  }
  return name;
}

function pick<T extends string>(
  option: string,
  value: string | undefined,
  contract: readonly T[],
  available: readonly T[],
  fallback: T | undefined,
): T {
  if (value === undefined) {
    if (fallback !== undefined) return fallback;
    throw new StampError(
      "invalid_arguments",
      `Missing required option --${option}. Ask the user which kind of app this is ` +
        "(run `stamp describe --json` for the questions), then pass the answer.",
      { accepted: available, example: EXAMPLE_CREATE },
    );
  }
  const match = contract.find((candidate) => candidate === value);
  if (match === undefined) {
    throw new StampError("invalid_arguments", `Invalid value ${JSON.stringify(value)} for --${option}.`, {
      accepted: available,
      example: EXAMPLE_CREATE,
    });
  }
  if (!available.includes(match)) {
    throw new StampError(
      "invalid_arguments",
      `--${option} ${match} is planned but not available in this version of Stamp.`,
      { accepted: available, example: EXAMPLE_CREATE },
    );
  }
  return match;
}

/**
 * The only place raw input becomes options. Throws before anything is
 * written. `available` is always AVAILABLE outside the tests.
 */
export function normalizeOptions(raw: RawOptions, available: Availability = AVAILABLE): Options {
  return {
    name: validateName(raw.name),
    auth: pick("auth", raw.auth, AUTH_MODES, available.auth, undefined),
    deploy: pick("deploy", raw.deploy, DEPLOY_TARGETS, available.deploy, DEFAULTS.deploy),
    locale: pick("locale", raw.locale, LOCALES, available.locale, DEFAULTS.locale),
  };
}
