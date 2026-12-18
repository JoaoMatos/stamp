import { EXIT } from "./errors.ts";
import { AUTH_MODES, AVAILABLE, DEFAULTS, DEPLOY_TARGETS, LOCALES } from "./options.ts";
import { VERSION } from "./version.ts";

interface Answer {
  readonly answer: string;
  readonly set: Readonly<Record<string, string>>;
  readonly available: boolean;
}

function answer<T extends string>(
  option: "auth" | "deploy" | "locale",
  value: T,
  available: readonly T[],
  text: string,
): Answer {
  return { answer: text, set: { [option]: value }, available: available.includes(value) };
}

/**
 * Everything an agent needs to use Stamp without reading its source: the
 * commands, the options, and the plain-language questions to ask the user,
 * each answer mapped to the option it sets.
 */
export function describe(): unknown {
  return {
    generator: { name: "stamp", version: VERSION },
    summary:
      "Creates a new web app on a fixed stack (Next.js, PostgreSQL, Drizzle, Tailwind CSS). " +
      "The same options always produce the same files. Stamp never asks questions: " +
      "ask the user, then pass the answers as options.",
    commands: [
      { name: "describe", usage: "stamp describe [--json]", effect: "Prints this description. Writes nothing." },
      {
        name: "create",
        usage: "stamp create <name> --auth <mode> [--deploy <target>] [--locale <locale>] [--dry-run] [--json]",
        effect: "Creates the app in a new folder called <name> inside the current directory.",
      },
      {
        name: "verify",
        usage: "stamp verify <folder> [--json]",
        effect: "Compares a generated folder with what its recorded options produce. Writes nothing.",
      },
    ],
    options: [
      {
        name: "name",
        required: true,
        rule: "Lowercase ASCII letters, digits and single hyphens, starting with a letter. Not a path.",
      },
      { name: "--auth", required: true, values: AUTH_MODES, available: AVAILABLE.auth },
      {
        name: "--deploy",
        required: false,
        default: DEFAULTS.deploy,
        values: DEPLOY_TARGETS,
        available: AVAILABLE.deploy,
        note:
          "Every app has a host-neutral production Dockerfile and docs/deploy/README.md. A target only adds " +
          "that host's configuration and guide, and never deploys. railway: configured, not validated in production.",
      },
      {
        name: "--locale",
        required: false,
        default: DEFAULTS.locale,
        values: LOCALES,
        available: AVAILABLE.locale,
        note: "The language the interface starts in. Both languages ship in every app and the end user can switch.",
      },
      { name: "--dry-run", required: false, note: "Report what would be created without writing anything." },
      { name: "--json", required: false, note: "Machine-readable output on stdout, for results and for errors." },
    ],
    questions: [
      {
        id: "identity",
        ask: "Who uses the app, and does each person have their own data?",
        answers: [
          answer(
            "auth",
            "anonymous",
            AVAILABLE.auth,
            "Anyone can use it straight away, without an account, and each visitor has their own private data.",
          ),
          answer(
            "auth",
            "better-auth",
            AVAILABLE.auth,
            "People sign up and log in, and each account has its own private data.",
          ),
          answer("auth", "none", AVAILABLE.auth, "Everyone sees the same public content and nobody edits it."),
        ],
      },
      {
        id: "language",
        ask: "Which language should the interface start in?",
        answers: [
          answer("locale", "pt-PT", AVAILABLE.locale, "Portuguese (Portugal)."),
          answer("locale", "en", AVAILABLE.locale, "English."),
        ],
      },
      {
        id: "hosting",
        ask: "Where will the app be hosted?",
        answers: [
          answer("deploy", "none", AVAILABLE.deploy, "Not decided yet, or somewhere other than Railway."),
          answer("deploy", "railway", AVAILABLE.deploy, "Railway."),
        ],
      },
    ],
    rules: [
      "Ask only the questions the user's request has not already answered.",
      "Show the user the chosen options before running `create`.",
      "If an answer maps to an option that is not available, say so and offer the available ones.",
      "Never deploy the app unless the user asks for it.",
    ],
    afterCreate: ["cd <name>", "pnpm install --frozen-lockfile", "pnpm setup:local", "pnpm check", "pnpm dev"],
    exitCodes: {
      [EXIT.ok]: "Success.",
      [EXIT.internal]: "Internal failure in Stamp.",
      [EXIT.invalidArguments]: "Invalid or missing arguments. Nothing was written.",
      [EXIT.invalidDestination]: "The destination already exists or is not usable. Nothing was written.",
      [EXIT.verificationFailed]: "`verify` found differences.",
    },
  };
}
