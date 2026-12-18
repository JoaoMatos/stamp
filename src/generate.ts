import { addFile, type FileMap, sortFiles, sortKeys, toJson } from "./files.ts";
import {
  IGNORE_PATTERNS,
  KEEP_PATTERNS,
  NODE_ENGINE,
  PACKAGE_MANAGER,
  resolveVariant,
  type Variant,
} from "./manifest.ts";
import type { Options } from "./options.ts";
import { readLayer, readLock } from "./templates.ts";

const LOCK_FILE = "pnpm-lock.yaml";

interface Fragment {
  readonly name: string;
  /** A required fragment must come from some layer; an optional one may be absent. */
  readonly required: boolean;
}

const part = (name: string): Fragment => ({ name, required: true });
const optional = (name: string): Fragment => ({ name, required: false });

/** Files assembled from fragments that the layers provide, in this order. */
const COMPOSED_FILES: Readonly<Record<string, readonly Fragment[]>> = {
  ".env.example": [part("env.base.txt"), optional("env.auth.txt")],
  "AGENTS.md": [part("AGENTS.head.md"), part("AGENTS.features.md"), part("AGENTS.rules.md"), part("AGENTS.next.md")],
  "README.md": [part("README.head.md"), part("README.app.md"), part("README.tail.md")],
  "docs/add-a-migration.md": [part("migration.head.md"), part("migration.mode.md")],
  "docs/add-a-route.md": [part("route.head.md"), part("route.mode.md"), part("route.tail.md")],
  "docs/replace-the-demo.md": [part("demo.head.md"), part("demo.mode.md"), part("demo.done.md"), part("demo.search.md")],
  "docs/test-isolation.md": [part("isolation.head.md"), part("isolation.mode.md"), part("isolation.tail.md")],
  "docs/deploy/README.md": [
    part("deploy.head.md"),
    optional("deploy.env.md"),
    part("deploy.run.md"),
    optional("deploy.tasks.md"),
  ],
};

const TOKEN_PATTERN = /__STAMP_[A-Z_]+__/g;

export interface GenerateSettings {
  /**
   * Maintenance only: generate without a lockfile so one can be resolved.
   * Normal generation fails instead, because an app without its lockfile
   * would resolve dependencies at install time and stop being reproducible.
   */
  readonly allowMissingLock?: boolean;
}

function tokens(options: Options): Readonly<Record<string, string>> {
  return {
    __STAMP_APP_NAME__: options.name,
    __STAMP_DEFAULT_LOCALE__: options.locale,
  };
}

function substitute(path: string, content: string, values: Readonly<Record<string, string>>): string {
  return content.replace(TOKEN_PATTERN, (token) => {
    const value = values[token];
    if (value === undefined) throw new Error(`Unknown token ${token} in ${path}`);
    return value;
  });
}

function packageJson(options: Options, variant: Variant): string {
  return toJson({
    name: options.name,
    version: "0.1.0",
    private: true,
    type: "module",
    engines: { node: NODE_ENGINE },
    packageManager: PACKAGE_MANAGER,
    scripts: sortKeys(variant.scripts),
    dependencies: sortKeys(variant.dependencies),
    devDependencies: sortKeys(variant.devDependencies),
  });
}

function gitignore(): string {
  return `${[...IGNORE_PATTERNS, ...KEEP_PATTERNS.map((pattern) => `!${pattern}`)].join("\n")}\n`;
}

/**
 * Options in, complete file map out. Reads only the options and the
 * templates shipped with this version: no clock, environment, network,
 * system locale or randomness, and no external tools.
 */
export function generate(options: Options, settings: GenerateSettings = {}): FileMap {
  const variant = resolveVariant(options);
  const values = tokens(options);
  const files: FileMap = new Map();
  const parts = new Map<string, string>();

  for (const name of variant.layers) {
    const layer = readLayer(name);
    for (const [path, content] of layer.files) {
      addFile(files, path, substitute(path, content, values));
    }
    for (const [part, content] of layer.parts) {
      if (parts.has(part)) throw new Error(`Two layers provide the fragment ${part}`);
      parts.set(part, substitute(part, content, values));
    }
  }

  for (const [path, fragments] of Object.entries(COMPOSED_FILES)) {
    const sections: string[] = [];
    for (const fragment of fragments) {
      const content = parts.get(fragment.name);
      if (content === undefined) {
        if (fragment.required) throw new Error(`No layer provides the fragment ${fragment.name}`);
        continue;
      }
      parts.delete(fragment.name);
      sections.push(content.trim());
    }
    addFile(files, path, `${sections.join("\n\n")}\n`);
  }
  if (parts.size > 0) {
    throw new Error(`Unused fragments: ${[...parts.keys()].join(", ")}`);
  }

  addFile(files, "package.json", packageJson(options, variant));
  addFile(files, ".gitignore", gitignore());

  const lock = readLock(variant.lockSet);
  if (lock !== undefined) {
    addFile(files, LOCK_FILE, lock);
  } else if (settings.allowMissingLock !== true) {
    throw new Error(`No stored lockfile for the dependency set "${variant.lockSet}". Run \`pnpm update:locks\`.`);
  }

  return sortFiles(files);
}
