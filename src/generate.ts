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

/** Files assembled from fragments that the layers provide, in this order. */
const COMPOSED_DOCS: Readonly<Record<string, readonly string[]>> = {
  "AGENTS.md": ["AGENTS.head.md", "AGENTS.features.md", "AGENTS.rules.md", "AGENTS.next.md"],
  "README.md": ["README.head.md", "README.app.md", "README.tail.md"],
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

  for (const [path, order] of Object.entries(COMPOSED_DOCS)) {
    const sections = order.map((part) => {
      const content = parts.get(part);
      if (content === undefined) throw new Error(`No layer provides the fragment ${part}`);
      parts.delete(part);
      return content.trim();
    });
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
