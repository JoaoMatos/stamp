import { EXAMPLE_CREATE, StampError } from "./errors.ts";

export interface ParsedArgs {
  readonly positionals: readonly string[];
  readonly values: Readonly<Record<string, string>>;
  readonly flags: ReadonlySet<string>;
}

export interface ArgSpec {
  /** Options that take a value: `--auth anonymous` or `--auth=anonymous`. */
  readonly values: readonly string[];
  /** Options that are on when present: `--json`. */
  readonly flags: readonly string[];
}

/**
 * Strict argument parsing: unknown options, repeated options and missing
 * values are errors. Nothing is guessed, because a guessed option would
 * silently change what gets generated.
 */
export function parseArgs(argv: readonly string[], spec: ArgSpec): ParsedArgs {
  const positionals: string[] = [];
  const values: Record<string, string> = {};
  const flags = new Set<string>();
  const accepted = [...spec.values, ...spec.flags].map((name) => `--${name}`);

  const fail = (message: string): never => {
    throw new StampError("invalid_arguments", message, { accepted, example: EXAMPLE_CREATE });
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === undefined) continue;
    if (!arg.startsWith("--")) {
      if (arg.startsWith("-") && arg !== "-") fail(`Unknown option ${arg}. Options use two dashes.`);
      positionals.push(arg);
      continue;
    }

    const equals = arg.indexOf("=");
    const name = equals === -1 ? arg.slice(2) : arg.slice(2, equals);
    const inline = equals === -1 ? undefined : arg.slice(equals + 1);

    if (spec.flags.includes(name)) {
      if (inline !== undefined) fail(`Option --${name} does not take a value.`);
      if (flags.has(name)) fail(`Option --${name} was given more than once.`);
      flags.add(name);
      continue;
    }

    if (spec.values.includes(name)) {
      if (name in values) fail(`Option --${name} was given more than once.`);
      const next = argv[index + 1];
      const value = inline ?? (next !== undefined && !next.startsWith("--") ? next : undefined);
      if (value === undefined || value === "") {
        fail(`Option --${name} needs a value.`);
      } else {
        values[name] = value;
        if (inline === undefined) index += 1;
      }
      continue;
    }

    fail(`Unknown option --${name}.`);
  }

  return { positionals, values, flags };
}
